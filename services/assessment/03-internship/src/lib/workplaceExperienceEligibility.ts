/**
 * Eligibility ثبت تجربه.
 * مسیر اصلی: تجربه روی آخرین محل تأییدشدهٔ هنرجو — بلافاصله بعد از تأیید محل.
 * مسیر صفحهٔ مرکز (قدیمی): تجربه روی مرکزی از بانک که محل تأییدشدهٔ خود هنرجو بوده.
 */
import { query } from '../db/index.js';
import { studentHasApprovedLocation } from './dailyReportEligibility.js';
import { findWorkplaceBySourceRegistrationId, type InternshipWorkplaceRow } from './workplacesRepo.js';
import type { WorkplaceExperiencesModulePolicy } from './workplaceExperiencesPolicy.js';
import {
  deriveLocationScopeFromFormData,
  loadApprovedLocationForStudent,
  type ExperienceLocationScope,
} from './workplaceExperienceContext.js';
import type { WorkplaceExperienceKind } from './workplaceExperienceStatusGuard.js';
import { normalizeOrgPath } from './orgPath.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function workplaceMatchesStudentApprovedVisit(
  workplace: Pick<InternshipWorkplaceRow, 'source_registration_id' | 'meta'>,
  approvedRegistrationIds: ReadonlySet<string>,
): boolean {
  const sourceId = str(workplace.source_registration_id);
  if (sourceId && approvedRegistrationIds.has(sourceId)) return true;
  const meta =
    workplace.meta && typeof workplace.meta === 'object' && !Array.isArray(workplace.meta)
      ? workplace.meta
      : {};
  const registrationId = str(meta.registrationId);
  return Boolean(registrationId && approvedRegistrationIds.has(registrationId));
}

export async function listApprovedLocationRegistrationIdsForStudent(
  studentUserId: string,
): Promise<Set<string>> {
  const r = await query<{ id: string }>(
    `SELECT id::text AS id
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) IN ('approved', 'finalized')`,
    [str(studentUserId)],
  );
  return new Set(r.rows.map((row) => str(row.id)).filter(Boolean));
}

export async function studentVisitedWorkplace(
  studentUserId: string,
  workplace: InternshipWorkplaceRow,
): Promise<boolean> {
  const approvedIds = await listApprovedLocationRegistrationIdsForStudent(studentUserId);
  if (!approvedIds.size) return false;
  return workplaceMatchesStudentApprovedVisit(workplace, approvedIds);
}

const ACTIVE_STATUSES = ['draft', 'pending_review', 'approved', 'submitted'] as const;

/** وضعیت‌هایی که جلوی تجربهٔ دوم برای همان محل را می‌گیرند (ردشده آزاد است). */
export function activeStatusesForKind(kind: WorkplaceExperienceKind): string[] {
  return kind === 'course' ? ['draft', 'submitted'] : ['draft', 'pending_review', 'approved'];
}

function excludeId(value: string | undefined): string | null {
  const id = str(value);
  return id || null;
}

export async function countActiveExperiencesForStudent(
  studentUserId: string,
  excludeExperienceId?: string,
): Promise<number> {
  const r = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c
     FROM internship.workplace_experiences
     WHERE student_user_id = $1
       AND status = ANY($2::text[])
       AND ($3::uuid IS NULL OR id <> $3::uuid)`,
    [str(studentUserId), [...ACTIVE_STATUSES], excludeId(excludeExperienceId)],
  );
  return Number(r.rows[0]?.c || 0);
}

export async function countActiveExperiencesForStudentWorkplace(
  studentUserId: string,
  workplaceId: string,
  excludeExperienceId?: string,
): Promise<number> {
  const r = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c
     FROM internship.workplace_experiences
     WHERE student_user_id = $1
       AND workplace_id = $2::uuid
       AND status = ANY($3::text[])
       AND ($4::uuid IS NULL OR id <> $4::uuid)`,
    [str(studentUserId), str(workplaceId), [...ACTIVE_STATUSES], excludeId(excludeExperienceId)],
  );
  return Number(r.rows[0]?.c || 0);
}

