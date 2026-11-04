/**
 * تصویر اطلاعاتی تجربه در لحظهٔ ارسال.
 * سرور پر می‌کند؛ فیلدهای کلاینت نادیده گرفته می‌شوند.
 */
import { query } from '../db/index.js';
import {
  findActiveClassMembershipForStudent,
  loadPermitDateWindow,
} from './dailyReportEligibility.js';
import { formatMajorCodeWithTitle, resolveMajorDisplaysByIds } from './majorDisplay.js';

export type ExperienceRatingSubject = 'workplace' | 'course';
export type ExperienceLocationScope = 'inside_school' | 'outside_school';

export type ExperienceContextSnapshot = {
  schemaVersion: 1;
  source: 'submit' | 'backfill';
  capturedAt: string;
  ratingSubject: ExperienceRatingSubject;
  studentName: string;
  schoolName: string;
  schoolOrgPath: string;
  locationRegistrationId: string;
  locationOrgName: string;
  locationScope: ExperienceLocationScope | '';
  placementMode: string;
  academicYear: string;
  periodType: string;
  periodTypeLabel: string;
  grade: string;
  majorCode: string;
  majorTitle: string;
  majorLabel: string;
  className: string;
  operationalClassId: string;
  coursePermissionId: string;
  courseTitle: string;
  workplaceId: string;
  workplaceName: string;
};

export type ExperienceContextColumns = {
  locationRegistrationId: string | null;
  locationScope: ExperienceLocationScope | null;
  operationalClassId: string | null;
  coursePermissionId: string;
  snapshot: ExperienceContextSnapshot;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function periodTypeLabelFa(raw: string): string {
  const v = str(raw).toLowerCase();
  if (v === 'summer') return 'تابستان';
  if (v === 'during_year' || v === 'during-year') return 'ضمن‌سال';
  return str(raw);
}

export function deriveLocationScopeFromFormData(formData: unknown): ExperienceLocationScope | null {
  if (!formData || typeof formData !== 'object' || Array.isArray(formData)) return null;
  const fd = formData as Record<string, unknown>;
  const scope = str(fd.workplaceLocationScope || fd.locationScope).toLowerCase();
  if (scope === 'inside_school' || scope === 'outside_school') return scope;
  const placement = str(fd.placementMode).toLowerCase();
  if (placement === 'inside_school_classify') return 'inside_school';
  if (placement === 'standard') return 'outside_school';
  return 'outside_school';
}

export function ratingSubjectLabelFa(subject: string): string {
  return str(subject).toLowerCase() === 'course' ? 'امتیاز دوره' : 'امتیاز مرکز';
}

export function locationScopeLabelFa(scope: string): string {
  const v = str(scope).toLowerCase();
  if (v === 'inside_school') return 'داخل هنرستان';
  if (v === 'outside_school') return 'خارج از هنرستان';
  return '';
}

/**
 * برچسب وضعیت. انتشار فقط برای تجربهٔ محل خارجی است؛
 * تا مرکز در بانک ساخته نشده، تأییدشده روی صفحهٔ مرکز دیده نمی‌شود.
 */
export function experiencePublishLabelFa(
  status: string,
  ratingSubject: string,
  hasWorkplace = true,
): string {
  const st = str(status).toLowerCase();
  if (st === 'draft') return 'پیش‌نویس';
  if (st === 'withdrawn') return 'حذف‌شده توسط هنرجو';
  if (str(ratingSubject).toLowerCase() === 'course' || st === 'submitted') return 'ثبت‌شده برای دوره';
  if (st === 'pending_review') return hasWorkplace ? 'در انتظار انتشار روی مرکز' : 'در انتظار تأیید مدیر';
  if (st === 'approved') return hasWorkplace ? 'منتشرشده روی مرکز' : 'تأییدشده برای انتشار';
  if (st === 'rejected') return hasWorkplace ? 'منتشر نشده روی مرکز' : 'منتشر نشده';
  return 'ثبت‌شده';
}

export function isStaffVisibleExperienceStatus(status: string): boolean {
  const st = str(status).toLowerCase();
  return st === 'pending_review' || st === 'submitted' || st === 'approved' || st === 'rejected';
}

export function readExperienceContextSnapshot(raw: unknown): ExperienceContextSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const ratingSubject = str(o.ratingSubject).toLowerCase() === 'course' ? 'course' : 'workplace';
  const locationScopeRaw = str(o.locationScope).toLowerCase();
  const locationScope: ExperienceLocationScope | '' =
    locationScopeRaw === 'inside_school' || locationScopeRaw === 'outside_school'
      ? locationScopeRaw
      : '';
  return {
    schemaVersion: 1,
    source: str(o.source) === 'backfill' ? 'backfill' : 'submit',
    capturedAt: str(o.capturedAt),
    ratingSubject,
    studentName: str(o.studentName),
    schoolName: str(o.schoolName),
    schoolOrgPath: str(o.schoolOrgPath),
    locationRegistrationId: str(o.locationRegistrationId),
    locationOrgName: str(o.locationOrgName),
    locationScope,
    placementMode: str(o.placementMode),
    academicYear: str(o.academicYear),
    periodType: str(o.periodType),
    periodTypeLabel: str(o.periodTypeLabel),
    grade: str(o.grade),
    majorCode: str(o.majorCode),
    majorTitle: str(o.majorTitle),
    majorLabel: str(o.majorLabel),
    className: str(o.className),
    operationalClassId: str(o.operationalClassId),
    coursePermissionId: str(o.coursePermissionId),
    courseTitle: str(o.courseTitle),
    workplaceId: str(o.workplaceId),
    workplaceName: str(o.workplaceName),
  };
}

