/**
 * GET تجربه بدون side-effect؛ ثبت مشاهده فقط با POST /:id/seen.
 * بعد از mark، ردیف از DB دوباره خوانده می‌شود تا متن withdrawn برنگردد.
 */
import type { IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  evaluateStudentExperienceWithdraw,
  hasManagerSeenExperience,
  type WorkplaceExperiencesModulePolicy,
} from '../lib/workplaceExperiencesPolicy.js';
import {
  assertTransitionAllowed,
  canOwnerWithdrawExperience,
  experienceKindFromRatingSubject,
} from '../lib/workplaceExperienceStatusGuard.js';
import type { WorkplaceExperienceRow } from '../lib/workplaceExperiencesRepo.js';

const EXPERIENCE_NOT_FOUND_FA = 'تجربه یافت نشد.';
const STAFF_SEEN_ONLY_FA = 'فقط مسئول بررسی می‌تواند مشاهده را ثبت کند.';
const SEEN_LOCK_FAILED_FA = 'ثبت مشاهده انجام نشد؛ متن تجربه ارسال نشد.';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export function isWithdrawnExperienceStatus(status: unknown): boolean {
  return str(status).toLowerCase() === 'withdrawn';
}

export function isStaffOpenLockStatus(status: unknown): boolean {
  const s = str(status).toLowerCase();
  return s === 'pending_review' || s === 'submitted';
}

/** متن pending/submitted فقط بعد از ثبت موفق مشاهده به staff می‌رسد. */
export function shouldStaffReceiveExperienceBody(row: {
  status: string;
  manager_seen_at?: unknown;
}): boolean {
  if (!isStaffOpenLockStatus(row.status)) return true;
  return hasManagerSeenExperience(row.manager_seen_at);
}

export type WorkplaceExperienceAccessDeps = {
  getExperienceById: (id: string) => Promise<WorkplaceExperienceRow | null>;
  markWorkplaceExperiencesManagerSeen: (ids: string[]) => Promise<number>;
  withdrawOwnExperience: (input: {
    id: string;
    studentUserId: string;
    until: 'before_manager_seen' | 'before_review_decision';
  }) => Promise<WorkplaceExperienceRow | null>;
  loadWorkplaceExperiencesPolicy: () => Promise<WorkplaceExperiencesModulePolicy>;
  isStudentSession: (req: AuthenticatedRequest) => boolean;
  assertStaffCanViewExperience: (
    req: AuthenticatedRequest,
    row: WorkplaceExperienceRow,
  ) => Promise<{ ok: true } | { ok: false; status: number; message: string }>;
  toStaffDto: (row: WorkplaceExperienceRow, includeBody: boolean) => Promise<unknown>;
  toStudentDto: (
    row: WorkplaceExperienceRow,
    policy: WorkplaceExperiencesModulePolicy,
  ) => Promise<unknown>;
};

async function loadVisibleExperience(
  getById: WorkplaceExperienceAccessDeps['getExperienceById'],
  id: string,
): Promise<WorkplaceExperienceRow | null> {
  const row = await getById(id);
  if (!row || isWithdrawnExperienceStatus(row.status)) return null;
  return row;
}

export function registerWorkplaceExperienceAccessRoutes(
  expRouter: IRouter,
  deps: WorkplaceExperienceAccessDeps,
): void {
  expRouter.get(
    '/:id',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const id = str(req.params.id);
      if (!isUuid(id)) {
        return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
      }

      const existing = await loadVisibleExperience(deps.getExperienceById, id);
      if (!existing) {
        return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
      }

      if (deps.isStudentSession(req)) {
        if (!req.user?.id || str(existing.student_user_id) !== str(req.user.id)) {
          return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
        }
        const fresh = await loadVisibleExperience(deps.getExperienceById, id);
        if (!fresh || str(fresh.student_user_id) !== str(req.user.id)) {
          return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
        }
        const policy = await deps.loadWorkplaceExperiencesPolicy();
        return res.json({ ok: true, data: await deps.toStudentDto(fresh, policy) });
      }

      const view = await deps.assertStaffCanViewExperience(req, existing);
      if (!view.ok) {
        return res.status(view.status).json({ ok: false, message: view.message });
      }

      const fresh = await loadVisibleExperience(deps.getExperienceById, id);
      if (!fresh) {
        return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
      }
      return res.json({
        ok: true,
        data: await deps.toStaffDto(fresh, shouldStaffReceiveExperienceBody(fresh)),
      });
    }),
  );

  expRouter.post(
    '/:id/seen',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (deps.isStudentSession(req)) {
        return res.status(403).json({ ok: false, message: STAFF_SEEN_ONLY_FA });
      }
      const id = str(req.params.id);
      if (!isUuid(id)) {
        return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
      }

      const existing = await loadVisibleExperience(deps.getExperienceById, id);
      if (!existing) {
        return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
      }

      const view = await deps.assertStaffCanViewExperience(req, existing);
      if (!view.ok) {
        return res.status(view.status).json({ ok: false, message: view.message });
      }

      if (isStaffOpenLockStatus(existing.status)) {
        await deps.markWorkplaceExperiencesManagerSeen([existing.id]);
      }

      const fresh = await loadVisibleExperience(deps.getExperienceById, id);
      if (!fresh) {
        return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
      }
      if (isStaffOpenLockStatus(fresh.status) && !hasManagerSeenExperience(fresh.manager_seen_at)) {
        return res.status(500).json({ ok: false, message: SEEN_LOCK_FAILED_FA });
      }

      return res.json({ ok: true, data: await deps.toStaffDto(fresh, true) });
    }),
  );

  expRouter.post(
    '/:id/withdraw',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (!deps.isStudentSession(req) || !req.user?.id) {
        return res.status(403).json({
          ok: false,
          message: 'فقط هنرجو می‌تواند تجربهٔ خودش را حذف کند.',
        });
      }
      const id = str(req.params.id);
      if (!isUuid(id)) {
        return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
      }

      const existing = await deps.getExperienceById(id);
      if (!existing || str(existing.student_user_id) !== str(req.user.id)) {
        return res.status(404).json({ ok: false, message: EXPERIENCE_NOT_FOUND_FA });
      }

      const policy = await deps.loadWorkplaceExperiencesPolicy();
      const gate = evaluateStudentExperienceWithdraw(policy, {
        status: existing.status,
        managerSeenAt: existing.manager_seen_at,
      });
      if (!gate.ok) {
        const status = gate.code === 'cutoff' ? 409 : 403;
        return res.status(status).json({ ok: false, message: gate.message, code: gate.code });
      }
      if (!canOwnerWithdrawExperience(existing.status)) {
        return res.status(409).json({
          ok: false,
          message: policy.studentWithdraw.afterCutoffMessageFa,
        });
      }

      const transition = assertTransitionAllowed({
        fromStatus: existing.status,
        toStatus: 'withdrawn',
        kind: experienceKindFromRatingSubject(existing.rating_subject),
      });
      if (!transition.ok) {
        return res.status(409).json({ ok: false, message: transition.message });
      }

      const updated = await deps.withdrawOwnExperience({
        id,
        studentUserId: str(req.user.id),
        until: policy.studentWithdraw.until,
      });
      if (!updated) {
        return res.status(409).json({
          ok: false,
          message:
            policy.studentWithdraw.afterCutoffMessageFa ||
            'وضعیت تجربه همین حالا تغییر کرد؛ صفحه را تازه کنید.',
        });
      }

      return res.json({ ok: true, data: { id: updated.id, status: updated.status } });
    }),
  );
}