export async function countActiveLocationExperiences(
  studentUserId: string,
  locationRegistrationId: string,
  kind: WorkplaceExperienceKind,
  excludeExperienceId?: string,
): Promise<number> {
  const r = await query<{ c: string }>(
    `SELECT COUNT(*)::text AS c
     FROM internship.workplace_experiences
     WHERE student_user_id = $1
       AND location_registration_id = $2::uuid
       AND rating_subject = $3
       AND status = ANY($4::text[])
       AND ($5::uuid IS NULL OR id <> $5::uuid)`,
    [
      str(studentUserId),
      str(locationRegistrationId),
      kind,
      activeStatusesForKind(kind),
      excludeId(excludeExperienceId),
    ],
  );
  return Number(r.rows[0]?.c || 0);
}

export type WorkplaceExperienceEligibilityResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function normalizedPathSet(paths: readonly string[]): Set<string> {
  return new Set(paths.map((p) => normalizeOrgPath(p)).filter(Boolean));
}

/** مسیر صفحهٔ مرکز در بانک. */
export async function evaluateWorkplaceExperienceCreateEligibility(input: {
  studentUserId: string;
  /** مدرسهٔ نشست + در صورت مهمان بودن، هنرستان میزبان */
  studentSchoolOrgPaths: readonly string[];
  workplace: InternshipWorkplaceRow;
  policy: WorkplaceExperiencesModulePolicy;
  /** هنگام ویرایش پیش‌نویس موجود، همان ردیف در شمارش حساب نشود */
  excludeExperienceId?: string;
}): Promise<WorkplaceExperienceEligibilityResult> {
  const allowed = normalizedPathSet(input.studentSchoolOrgPaths);
  const workplacePath = normalizeOrgPath(input.workplace.school_org_path);
  if (!workplacePath || !allowed.has(workplacePath)) {
    return {
      ok: false,
      code: 'school_mismatch',
      message: 'فقط برای مراکز مربوط به مدرسهٔ خود می‌توانید تجربه ثبت کنید.',
    };
  }

  if (str(input.workplace.status).toLowerCase() !== 'active') {
    return {
      ok: false,
      code: 'workplace_inactive',
      message: 'این مرکز در بانک فعال نیست.',
    };
  }

  if (input.policy.eligibility.requireApprovedLocation) {
    const hasLoc = await studentHasApprovedLocation(input.studentUserId);
    if (!hasLoc) {
      return {
        ok: false,
        code: 'location',
        message: 'تا پیش از تأیید محل کارورزی امکان ثبت تجربه وجود ندارد.',
      };
    }
  }

  const visited = await studentVisitedWorkplace(input.studentUserId, input.workplace);
  if (!visited) {
    return {
      ok: false,
      code: 'not_visited',
      message: 'فقط برای محل کارورزی تأییدشدهٔ خود می‌توانید تجربه ثبت کنید.',
    };
  }

  const [perStudent, perWorkplace, perLocation] = await Promise.all([
    countActiveExperiencesForStudent(input.studentUserId, input.excludeExperienceId),
    countActiveExperiencesForStudentWorkplace(
      input.studentUserId,
      input.workplace.id,
      input.excludeExperienceId,
    ),
    input.workplace.source_registration_id
      ? countActiveLocationExperiences(
          input.studentUserId,
          input.workplace.source_registration_id,
          'workplace',
          input.excludeExperienceId,
        )
      : Promise.resolve(0),
  ]);

  if (perStudent >= input.policy.eligibility.maxActivePerStudent) {
    return {
      ok: false,
      code: 'max_student',
      message: `سقف تعداد تجربه‌های فعال شما (${input.policy.eligibility.maxActivePerStudent}) پر شده است.`,
    };
  }
  if (perWorkplace >= input.policy.eligibility.maxActivePerWorkplacePerStudent || perLocation > 0) {
    return {
      ok: false,
      code: 'max_workplace',
      message: 'برای این مرکز قبلاً تجربهٔ فعال ثبت کرده‌اید.',
    };
  }

  return { ok: true };
}

export type ApprovedLocationForExperience = {
  id: string;
  school_org_path: string;
  org_name: string;
  form_data: unknown;
};

export type LocationExperienceTargetBase = {
  kind: WorkplaceExperienceKind;
  locationScope: ExperienceLocationScope;
  locationRegistrationId: string;
  schoolOrgPath: string;
  locationOrgName: string;
};

export type LocationExperienceTarget = LocationExperienceTargetBase & {
  workplace: InternshipWorkplaceRow | null;
};

export const LOCATION_EXPERIENCE_MESSAGES = {
  location: 'تا پیش از تأیید محل کارورزی امکان ثبت تجربه وجود ندارد.',
  schoolMismatch: 'محل کارورزی تأییدشدهٔ شما به هنرستان فعلی‌تان تعلق ندارد.',
  duplicate: 'برای دوره و محل کارورزی فعلی‌تان قبلاً تجربه ثبت کرده‌اید.',
} as const;

