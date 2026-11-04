import type { PoolClient } from 'pg';
import { staffHourCapMismatchApiFields } from './staffHourCapMismatch.js';
import { query } from '../db/index.js';
import { queryOnClient } from './staffAssignmentProfileLock.js';
import type { ApprovedCourseOption } from './classClassificationRepo.js';
import {
  DEFAULT_STAFF_HOUR_CAP,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolveStaffHourCapParams,
  type StaffAssignmentHourCapParams,
} from './internshipRuntimePolicies.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** پیشوند کلید پروفایل سطح آموزشگاه به‌ازای دوره تحصیلی */
export const SCHOOL_ADMIN_STAFF_KEY_PREFIX = '__school_admin_staff__:';
/** کلید قدیمی بدون سال — فقط برای سازگاری تشخیص */
export const SCHOOL_ADMIN_STAFF_COURSE_KEY = '__school_admin_staff__';

/** فقط پروفایل‌های جاری F07 (آموزشگاه + سال تحصیلی) — نه کلید برهنه و نه دورهٔ قدیمی */
export function sqlCanonicalSchoolAdminStaffCourse(alias = 'csp'): string {
  const col = alias ? `${alias}.course_permission_id` : 'course_permission_id';
  return `${col} LIKE '${SCHOOL_ADMIN_STAFF_KEY_PREFIX.replace(/'/g, "''")}%'`;
}

export function isCanonicalSchoolAdminStaffCourseKey(coursePermissionId: string): boolean {
  return str(coursePermissionId).startsWith(SCHOOL_ADMIN_STAFF_KEY_PREFIX);
}

/** پیش‌فرض سخت‌کد (fallback وقتی policy در دسترس نیست) */
export const INDIVIDUAL_HOUR_CAP = DEFAULT_STAFF_HOUR_CAP.individualCap;

let hourCapParamsCache: { at: number; value: StaffAssignmentHourCapParams } | null = null;
const HOUR_CAP_CACHE_MS = 15_000;

export async function loadStaffHourCapParams(): Promise<StaffAssignmentHourCapParams> {
  const now = Date.now();
  if (hourCapParamsCache && now - hourCapParamsCache.at < HOUR_CAP_CACHE_MS) {
    return hourCapParamsCache.value;
  }
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    const value = resolveStaffHourCapParams(mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data));
    hourCapParamsCache = { at: now, value };
    return value;
  } catch {
    return { ...DEFAULT_STAFF_HOUR_CAP };
  }
}

export type HourCapSummary = {
  classifiedClassCount: number;
  supervisorReadyClassCount: number;
  studentCountInside: number;
  studentCountOutside: number;
  rawInsideHours: number;
  rawOutsideHours: number;
  hourCapInside: number;
  hourCapOutside: number;
  hourCapTotal: number;
  hourCapAllocated: number;
  hourCapRemaining: number;
  individualHourCap: number;
  formulaVersion: string;
  scope: 'school' | 'course';
  academicYear: string;
};

