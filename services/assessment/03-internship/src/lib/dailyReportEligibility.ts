/**
 * قوانین eligibility دفتر گزارشات روزانه (بدون فلو).
 */
import { query } from '../db/index.js';
import {
  isUsableTimingCaseStatus,
  parseCoursePermissionId,
} from './classClassificationRepo.js';
import { isDirectSubmittedTimingItem } from './timingDirectIssueFinalize.js';
import {
  INTERNAL_MENTOR_ROLE,
  WORKSHOP_EXPERT_ROLE,
} from './classStaffAssignmentsRepo.js';
import { todayShamsiYmd } from './shamsiCalendar.js';

const SHAMSI_DATE_RE = /^\d{4}\/\d{2}\/\d{2}$/;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function toEnglishDigits(value: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return value.replace(/[۰-۹٠-٩]/g, (ch) => {
    const fi = fa.indexOf(ch);
    if (fi >= 0) return String(fi);
    const ai = ar.indexOf(ch);
    return ai >= 0 ? String(ai) : ch;
  });
}

/** نرمال‌سازی تاریخ شمسی به YYYY/MM/DD برای مقایسهٔ رشته‌ای. */
export function normalizeShamsiDate(raw: unknown): string | null {
  let s = toEnglishDigits(str(raw)).replace(/-/g, '/');
  const m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!m) return null;
  const y = m[1]!;
  const mo = m[2]!.padStart(2, '0');
  const d = m[3]!.padStart(2, '0');
  const out = `${y}/${mo}/${d}`;
  return SHAMSI_DATE_RE.test(out) ? out : null;
}

export function isReportDateInPermitWindow(
  reportDate: string,
  startDate: string,
  endDate: string,
): boolean {
  const rd = normalizeShamsiDate(reportDate);
  const sd = normalizeShamsiDate(startDate);
  const ed = normalizeShamsiDate(endDate);
  if (!rd || !sd || !ed) return false;
  return rd >= sd && rd <= ed;
}

/** سقف انتخاب تاریخ = کوچک‌تر از پایان مجوز و «امروز» (تهران). */
export function resolveSelectableEndDate(
  permitEndDate: string,
  today: string = todayShamsiYmd(),
): string {
  const ed = normalizeShamsiDate(permitEndDate);
  const td = normalizeShamsiDate(today);
  if (!ed) return td || '';
  if (!td) return ed;
  return ed <= td ? ed : td;
}

export function isReportDateNotAfterToday(
  reportDate: string,
  today: string = todayShamsiYmd(),
): boolean {
  const rd = normalizeShamsiDate(reportDate);
  const td = normalizeShamsiDate(today);
  if (!rd || !td) return false;
  return rd <= td;
}

export type StudentClassMembership = {
  operationalClassId: string;
  className: string;
  schoolOrgPath: string;
  coursePermissionId: string;
};

export type PermitDateWindow = {
  startDate: string;
  endDate: string;
  /** min(endDate, today) — سقف قابل انتخاب در UI/اعتبارسنجی آینده */
  selectableEndDate: string;
  planTitle: string;
};

export type DailyReportEligibilityResult =
  | {
      ok: true;
      membership: StudentClassMembership;
      window: PermitDateWindow;
      reportDate: string;
    }
  | {
      ok: false;
      code: 'location' | 'classification' | 'permit_window' | 'future_date' | 'policy' | 'invalid_date';
      message: string;
      membership?: StudentClassMembership | null;
      window?: PermitDateWindow | null;
    };

type TimingCaseRow = {
  id: string;
  status: string;
  items: unknown;
};

function isApprovedItem(item: Record<string, unknown>): boolean {
  const workflow = item.workflow && typeof item.workflow === 'object'
    ? (item.workflow as Record<string, unknown>)
    : {};
  const state = str(item.state || workflow.state).toLowerCase();
  if (state === 'approved_final' || state === 'issued' || state === 'registered') return true;
  return isDirectSubmittedTimingItem(item);
}

/** بارگذاری بازهٔ مجوز بدون ACL مدیر — برای eligibility دانش‌آموز. */
export async function loadPermitDateWindow(
  coursePermissionId: string,
): Promise<PermitDateWindow | null> {
  const parsed = parseCoursePermissionId(coursePermissionId);
  if (!parsed) return null;

  const r = await query<TimingCaseRow>(
    `SELECT id, status, items
     FROM internship.timing_permission_cases
     WHERE id = $1`,
    [parsed.timingPermissionId],
  );
  const row = r.rows[0];
  if (!row || !isUsableTimingCaseStatus(row.status)) return null;

  const items = Array.isArray(row.items) ? row.items : [];
  const item = items.find((it) => {
    if (!it || typeof it !== 'object') return false;
    return str((it as Record<string, unknown>).id) === parsed.permissionItemId;
  }) as Record<string, unknown> | undefined;
  if (!item || !isApprovedItem(item)) return null;

  const op =
    item.operationalPlan && typeof item.operationalPlan === 'object'
      ? (item.operationalPlan as Record<string, unknown>)
      : {};
  const startDate = str(op.startDate || item.startDate);
  const endDate = str(op.endDate || item.endDate);
  const startNorm = normalizeShamsiDate(startDate);
  const endNorm = normalizeShamsiDate(endDate);
  if (!startNorm || !endNorm) return null;

  return {
    startDate: startNorm,
    endDate: endNorm,
    selectableEndDate: resolveSelectableEndDate(endNorm),
    planTitle: str(op.title || item.planTitle || 'مجوز'),
  };
}