/**
 * نوع تجربه از روی محل تأییدشده؛ کلاس‌بندی و ساخته شدن مرکز در بانک شرط نیست.
 * داخل هنرستان → دوره (بدون صف انتشار). خارج از هنرستان → صف انتشار مدیر.
 */
export function resolveLocationExperienceTarget(
  location: ApprovedLocationForExperience | null,
  allowedSchoolPaths: readonly string[],
):
  | { ok: true; target: LocationExperienceTargetBase }
  | { ok: false; code: 'location' | 'school_mismatch'; message: string } {
  const locationId = str(location?.id);
  if (!location || !locationId) {
    return { ok: false, code: 'location', message: LOCATION_EXPERIENCE_MESSAGES.location };
  }
  const schoolOrgPath = normalizeOrgPath(location.school_org_path);
  if (!schoolOrgPath || !normalizedPathSet(allowedSchoolPaths).has(schoolOrgPath)) {
    return {
      ok: false,
      code: 'school_mismatch',
      message: LOCATION_EXPERIENCE_MESSAGES.schoolMismatch,
    };
  }
  const locationScope: ExperienceLocationScope =
    deriveLocationScopeFromFormData(location.form_data) === 'inside_school'
      ? 'inside_school'
      : 'outside_school';
  return {
    ok: true,
    target: {
      kind: locationScope === 'inside_school' ? 'course' : 'workplace',
      locationScope,
      locationRegistrationId: locationId,
      schoolOrgPath,
      locationOrgName: str(location.org_name),
    },
  };
}

export function checkLocationExperienceCaps(input: {
  activeTotal: number;
  activeForLocation: number;
  activeForWorkplace: number;
  maxActivePerStudent: number;
  maxActivePerWorkplacePerStudent: number;
}): { ok: true } | { ok: false; code: 'duplicate' | 'max_student'; message: string } {
  if (
    input.activeForLocation > 0 ||
    input.activeForWorkplace >= Math.max(1, input.maxActivePerWorkplacePerStudent)
  ) {
    return { ok: false, code: 'duplicate', message: LOCATION_EXPERIENCE_MESSAGES.duplicate };
  }
  if (input.activeTotal >= input.maxActivePerStudent) {
    return {
      ok: false,
      code: 'max_student',
      message: `سقف تعداد تجربه‌های فعال شما (${input.maxActivePerStudent}) پر شده است.`,
    };
  }
  return { ok: true };
}

export async function evaluateLocationExperienceEligibility(input: {
  studentUserId: string;
  allowedSchoolPaths: readonly string[];
  policy: WorkplaceExperiencesModulePolicy;
  excludeExperienceId?: string;
}): Promise<
  | { ok: true; target: LocationExperienceTarget }
  | { ok: false; code: string; message: string; target: LocationExperienceTarget | null }
> {
  const location = await loadApprovedLocationForStudent(input.studentUserId);
  const resolved = resolveLocationExperienceTarget(location, input.allowedSchoolPaths);
  if (!resolved.ok) {
    return { ok: false, code: resolved.code, message: resolved.message, target: null };
  }

  const base = resolved.target;
  const workplace =
    base.kind === 'workplace'
      ? await findWorkplaceBySourceRegistrationId(base.locationRegistrationId)
      : null;
  const target: LocationExperienceTarget = { ...base, workplace };

  const [activeTotal, activeForLocation, activeForWorkplace] = await Promise.all([
    countActiveExperiencesForStudent(input.studentUserId, input.excludeExperienceId),
    countActiveLocationExperiences(
      input.studentUserId,
      base.locationRegistrationId,
      base.kind,
      input.excludeExperienceId,
    ),
    workplace
      ? countActiveExperiencesForStudentWorkplace(
          input.studentUserId,
          workplace.id,
          input.excludeExperienceId,
        )
      : Promise.resolve(0),
  ]);

  const caps = checkLocationExperienceCaps({
    activeTotal,
    activeForLocation,
    activeForWorkplace,
    maxActivePerStudent: input.policy.eligibility.maxActivePerStudent,
    maxActivePerWorkplacePerStudent: input.policy.eligibility.maxActivePerWorkplacePerStudent,
  });
  if (!caps.ok) {
    return { ok: false, code: caps.code, message: caps.message, target };
  }
  return { ok: true, target };
}