export function normalizeAcademicYearKey(academicYear: string): string {
  return str(academicYear)
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function schoolAdminStaffCourseKey(academicYear: string): string {
  const ay = normalizeAcademicYearKey(academicYear);
  if (!ay) throw new Error('دوره تحصیلی الزامی است.');
  return `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}${ay}`;
}

export function parseSchoolAdminStaffAcademicYear(coursePermissionId: string): string | null {
  const id = str(coursePermissionId);
  if (id.startsWith(SCHOOL_ADMIN_STAFF_KEY_PREFIX)) {
    return id.slice(SCHOOL_ADMIN_STAFF_KEY_PREFIX.length) || null;
  }
  return null;
}

export function isSchoolAdminStaffScope(coursePermissionId: string): boolean {
  const id = str(coursePermissionId);
  return id === SCHOOL_ADMIN_STAFF_COURSE_KEY || id.startsWith(SCHOOL_ADMIN_STAFF_KEY_PREFIX);
}

/** تطبیق نرم سال تحصیلی روی ردیف‌های کلاس */
export function academicYearsMatch(a: string, b: string): boolean {
  const na = normalizeAcademicYearKey(a);
  const nb = normalizeAcademicYearKey(b);
  return !!na && !!nb && na === nb;
}

/**
 * سقف اداری یک دوره تحصیلی در آموزشگاه:
 * همه کلاس‌های کلاس‌بندی‌شده همان academic_year (ضمن‌سال + تابستان)
 * (هنرجوی داخل × ۰.۹) + (هنرجوی خارج × ۱.۱۵)
 */
export async function computeSchoolAdminHourCapSummary(
  schoolOrgPath: string,
  academicYear: string,
): Promise<HourCapSummary> {
  const school = str(schoolOrgPath);
  const ay = normalizeAcademicYearKey(academicYear);
  if (!ay) {
    throw new Error('دوره تحصیلی برای محاسبه سقف الزامی است.');
  }
  const courseKey = schoolAdminStaffCourseKey(ay);

  const r = await query<{
    location_scope: string;
    classification_complete: boolean;
    class_staff_status: string;
    student_count: number;
    academic_year: string;
    period_type: string;
  }>(
    `SELECT location_scope, classification_complete, class_staff_status,
            (
              SELECT COUNT(*)::int
              FROM internship.operational_class_students s
              WHERE s.operational_class_id = oc.id AND s.status = 'active'
            ) AS student_count,
            academic_year, period_type
     FROM internship.operational_classes oc
     WHERE school_org_path = $1 AND status NOT IN ('archived', 'deleted')`,
    [school],
  );

  let studentCountInside = 0;
  let studentCountOutside = 0;
  let classifiedClassCount = 0;
  let supervisorReadyClassCount = 0;

  for (const row of r.rows) {
    if (!row.classification_complete) continue;
    if (!academicYearsMatch(row.academic_year, ay)) continue;
    classifiedClassCount += 1;
    const staffStatus = str(row.class_staff_status);
    if (staffStatus === 'supervisor_assigned' || staffStatus === 'complete') {
      supervisorReadyClassCount += 1;
    }
    const n = Number(row.student_count) || 0;
    if (str(row.location_scope) === 'inside_school') studentCountInside += n;
    else studentCountOutside += n;
  }

  const caps = await loadStaffHourCapParams();
  const hourCapInside = Math.round(studentCountInside * caps.insideMultiplier * 100) / 100;
  const hourCapOutside = Math.round(studentCountOutside * caps.outsideMultiplier * 100) / 100;
  const hourCapTotal = Math.round((hourCapInside + hourCapOutside) * 100) / 100;

  const alloc = await query<{ total: string }>(
    `SELECT COALESCE(SUM(allocated_hours), 0)::text AS total
     FROM internship.course_admin_staff_assignments
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'`,
    [courseKey, school],
  );
  const hourCapAllocated = Number(alloc.rows[0]?.total) || 0;
  const hourCapRemaining = Math.round((hourCapTotal - hourCapAllocated) * 100) / 100;

  return {
    classifiedClassCount,
    supervisorReadyClassCount,
    studentCountInside,
    studentCountOutside,
    rawInsideHours: studentCountInside,
    rawOutsideHours: studentCountOutside,
    hourCapInside,
    hourCapOutside,
    hourCapTotal,
    hourCapAllocated,
    hourCapRemaining,
    individualHourCap: caps.individualCap,
    formulaVersion: caps.formulaVersion,
    scope: 'school',
    academicYear: ay,
  };
}

export async function computeCourseHourCapSummary(
  coursePermissionId: string,
  schoolOrgPath: string,
  _course?: ApprovedCourseOption | null,
): Promise<HourCapSummary> {
  const ay = parseSchoolAdminStaffAcademicYear(coursePermissionId);
  if (ay || str(coursePermissionId) === SCHOOL_ADMIN_STAFF_COURSE_KEY) {
    if (!ay) {
      throw new Error('برای تخصیص عوامل اداری، انتخاب دوره تحصیلی الزامی است.');
    }
    return computeSchoolAdminHourCapSummary(schoolOrgPath, ay);
  }

  const courseId = str(coursePermissionId);
  const school = str(schoolOrgPath);
  const r = await query<{
    location_scope: string;
    classification_complete: boolean;
    class_staff_status: string;
    student_count: number;
    academic_year: string;
  }>(
    `SELECT location_scope, classification_complete, class_staff_status,
            (
              SELECT COUNT(*)::int
              FROM internship.operational_class_students s
              WHERE s.operational_class_id = oc.id AND s.status = 'active'
            ) AS student_count,
            academic_year
     FROM internship.operational_classes oc
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status NOT IN ('archived', 'deleted')`,
    [courseId, school],
  );

  let studentCountInside = 0;
  let studentCountOutside = 0;
  let classifiedClassCount = 0;
  let supervisorReadyClassCount = 0;
  let academicYear = '';

  for (const row of r.rows) {
    if (!row.classification_complete) continue;
    classifiedClassCount += 1;
    if (!academicYear) academicYear = str(row.academic_year);
    const staffStatus = str(row.class_staff_status);
    if (staffStatus === 'supervisor_assigned' || staffStatus === 'complete') {
      supervisorReadyClassCount += 1;
    }
    const n = Number(row.student_count) || 0;
    if (str(row.location_scope) === 'inside_school') studentCountInside += n;
    else studentCountOutside += n;
  }

  const caps = await loadStaffHourCapParams();
  const hourCapInside = Math.round(studentCountInside * caps.insideMultiplier * 100) / 100;
  const hourCapOutside = Math.round(studentCountOutside * caps.outsideMultiplier * 100) / 100;
  const hourCapTotal = Math.round((hourCapInside + hourCapOutside) * 100) / 100;

  const alloc = await query<{ total: string }>(
    `SELECT COALESCE(SUM(allocated_hours), 0)::text AS total
     FROM internship.course_admin_staff_assignments
     WHERE course_permission_id = $1 AND school_org_path = $2 AND status = 'active'`,
    [courseId, school],
  );
  const hourCapAllocated = Number(alloc.rows[0]?.total) || 0;
  const hourCapRemaining = Math.round((hourCapTotal - hourCapAllocated) * 100) / 100;

  return {
    classifiedClassCount,
    supervisorReadyClassCount,
    studentCountInside,
    studentCountOutside,
    rawInsideHours: studentCountInside,
    rawOutsideHours: studentCountOutside,
    hourCapInside,
    hourCapOutside,
    hourCapTotal,
    hourCapAllocated,
    hourCapRemaining,
    individualHourCap: caps.individualCap,
    formulaVersion: caps.formulaVersion,
    scope: 'course',
    academicYear,
  };
}

export async function persistHourCapOnProfile(
  profileId: string,
  summary: HourCapSummary,
  client?: PoolClient,
): Promise<void> {
  await queryOnClient(
    client,
    `UPDATE internship.course_staff_assignment_profiles SET
       hour_cap_inside = $2,
       hour_cap_outside = $3,
       hour_cap_total = $4,
       hour_cap_allocated = $5,
       individual_hour_cap = $6,
       hour_cap_formula_version = $7,
       academic_year = CASE WHEN $8 <> '' THEN $8 ELSE academic_year END,
       updated_at = NOW()
     WHERE id = $1`,
    [
      profileId,
      summary.hourCapInside,
      summary.hourCapOutside,
      summary.hourCapTotal,
      summary.hourCapAllocated,
      summary.individualHourCap,
      summary.formulaVersion,
      str(summary.academicYear),
    ],
  );
}

export type ClassReadinessRow = {
  operationalClassId: string;
  className: string;
  studentCount: number;
  locationScope: string;
  periodType: string;
  academicYear: string;
  classStaffStatus: string;
  supervisorId: string | null;
  supervisorName: string;
  deepLinkOperationalClassId: string;
};

export async function listClassReadinessForProfile(
  coursePermissionId: string,
  schoolOrgPath: string,
  supervisorNames: Map<string, string>,
): Promise<ClassReadinessRow[]> {
  const school = str(schoolOrgPath);
  const ay = parseSchoolAdminStaffAcademicYear(coursePermissionId);
  const schoolScope = isSchoolAdminStaffScope(coursePermissionId);

  const r = await query<{
    id: string;
    class_name: string;
    student_count: number;
    location_scope: string;
    class_staff_status: string;
    supervisor_id: string | null;
    classification_complete: boolean;
    academic_year: string;
    period_type: string;
  }>(
    schoolScope
      ? `SELECT id, class_name,
                (
                  SELECT COUNT(*)::int
                  FROM internship.operational_class_students s
                  WHERE s.operational_class_id = oc.id AND s.status = 'active'
                ) AS student_count,
                location_scope, class_staff_status, supervisor_id,
                classification_complete, academic_year, period_type
         FROM internship.operational_classes oc
         WHERE school_org_path = $1 AND status NOT IN ('archived', 'deleted')
         ORDER BY class_name`
      : `SELECT id, class_name,
                (
                  SELECT COUNT(*)::int
                  FROM internship.operational_class_students s
                  WHERE s.operational_class_id = oc.id AND s.status = 'active'
                ) AS student_count,
                location_scope, class_staff_status, supervisor_id,
                classification_complete, academic_year, period_type
         FROM internship.operational_classes oc
         WHERE course_permission_id = $1 AND school_org_path = $2 AND status NOT IN ('archived', 'deleted')
         ORDER BY class_name`,
    schoolScope ? [school] : [str(coursePermissionId), school],
  );

  return r.rows
    .filter((row) => {
      if (!row.classification_complete) return false;
      if (schoolScope) {
        if (!ay) return false;
        return academicYearsMatch(row.academic_year, ay);
      }
      return true;
    })
    .map((row) => {
      const supervisorId = str(row.supervisor_id) || null;
      return {
        operationalClassId: row.id,
        className: row.class_name,
        studentCount: Number(row.student_count) || 0,
        locationScope: str(row.location_scope) || 'inside_school',
        periodType: str(row.period_type),
        academicYear: str(row.academic_year),
        classStaffStatus: str(row.class_staff_status) || 'pending',
        supervisorId,
        supervisorName: supervisorId ? str(supervisorNames.get(supervisorId)) || supervisorId : '—',
        deepLinkOperationalClassId: row.id,
      };
    });
}

export type AcademicPeriodOption = {
  academicYear: string;
  label: string;
  classifiedClassCount: number;
  classCountInside: number;
  classCountOutside: number;
  studentCountInside: number;
  studentCountOutside: number;
  hourCapTotal: number;
  hourCapAllocated: number;
  hourCapRemaining: number;
  profileId: string | null;
  trackingCode: string | null;
  workflowStatus: string | null;
  hasAssignment: boolean;
  hasDuringYear: boolean;
  hasSummer: boolean;
  coursePermissionId: string;
  classificationRosterStaleActive?: boolean;
  hourCapNeedsReview?: boolean;
  hourCapNeedsReviewMessage?: string;
  storedHourCapTotal?: number;
};

/** دوره‌های تحصیلی قابل انتخاب برای تخصیص عوامل اداری مدرسه (+ آمار هاب مدیر) */
export async function listSchoolAcademicPeriodsForAdminStaff(
  schoolOrgPath: string,
  schoolNameHint?: string,
): Promise<AcademicPeriodOption[]> {
  const school = str(schoolOrgPath);
  if (!school) return [];
  const schoolName = str(schoolNameHint);

  const classRows = await query<{
    academic_year: string;
    period_type: string;
    classification_complete: boolean;
    location_scope: string;
    student_count: number;
  }>(
    `SELECT academic_year, period_type, classification_complete, location_scope,
            (
              SELECT COUNT(*)::int
              FROM internship.operational_class_students s
              WHERE s.operational_class_id = oc.id AND s.status = 'active'
            ) AS student_count
     FROM internship.operational_classes oc
     WHERE school_org_path = $1 AND status NOT IN ('archived', 'deleted')
       AND NULLIF(BTRIM(academic_year), '') IS NOT NULL`,
    [school],
  );

  const caseRows = schoolName
    ? await query<{ academic_year: string }>(
        `SELECT DISTINCT academic_year
         FROM internship.timing_permission_cases
         WHERE NULLIF(BTRIM(academic_year), '') IS NOT NULL
           AND LOWER(TRIM(school)) = LOWER(TRIM($1))`,
        [schoolName],
      )
    : { rows: [] as Array<{ academic_year: string }> };

  const profileRows = await query<{
    id: string;
    course_permission_id: string;
    workflow_status: string;
    academic_year: string | null;
    tracking_code: string | null;
    hour_cap_total: string | number | null;
    hour_cap_allocated: string | number | null;
    form_data: unknown;
  }>(
    `SELECT id, course_permission_id, workflow_status, academic_year, tracking_code,
            hour_cap_total, hour_cap_allocated, form_data
     FROM internship.course_staff_assignment_profiles
     WHERE school_org_path = $1
       AND ${sqlCanonicalSchoolAdminStaffCourse('')}`,
    [school],
  );

  const allocRows = await query<{
    course_permission_id: string;
    total: string;
  }>(
    `SELECT course_permission_id, COALESCE(SUM(allocated_hours), 0)::text AS total
     FROM internship.course_admin_staff_assignments
     WHERE school_org_path = $1 AND status = 'active'
       AND course_permission_id LIKE $2
     GROUP BY course_permission_id`,
    [school, `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}%`],
  );

  const lineCountRows = await query<{
    course_permission_id: string;
    cnt: string;
  }>(
    `SELECT course_permission_id, COUNT(*)::text AS cnt
     FROM internship.course_admin_staff_assignments
     WHERE school_org_path = $1 AND status = 'active'
       AND course_permission_id LIKE $2
     GROUP BY course_permission_id`,
    [school, `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}%`],
  );

  type Acc = {
    academicYear: string;
    classifiedClassCount: number;
    classCountInside: number;
    classCountOutside: number;
    studentCountInside: number;
    studentCountOutside: number;
    hasDuringYear: boolean;
    hasSummer: boolean;
  };
  const byAy = new Map<string, Acc>();

  function touch(rawAy: string): Acc {
    const key = normalizeAcademicYearKey(rawAy);
    const display = str(rawAy) || key;
    let acc = byAy.get(key);
    if (!acc) {
      acc = {
        academicYear: display,
        classifiedClassCount: 0,
        classCountInside: 0,
        classCountOutside: 0,
        studentCountInside: 0,
        studentCountOutside: 0,
        hasDuringYear: false,
        hasSummer: false,
      };
      byAy.set(key, acc);
    }
    return acc;
  }

  for (const row of classRows.rows) {
    const acc = touch(row.academic_year);
    if (row.classification_complete) {
      acc.classifiedClassCount += 1;
      const n = Number(row.student_count) || 0;
      if (str(row.location_scope) === 'inside_school') {
        acc.classCountInside += 1;
        acc.studentCountInside += n;
      } else {
        acc.classCountOutside += 1;
        acc.studentCountOutside += n;
      }
    }
    const pt = str(row.period_type);
    if (pt === 'during_year') acc.hasDuringYear = true;
    if (pt === 'summer') acc.hasSummer = true;
  }
  for (const row of caseRows.rows) {
    touch(row.academic_year);
  }

  const profileByAy = new Map<
    string,
    {
      id: string;
      workflowStatus: string;
      trackingCode: string | null;
      hourCapTotal: number;
      hourCapAllocated: number;
      formData: unknown;
    }
  >();
  for (const row of profileRows.rows) {
    const ayFromKey = parseSchoolAdminStaffAcademicYear(row.course_permission_id);
    const ay = normalizeAcademicYearKey(ayFromKey || row.academic_year || '');
    if (!ay) continue;
    profileByAy.set(ay, {
      id: str(row.id),
      workflowStatus: str(row.workflow_status) || 'not_started',
      trackingCode: str(row.tracking_code) || null,
      hourCapTotal: Number(row.hour_cap_total) || 0,
      hourCapAllocated: Number(row.hour_cap_allocated) || 0,
      formData: row.form_data,
    });
  }

  const allocByCourse = new Map<string, number>();
  for (const row of allocRows.rows) {
    allocByCourse.set(str(row.course_permission_id), Number(row.total) || 0);
  }
  const lineCountByCourse = new Map<string, number>();
  for (const row of lineCountRows.rows) {
    lineCountByCourse.set(str(row.course_permission_id), Number(row.cnt) || 0);
  }

  const caps = await loadStaffHourCapParams();

  return [...byAy.values()]
    .filter((a) => a.classifiedClassCount > 0 || a.hasDuringYear || a.hasSummer || !!a.academicYear)
    .sort((a, b) => normalizeAcademicYearKey(b.academicYear).localeCompare(normalizeAcademicYearKey(a.academicYear)))
    .map((a) => {
      const ayKey = normalizeAcademicYearKey(a.academicYear);
      const coursePermissionId = schoolAdminStaffCourseKey(a.academicYear);
      const hourCapInside = Math.round(a.studentCountInside * caps.insideMultiplier * 100) / 100;
      const hourCapOutside = Math.round(a.studentCountOutside * caps.outsideMultiplier * 100) / 100;
      const hourCapTotal = Math.round((hourCapInside + hourCapOutside) * 100) / 100;
      const hourCapAllocated = allocByCourse.get(coursePermissionId) || 0;
      const hourCapRemaining = Math.round((hourCapTotal - hourCapAllocated) * 100) / 100;
      const profile = profileByAy.get(ayKey) || null;
      const workflowStatus = profile?.workflowStatus || null;
      const lineCount = lineCountByCourse.get(coursePermissionId) || 0;
      const hasAssignment = !!(
        profile &&
        (workflowStatus !== 'not_started' || lineCount > 0)
      );
      const mismatch = staffHourCapMismatchApiFields({
        hasAssignment,
        allocatedHours: hourCapAllocated,
        storedHourCapTotal: profile?.hourCapTotal ?? 0,
        liveHourCapTotal: hourCapTotal,
        formData: profile?.formData,
      });
      return {
        academicYear: a.academicYear,
        label: `دوره تحصیلی ${a.academicYear}`,
        classifiedClassCount: a.classifiedClassCount,
        classCountInside: a.classCountInside,
        classCountOutside: a.classCountOutside,
        studentCountInside: a.studentCountInside,
        studentCountOutside: a.studentCountOutside,
        hourCapTotal,
        hourCapAllocated,
        hourCapRemaining,
        profileId: profile?.id || null,
        trackingCode: profile?.trackingCode || null,
        workflowStatus,
        hasAssignment,
        hasDuringYear: a.hasDuringYear,
        hasSummer: a.hasSummer,
        coursePermissionId,
        ...mismatch,
      };
    });
}