export async function findActiveClassMembershipForStudent(
  studentUserId: string,
): Promise<StudentClassMembership | null> {
  const r = await query<{
    id: string;
    class_name: string;
    school_org_path: string;
    course_permission_id: string;
  }>(
    `SELECT oc.id, oc.class_name, oc.school_org_path, oc.course_permission_id
     FROM internship.operational_class_students ocs
     INNER JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
     WHERE ocs.student_user_id = $1
       AND ocs.status = 'active'
       AND oc.classification_complete = true
       AND oc.status NOT IN ('archived', 'deleted')
     ORDER BY ocs.assigned_at DESC NULLS LAST
     LIMIT 1`,
    [str(studentUserId)],
  );
  const row = r.rows[0];
  if (!row) return null;
  return {
    operationalClassId: str(row.id),
    className: str(row.class_name),
    schoolOrgPath: str(row.school_org_path),
    coursePermissionId: str(row.course_permission_id),
  };
}

export async function studentHasApprovedLocation(studentUserId: string): Promise<boolean> {
  const r = await query<{ ok: number }>(
    `SELECT 1 AS ok
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) IN ('approved', 'finalized')
     LIMIT 1`,
    [str(studentUserId)],
  );
  return Boolean(r.rows[0]);
}

export async function evaluateDailyReportCreateEligibility(input: {
  studentUserId: string;
  reportDate: unknown;
}): Promise<DailyReportEligibilityResult> {
  const reportDate = normalizeShamsiDate(input.reportDate);
  if (!reportDate) {
    return {
      ok: false,
      code: 'invalid_date',
      message: 'تاریخ گزارش نامعتبر است. فرمت معتبر: ۱۴۰۴/۰۱/۰۱',
    };
  }

  const hasLocation = await studentHasApprovedLocation(input.studentUserId);
  if (!hasLocation) {
    return {
      ok: false,
      code: 'location',
      message: 'تا پیش از تأیید محل کارورزی امکان ثبت گزارش روزانه وجود ندارد.',
    };
  }

  const membership = await findActiveClassMembershipForStudent(input.studentUserId);
  if (!membership) {
    return {
      ok: false,
      code: 'classification',
      message: 'هنرجو باید در یک کلاس عملیاتی تکمیل‌شده کلاس‌بندی شده باشد.',
    };
  }

  const window = await loadPermitDateWindow(membership.coursePermissionId);
  if (!window) {
    return {
      ok: false,
      code: 'permit_window',
      message: 'بازهٔ زمانی مجوز دوره برای این کلاس در دسترس نیست.',
      membership,
    };
  }

  if (!isReportDateInPermitWindow(reportDate, window.startDate, window.endDate)) {
    return {
      ok: false,
      code: 'permit_window',
      message: `تاریخ گزارش باید بین ${window.startDate} و ${window.endDate} باشد.`,
      membership,
      window,
    };
  }

  if (!isReportDateNotAfterToday(reportDate)) {
    return {
      ok: false,
      code: 'future_date',
      message: 'ثبت گزارش برای روزهای آینده مجاز نیست؛ حداکثر تا امروز قابل انتخاب است.',
      membership,
      window,
    };
  }

  return { ok: true, membership, window, reportDate };
}

export async function listClassIdsForStaffPersonnel(personnelId: string): Promise<string[]> {
  const pid = str(personnelId);
  if (!pid) return [];
  const r = await query<{ operational_class_id: string }>(
    `SELECT DISTINCT csa.operational_class_id::text AS operational_class_id
     FROM internship.class_staff_assignments csa
     INNER JOIN internship.operational_classes oc ON oc.id = csa.operational_class_id
     WHERE csa.personnel_id = $1
       AND csa.status = 'active'
       AND csa.workflow_role IN ($2, $3)
       AND oc.status NOT IN ('archived', 'deleted')
     UNION
     SELECT oc.id::text
     FROM internship.operational_classes oc
     WHERE oc.status NOT IN ('archived', 'deleted')
       AND (
         (oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) = $1)
         OR (oc.workshop_expert_id IS NOT NULL AND BTRIM(oc.workshop_expert_id) = $1)
       )`,
    [pid, INTERNAL_MENTOR_ROLE, WORKSHOP_EXPERT_ROLE],
  );
  return r.rows.map((row) => str(row.operational_class_id)).filter(Boolean);
}

export async function resolveStaffAuthorRoleForClass(
  personnelId: string,
  operationalClassId: string,
): Promise<'internal_mentor' | 'workshop_expert' | null> {
  const r = await query<{ workflow_role: string }>(
    `SELECT csa.workflow_role
     FROM internship.class_staff_assignments csa
     WHERE csa.personnel_id = $1
       AND csa.operational_class_id = $2::uuid
       AND csa.status = 'active'
       AND csa.workflow_role IN ($3, $4)
     ORDER BY CASE csa.workflow_role WHEN $3 THEN 0 ELSE 1 END
     LIMIT 1`,
    [str(personnelId), str(operationalClassId), INTERNAL_MENTOR_ROLE, WORKSHOP_EXPERT_ROLE],
  );
  const role = str(r.rows[0]?.workflow_role);
  if (role === INTERNAL_MENTOR_ROLE) return 'internal_mentor';
  if (role === WORKSHOP_EXPERT_ROLE) return 'workshop_expert';

  const proj = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
    `SELECT supervisor_id, workshop_expert_id
     FROM internship.operational_classes
     WHERE id = $1::uuid`,
    [str(operationalClassId)],
  );
  const row = proj.rows[0];
  if (!row) return null;
  if (str(row.supervisor_id) === str(personnelId)) return 'internal_mentor';
  if (str(row.workshop_expert_id) === str(personnelId)) return 'workshop_expert';
  return null;
}