export function preferContextText(snapshotValue: unknown, liveValue: unknown): string {
  const fromSnap = str(snapshotValue);
  if (fromSnap) return fromSnap;
  return str(liveValue);
}

type LocationContextRow = {
  id: string;
  student_name: string;
  school: string;
  school_org_path: string;
  org_name: string;
  form_data: unknown;
};

function formText(formData: unknown, keys: string[]): string {
  if (!formData || typeof formData !== 'object' || Array.isArray(formData)) return '';
  const fd = formData as Record<string, unknown>;
  for (const key of keys) {
    const value = str(fd[key]);
    if (value) return value;
  }
  return '';
}

export async function loadApprovedLocationForStudent(
  studentUserId: string,
): Promise<LocationContextRow | null> {
  const r = await query<LocationContextRow>(
    `SELECT id::text AS id, student_name, school, school_org_path, org_name, form_data
     FROM internship.location_registrations
     WHERE student_user_id = $1
       AND LOWER(BTRIM(status)) IN ('approved', 'finalized')
     ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
     LIMIT 1`,
    [str(studentUserId)],
  );
  return r.rows[0] ?? null;
}

export async function captureStudentExperienceContext(input: {
  studentUserId: string;
  studentName: string;
  schoolOrgPath: string;
  schoolName?: string;
  ratingSubject: ExperienceRatingSubject;
  workplaceId?: string | null;
  workplaceName?: string | null;
}): Promise<ExperienceContextColumns> {
  const location = await loadApprovedLocationForStudent(input.studentUserId);
  const locationScope = location ? deriveLocationScopeFromFormData(location.form_data) : null;
  const periodType = location
    ? formText(location.form_data, ['periodType', 'period_type'])
    : '';
  const majorCode = location
    ? formText(location.form_data, ['majorCode', 'major', 'sidaMajorId'])
    : '';
  let majorTitle = location
    ? formText(location.form_data, ['majorTitle', 'majorLabel', 'majorName', 'field'])
    : '';
  if (majorTitle === majorCode) majorTitle = '';

  let majorLabel = formatMajorCodeWithTitle(majorCode, majorTitle) || majorTitle || majorCode;
  if (/^\d+$/.test(majorCode)) {
    try {
      const displays = await resolveMajorDisplaysByIds([majorCode]);
      if (displays[majorCode]) {
        majorLabel = displays[majorCode];
        if (majorLabel.includes(' / ')) {
          majorTitle = majorLabel.slice(0, majorLabel.lastIndexOf(' / ')).trim() || majorTitle;
        }
      }
    } catch {
      majorLabel = formatMajorCodeWithTitle(majorCode, majorTitle) || majorCode;
    }
  }

  let className = '';
  let operationalClassId: string | null = null;
  let coursePermissionId = '';
  let courseTitle = '';
  try {
    const membership = await findActiveClassMembershipForStudent(input.studentUserId);
    if (membership) {
      className = membership.className;
      operationalClassId = membership.operationalClassId || null;
      coursePermissionId = membership.coursePermissionId;
      if (coursePermissionId) {
        const window = await loadPermitDateWindow(coursePermissionId);
        courseTitle = str(window?.planTitle);
      }
    }
  } catch {
    className = '';
    operationalClassId = null;
    coursePermissionId = '';
    courseTitle = '';
  }

  const locationRegistrationId = location && UUID_RE.test(location.id) ? location.id : null;
  const snapshot: ExperienceContextSnapshot = {
    schemaVersion: 1,
    source: 'submit',
    capturedAt: new Date().toISOString(),
    ratingSubject: input.ratingSubject,
    studentName: str(input.studentName) || str(location?.student_name),
    schoolName: str(input.schoolName) || str(location?.school),
    schoolOrgPath: str(input.schoolOrgPath) || str(location?.school_org_path),
    locationRegistrationId: locationRegistrationId || '',
    locationOrgName: str(location?.org_name),
    locationScope: locationScope || '',
    placementMode: location ? formText(location.form_data, ['placementMode']) : '',
    academicYear: location ? formText(location.form_data, ['academicYear', 'academic_year']) : '',
    periodType,
    periodTypeLabel: periodTypeLabelFa(periodType),
    grade: location ? formText(location.form_data, ['grade']) : '',
    majorCode,
    majorTitle,
    majorLabel,
    className,
    operationalClassId: operationalClassId || '',
    coursePermissionId,
    courseTitle,
    workplaceId: str(input.workplaceId),
    workplaceName: str(input.workplaceName),
  };

  return {
    locationRegistrationId,
    locationScope,
    operationalClassId: operationalClassId && UUID_RE.test(operationalClassId) ? operationalClassId : null,
    coursePermissionId,
    snapshot,
  };
}
