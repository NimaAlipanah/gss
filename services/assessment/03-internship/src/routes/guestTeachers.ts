import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess, assertModuleWriteAccess } from '../lib/internshipModuleAccess.js';
import { isSchoolOrgPath, orgPathFromRoleNotation } from '../lib/orgPath.js';
import { isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import {
  assignGuestTeacherByNationalId,
  endGuestTeacherMembershipById,
  getMyGuestTeacherDashboard,
  inquireGuestTeacherByNationalId,
  previewGuestTeacherRemovalForHost,
  recordGuestTeacherPolicyClosed,
} from '../lib/guestTeacherService.js';
import {
  GUEST_TEACHER_ACK_REQUIRED_MESSAGE_FA,
  GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA,
  GUEST_TEACHER_REMOVAL_DISABLED_MESSAGE_FA,
  isGuestTeacherResponsibilityAcknowledged,
  loadGuestTeacherAddParams,
} from '../lib/guestTeacherPolicy.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** GET /guest-teachers/me — داشبورد خودِ هنرآموز مهمان */
router.get(
  '/me',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    if (!str(req.user?.id)) {
      return res.status(401).json({ ok: false, message: 'نشست کاربر یافت نشد.' });
    }
    const data = await getMyGuestTeacherDashboard(req);
    return res.json({ ok: true, data });
  }),
);

function assertSchoolManagerSession(
  req: AuthenticatedRequest,
): { ok: true } | { ok: false; status: number; message: string } {
  if (!isSchoolLevelStaffSession(req)) {
    return {
      ok: false,
      status: 403,
      message: 'فقط کاربران سطح مدرسه می‌توانند هنرآموز مهمان را مدیریت کنند.',
    };
  }
  const fromRole = req.user?.role?.orgPath;
  const path = Array.isArray(fromRole) && fromRole[0]
    ? str(fromRole[0])
    : orgPathFromRoleNotation(str(req.user?.activeRole));
  if (!isSchoolOrgPath(path)) {
    return {
      ok: false,
      status: 403,
      message: 'برای افزودن هنرآموز مهمان، در سوییچر نقش باید مدرسهٔ خود را انتخاب کنید.',
    };
  }
  return { ok: true };
}

/** GET /guest-teachers/policy */
router.get(
  '/policy',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadGuestTeacherAddParams();
    return res.json({
      ok: true,
      data: {
        enabled: params.enabled === true,
        removalEnabled: params.removalEnabled === true,
        geographicScope: params.geographicScope,
        disabledMessageFa: params.enabled ? '' : GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA,
      },
    });
  }),
);

/** GET /guest-teachers/inquiry?nationalId= */
router.get(
  '/inquiry',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadGuestTeacherAddParams();
    if (!params.enabled) {
      await recordGuestTeacherPolicyClosed(req, 'inquiry', req.query.nationalId);
      return res.status(403).json({ ok: false, message: GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA });
    }
    const result = await inquireGuestTeacherByNationalId(req, req.query.nationalId);
    if (!result.data) return res.status(result.status).json({ ok: false, message: result.message });
    return res.json({ ok: true, data: result.data });
  }),
);

/**
 * POST /guest-teachers/assign
 * Body: { nationalId, responsibilityAcknowledged: true } — مسیر میزبان از نشست، نه از کلاینت
 */
router.post(
  '/assign',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'hr_management');
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadGuestTeacherAddParams();
    if (!params.enabled) {
      await recordGuestTeacherPolicyClosed(req, 'assign', req.body?.nationalId);
      return res.status(403).json({ ok: false, message: GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA });
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (!isGuestTeacherResponsibilityAcknowledged(body)) {
      return res.status(400).json({
        ok: false,
        code: 'GUEST_ACK_REQUIRED',
        message: GUEST_TEACHER_ACK_REQUIRED_MESSAGE_FA,
      });
    }
    const result = await assignGuestTeacherByNationalId(req, body.nationalId);
    if (!result.ok) return res.status(result.status).json({ ok: false, message: result.message, code: result.code });
    return res.json({
      ok: true,
      data: result.membership,
      alreadyAssigned: result.alreadyAssigned,
      message: result.alreadyAssigned
        ? 'این هنرآموز از قبل به‌عنوان مهمان در هنرستان شما ثبت شده است.'
        : 'هنرآموز مهمان با موفقیت به هنرستان شما اضافه شد.',
    });
  }),
);

/** GET /guest-teachers/:id/removal-impact */
router.get(
  '/:id/removal-impact',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'hr_management');
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadGuestTeacherAddParams();
    if (params.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: GUEST_TEACHER_REMOVAL_DISABLED_MESSAGE_FA });
    }
    const result = await previewGuestTeacherRemovalForHost(req, req.params.id);
    if (!result.ok) return res.status(result.status).json({ ok: false, message: result.message });
    return res.json({ ok: true, data: result.impact });
  }),
);

/**
 * POST /guest-teachers/:id/end
 * Body: { reason, consequencesAcknowledged: true }
 */
router.post(
  '/:id/end',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const writeGate = await assertModuleWriteAccess(req, 'hr_management');
    if (!writeGate.ok) return res.status(writeGate.status).json({ ok: false, message: writeGate.message });
    const school = assertSchoolManagerSession(req);
    if (!school.ok) return res.status(school.status).json({ ok: false, message: school.message });
    const params = await loadGuestTeacherAddParams();
    if (params.removalEnabled !== true) {
      return res.status(403).json({ ok: false, message: GUEST_TEACHER_REMOVAL_DISABLED_MESSAGE_FA });
    }
    const result = await endGuestTeacherMembershipById(req, req.params.id, req.body);
    if (!result.ok) {
      return res.status(result.status).json({
        ok: false,
        message: result.message,
        code: result.code,
        data: result.impact || null,
      });
    }
    return res.json({
      ok: true,
      data: { membership: result.membership, impact: result.impact },
      message: 'هنرآموز مهمان از فهرست هنرستان شما حذف شد. سوابق در سامانه ماند.',
    });
  }),
);

export default router;
