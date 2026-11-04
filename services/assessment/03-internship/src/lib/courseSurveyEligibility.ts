/**
 * Eligibility ثبت نظرسنجی کیفیت دوره (بدون فلو).
 */
import { query } from '../db/index.js';
import { parseCoursePermissionId } from './classClassificationRepo.js';
import {
  findActiveClassMembershipForStudent,
  loadPermitDateWindow,
  studentHasApprovedLocation,
  type PermitDateWindow,
  type StudentClassMembership,
} from './dailyReportEligibility.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type ApprovedLocationRef = {
  locationRegistrationId: string;
  orgName: string;
};

export type CourseSurveyEligibilityResult =
  | {
      ok: true;
      membership: StudentClassMembership;
      location: ApprovedLocationRef;
      permissionItemId: string;
      window: PermitDateWindow | null;
    }
  | {
      ok: false;
      code: 'location' | 'classification' | 'permission' | 'permit_window';
      message: string;
      membership?: StudentClassMembership | null;
      location?: ApprovedLocationRef | null;
    };

export async function findApprovedLocationForStudent(
  studentUserId: string,
): Promise<ApprovedLocationRef | null> {
  const r = await query<{ id: string; org_name: string }>(
    `SELECT id::text AS id, org_name
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) IN ('approved', 'finalized')
     ORDER BY updated_at DESC NULLS LAST
     LIMIT 1`,
    [str(studentUserId)],
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    locationRegistrationId: str(row.id),
    orgName: str(row.org_name),
  };
}

export async function evaluateCourseSurveySubmitEligibility(input: {
  studentUserId: string;
}): Promise<CourseSurveyEligibilityResult> {
  const hasLocation = await studentHasApprovedLocation(input.studentUserId);
  if (!hasLocation) {
    return {
      ok: false,
      code: 'location',
      message: 'تا پیش از تأیید محل کارورزی امکان ثبت نظرسنجی وجود ندارد.',
    };
  }

  const location = await findApprovedLocationForStudent(input.studentUserId);
  if (!location) {
    return {
      ok: false,
      code: 'location',
      message: 'محل کارورزی تأییدشده برای هنرجو یافت نشد.',
    };
  }

  const membership = await findActiveClassMembershipForStudent(input.studentUserId);
  if (!membership) {
    return {
      ok: false,
      code: 'classification',
      message: 'هنرجو باید در یک کلاس عملیاتی تکمیل‌شده کلاس‌بندی شده باشد.',
      location,
    };
  }

  const parsed = parseCoursePermissionId(membership.coursePermissionId);
  if (!parsed) {
    return {
      ok: false,
      code: 'permission',
      message: 'شناسهٔ مجوز دوره برای کلاس نامعتبر است.',
      membership,
      location,
    };
  }

  const window = await loadPermitDateWindow(membership.coursePermissionId);
  if (!window) {
    return {
      ok: false,
      code: 'permit_window',
      message: 'بازهٔ زمانی مجوز دوره برای این کلاس در دسترس نیست.',
      membership,
      location,
    };
  }

  return {
    ok: true,
    membership,
    location,
    permissionItemId: parsed.permissionItemId,
    window,
  };
}
