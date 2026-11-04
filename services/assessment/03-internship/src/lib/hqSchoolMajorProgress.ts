/**
 * حالت A — هر ردیف یک رشته داخل یک مدرسه است.
 * ستون‌های دانش‌آموز، تعیین محل، مجوز، کلاس‌بندی و نمره برای همان رشته پر می‌شوند
 * و با رشتهٔ کناری جمع نمی‌شوند.
 *
 * تعداد دانش‌آموز از فهرست UPRO همان هنرستان (پایه ۱۱ و ۱۲، سال فعال) است.
 * متریک‌های پیشرفت از دیتابیس کارورزی، با همان دانهٔ مدرسه×رشته.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchOrganHierarchy,
  fetchOrganLocalIdsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchStudentProfilesAtOrgan,
  type BaseEntityProfileRow,
  type OrganHierarchyItem,
} from './baseEntityClient.js';
import { buildTerritoryOrgPrefixSql, SQL_OC_GRADE_BUCKET } from './hqProcessAnalyticsQuery.js';
import {
  SQL_LR_GENDER_BUCKET,
  SQL_LR_GRADE_BUCKET,
  SQL_LR_IS_APPROVED,
  SQL_LR_LOCATION_SCOPE_BUCKET_FORM,
  SQL_LR_PERIOD_TYPE_BUCKET_FORM,
} from './hqLocationAnalyticsQuery.js';
import {
  assertInternshipTerritoryPathsAllowed,
  resolveTerritoryReportScope,
} from './internshipTerritoryReportAccess.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from './majorDisplay.js';
import { territoryDisplayTitle } from './monitoringTerritoryPresentation.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  orgPathTier,
  profileOrPathMatchesSchool,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import { isInternshipPermitGradeKey } from '../integrations/meduSida/schoolCapacity.js';
import {
  resolveSchoolStudentGenderByPaths,
  schoolStudentGenderFromOrganDetails,
  type SchoolStudentGenderCode,
} from './schoolOrganGender.js';
import { resolveInternshipAcademicYearKey, isInternshipRosterEligibleUproMeta, parseStudentProfileMeta } from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  return Number(v) || 0;
}

export type SchoolMajorProgressFilters = {
  academicYear: string | null;
  periodType: 'summer' | 'during_year' | null;
  locationScope: 'inside_school' | 'outside_school' | null;
  grade: '11' | '12' | null;
  majorId: string | null;
  studentGender: 'male' | 'female' | 'both' | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
};

export type SchoolMajorStudentsSource = 'roster' | 'internship';

export type SchoolMajorProgressRow = {
  provincePath: string;
  provinceName: string;
  regionPath: string;
  regionName: string;
  schoolPath: string;
  schoolName: string;
  schoolLocalId: string | null;
  schoolGender: SchoolStudentGenderCode | null;
  schoolGenderLabel: string;
  majorId: string;
  majorTitle: string;
  /** پایه از دادهٔ پیشرفت/فهرست؛ خالی یعنی نامشخص یا فیلتر «همه» بدون تفکیک */
  grade: '11' | '12' | '';
  gradeLabel: string;
  /** از فیلتر گزارش؛ خالی یعنی همه */
  periodType: 'summer' | 'during_year' | '';
  periodTypeLabel: string;
  locationScope: 'inside_school' | 'outside_school' | '';
  locationScopeLabel: string;
  students: number;
  studentsSource: SchoolMajorStudentsSource;
  placed: number;
  permitted: number;
  classified: number;
  gradesRecorded: number;
};

export type SchoolMajorProgressReport = {
  generatedAt: string;
  grain: 'school_major_grade';
  academicYear: string;
  rosterStatus: 'ok' | 'partial' | 'unavailable';
  notes: string[];
  rows: SchoolMajorProgressRow[];
};

type ProgressMetric = {
  schoolPath: string;
  majorId: string;
  grade: '11' | '12' | '';
  internshipStudents: number;
  placed: number;
  permitted: number;
  classified: number;
  gradesRecorded: number;
};

type RosterCount = {
  schoolPath: string;
  majorId: string;
  grade: '11' | '12' | '';
  students: number;
};

type MergedMetric = {
  schoolPath: string;
  majorId: string;
  grade: '11' | '12' | '';
  students: number;
  studentsSource: SchoolMajorStudentsSource;
  placed: number;
  permitted: number;
  classified: number;
  gradesRecorded: number;
};

const SQL_PR_IS_ISSUED = `(
  pr.status IN ('ISSUED', 'NO_PERMIT_REQUIRED', 'COMPLETED')
  OR pr.tracking_code IS NOT NULL
  OR pr.issued_at IS NOT NULL
  OR pr.current_node IN ('end_issued', 'end_no_permit_required')
)`;

/** شناسهٔ کلاس، پرونده:آیتم مجوز زمان‌بندی است؛ instance مجوز جریان جداست. */
const SQL_OC_MATCHES_PERMIT = `(
  BTRIM(pr.instance_id) = BTRIM(oc.course_permission_id)
  OR (
    position(':' IN BTRIM(oc.course_permission_id)) > 0
    AND BTRIM(COALESCE(pr.case_id::text, '')) <> ''
    AND BTRIM(COALESCE(pr.item_id::text, '')) <> ''
    AND BTRIM(COALESCE(pr.case_id::text, '')) = split_part(BTRIM(oc.course_permission_id), ':', 1)
    AND BTRIM(COALESCE(pr.item_id::text, '')) = split_part(BTRIM(oc.course_permission_id), ':', 2)
  )
)`;

/** هم‌تراز KPI عملکردی و تخصصی: فقط قبول/مردود — نه نمرهٔ جزئی ناقص. */
const SQL_GRADE_RECORDED = `csg.pass_status IN ('pass', 'fail')`;

const ROW_CAP = 20000;

export function academicYearMatchValues(raw: string): { full: string; stem: string } {
  const rawYear = str(raw);
  const stem = rawYear.match(/^(\d{4})/)?.[1] || rawYear;
  const full = rawYear.includes('-') ? rawYear : stem ? `${stem}-${Number(stem) + 1}` : rawYear;
  return { full, stem: stem || full };
}

export function schoolGenderLabelFa(gender: SchoolStudentGenderCode | null): string {
  if (gender === 'male') return 'پسرانه';
  if (gender === 'female') return 'دخترانه';
  if (gender === 'both') return 'مختلط';
  return '';
}

export function gradeLabelFa(grade: string | null | undefined): string {
  const g = str(grade);
  if (g === '11') return 'یازدهم';
  if (g === '12') return 'دوازدهم';
  if (g === '10') return 'دهم';
  return g ? `پایه ${g}` : 'همه';
}

export function periodTypeLabelFa(periodType: string | null | undefined): string {
  if (periodType === 'summer') return 'تابستان';
  if (periodType === 'during_year') return 'ضمن سال';
  return 'همه';
}

export function locationScopeLabelFa(locationScope: string | null | undefined): string {
  if (locationScope === 'inside_school') return 'داخل';
  if (locationScope === 'outside_school') return 'خارج';
  return 'همه';
}

function normalizeGradeBucket(raw: unknown): '11' | '12' | '' {
  const g = str(raw);
  if (g === '11' || g === '12') return g;
  return '';
}

export function buildSchoolMajorProgressQuery(input: {
  academicYear: string;
  /** سال خالی در ثبت محل، فقط وقتی کاربر سال را خودش فیلتر نکرده باشد */
  includeUntaggedAcademicYear?: boolean;
  territoryOrgPrefix: string;
  grade: '11' | '12' | null;
  periodType: 'summer' | 'during_year' | null;
  locationScope: 'inside_school' | 'outside_school' | null;
  majorId: string | null;
  studentGender: 'male' | 'female' | 'both' | null;
}): { sql: string; params: unknown[] } {
  const years = academicYearMatchValues(input.academicYear);
  const params: unknown[] = [years.full, years.stem, input.territoryOrgPrefix];
  const locTerr = buildTerritoryOrgPrefixSql('lr.school_org_path', input.territoryOrgPrefix, 3);
  const classTerr = buildTerritoryOrgPrefixSql('oc.school_org_path', input.territoryOrgPrefix, 3);
  const locationYearSql = input.includeUntaggedAcademicYear
    ? `AND (
        BTRIM(COALESCE(lr.form_data->>'academicYear', '')) IN ($1, $2)
        OR BTRIM(COALESCE(lr.form_data->>'academicYear', '')) = ''
      )`
    : `AND BTRIM(COALESCE(lr.form_data->>'academicYear', '')) IN ($1, $2)`;
  let p = 4;
  const locExtra: string[] = [];
  const classExtra: string[] = [];

  if (input.grade) {
    locExtra.push(`(${SQL_LR_GRADE_BUCKET}) = $${p}`);
    classExtra.push(`(${SQL_OC_GRADE_BUCKET}) = $${p}`);
    params.push(input.grade);
    p += 1;
  }
  if (input.periodType) {
    locExtra.push(`(${SQL_LR_PERIOD_TYPE_BUCKET_FORM}) = $${p}`);
    params.push(input.periodType === 'summer' ? 'SUMMER' : 'DURING_YEAR');
    p += 1;
    classExtra.push(`BTRIM(COALESCE(oc.period_type, '')) = $${p}`);
    params.push(input.periodType);
    p += 1;
  }
  if (input.locationScope) {
    locExtra.push(`(${SQL_LR_LOCATION_SCOPE_BUCKET_FORM}) = $${p}`);
    params.push(input.locationScope === 'inside_school' ? 'INSIDE' : 'OUTSIDE');
    p += 1;
    classExtra.push(`BTRIM(COALESCE(oc.location_scope, '')) = $${p}`);
    params.push(input.locationScope);
    p += 1;
  }
  if (input.majorId) {
    locExtra.push(`BTRIM(COALESCE(lr.form_data->>'major', '')) = $${p}`);
    classExtra.push(`BTRIM(COALESCE(oc.major, '')) = $${p}`);
    params.push(input.majorId);
    p += 1;
  }
  if (input.studentGender === 'male' || input.studentGender === 'female' || input.studentGender === 'both') {
    const genderBucket =
      input.studentGender === 'male' ? 'MALE' : input.studentGender === 'female' ? 'FEMALE' : 'BOTH';
    locExtra.push(`(${SQL_LR_GENDER_BUCKET}) = $${p}`);
    params.push(genderBucket);
    p += 1;
    classExtra.push(`(
      BTRIM(COALESCE(oc.school_gender, '')) = $${p}
      OR (
        BTRIM(COALESCE(oc.school_gender, '')) IN ('', 'both')
        AND EXISTS (
          SELECT 1
          FROM internship.permit_requests prx
          WHERE BTRIM(COALESCE(prx.instance_id, '')) <> ''
            AND (
              BTRIM(prx.instance_id) = BTRIM(COALESCE(oc.course_permission_id, ''))
              OR (
                position(':' IN BTRIM(oc.course_permission_id)) > 0
                AND BTRIM(COALESCE(prx.case_id::text, '')) <> ''
                AND BTRIM(COALESCE(prx.item_id::text, '')) <> ''
                AND BTRIM(COALESCE(prx.case_id::text, '')) = split_part(BTRIM(oc.course_permission_id), ':', 1)
                AND BTRIM(COALESCE(prx.item_id::text, '')) = split_part(BTRIM(oc.course_permission_id), ':', 2)
              )
            )
            AND (
              CASE
                WHEN BTRIM(COALESCE(prx.form_data->>'studentGender', prx.form_data->>'gender', '')) IN ('male', 'MALE', '1', 'boy', 'BOY') THEN 'MALE'
                WHEN BTRIM(COALESCE(prx.form_data->>'studentGender', prx.form_data->>'gender', '')) IN ('female', 'FEMALE', '2', 'girl', 'GIRL') THEN 'FEMALE'
                WHEN BTRIM(COALESCE(prx.form_data->>'studentGender', prx.form_data->>'gender', '')) IN ('both', 'BOTH', 'mixed', 'MIXED') THEN 'BOTH'
                ELSE 'UNKNOWN'
              END
            ) = $${p + 1}
        )
      )
    )`);
    params.push(input.studentGender, genderBucket);
    p += 2;
  }

  const locAnd = locExtra.length ? ` AND ${locExtra.join(' AND ')}` : '';
  const classAnd = classExtra.length ? ` AND ${classExtra.join(' AND ')}` : '';

  const sql = `
    WITH location_people AS (
      SELECT
        BTRIM(lr.school_org_path) AS school_path,
        BTRIM(lr.form_data->>'major') AS major_id,
        CASE WHEN (${SQL_LR_GRADE_BUCKET}) IN ('11', '12') THEN (${SQL_LR_GRADE_BUCKET}) ELSE '' END AS grade_key,
        BTRIM(lr.student_user_id) AS student_user_id,
        BOOL_OR(${SQL_LR_IS_APPROVED}) AS is_placed
      FROM internship.location_registrations lr
      WHERE LOWER(BTRIM(COALESCE(lr.status, ''))) NOT IN ('draft', 'cancelled')
        AND BTRIM(COALESCE(lr.student_user_id, '')) <> ''
        AND BTRIM(COALESCE(lr.school_org_path, '')) <> ''
        AND BTRIM(COALESCE(lr.form_data->>'major', '')) <> ''
        ${locationYearSql}
        AND ${locTerr.sql}
        ${locAnd}
      GROUP BY 1, 2, 3, 4
    ),
    class_people AS (
      SELECT
        BTRIM(oc.school_org_path) AS school_path,
        BTRIM(oc.major) AS major_id,
        CASE WHEN (${SQL_OC_GRADE_BUCKET}) IN ('11', '12') THEN (${SQL_OC_GRADE_BUCKET}) ELSE '' END AS grade_key,
        BTRIM(s.student_user_id) AS student_user_id,
        BOOL_OR(oc.classification_complete) AS is_classified,
        BOOL_OR(pr.instance_id IS NOT NULL) AS is_permitted
      FROM internship.operational_class_students s
      INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
      LEFT JOIN internship.permit_requests pr
        ON BTRIM(COALESCE(oc.course_permission_id, '')) <> ''
       AND ${SQL_OC_MATCHES_PERMIT}
       AND ${SQL_PR_IS_ISSUED}
      WHERE s.status = 'active'
        AND oc.status NOT IN ('archived', 'deleted')
        AND BTRIM(COALESCE(s.student_user_id, '')) <> ''
        AND BTRIM(COALESCE(oc.school_org_path, '')) <> ''
        AND BTRIM(COALESCE(oc.major, '')) <> ''
        AND BTRIM(COALESCE(oc.academic_year, '')) IN ($1, $2)
        AND ${classTerr.sql}
        ${classAnd}
      GROUP BY 1, 2, 3, 4
    ),
    grade_people AS (
      SELECT
        BTRIM(oc.school_org_path) AS school_path,
        BTRIM(oc.major) AS major_id,
        CASE WHEN (${SQL_OC_GRADE_BUCKET}) IN ('11', '12') THEN (${SQL_OC_GRADE_BUCKET}) ELSE '' END AS grade_key,
        BTRIM(s.student_user_id) AS student_user_id
      FROM internship.class_student_grades csg
      INNER JOIN internship.operational_classes oc ON oc.id = csg.operational_class_id
      INNER JOIN internship.operational_class_students s
        ON s.operational_class_id = oc.id
       AND s.student_user_id = csg.student_user_id
       AND s.status = 'active'
      WHERE oc.status NOT IN ('archived', 'deleted')
        AND ${SQL_GRADE_RECORDED}
        AND BTRIM(COALESCE(oc.school_org_path, '')) <> ''
        AND BTRIM(COALESCE(oc.major, '')) <> ''
        AND BTRIM(COALESCE(oc.academic_year, '')) IN ($1, $2)
        AND ${classTerr.sql}
        ${classAnd}
      GROUP BY 1, 2, 3, 4
    ),
    people AS (
      SELECT
        school_path,
        major_id,
        grade_key,
        student_user_id,
        BOOL_OR(is_placed) AS is_placed,
        BOOL_OR(is_permitted) AS is_permitted,
        BOOL_OR(is_classified) AS is_classified,
        BOOL_OR(is_graded) AS is_graded
      FROM (
        SELECT school_path, major_id, grade_key, student_user_id,
               is_placed, FALSE AS is_permitted, FALSE AS is_classified, FALSE AS is_graded
        FROM location_people
        UNION ALL
        SELECT school_path, major_id, grade_key, student_user_id,
               FALSE, is_permitted, is_classified, FALSE
        FROM class_people
        UNION ALL
        SELECT school_path, major_id, grade_key, student_user_id,
               FALSE, FALSE, FALSE, TRUE
        FROM grade_people
      ) u
      GROUP BY school_path, major_id, grade_key, student_user_id
    )
    SELECT
      school_path,
      major_id,
      grade_key,
      COUNT(*)::int AS internship_students,
      COUNT(*) FILTER (WHERE is_placed)::int AS placed,
      COUNT(*) FILTER (WHERE is_permitted)::int AS permitted,
      COUNT(*) FILTER (WHERE is_classified)::int AS classified,
      COUNT(*) FILTER (WHERE is_graded)::int AS grades_recorded
    FROM people
    WHERE school_path <> '' AND major_id <> ''
    GROUP BY school_path, major_id, grade_key
  `;

  return { sql, params };
}

function rosterYearKeys(academicYear: string): string[] {
  const years = academicYearMatchValues(academicYear);
  return [...new Set([years.stem, years.full].filter(Boolean))];
}

/** کلید: majorId|grade — grade خالی یعنی نامشخص */
export function countEligibleStudentsByMajor(
  profiles: Array<Pick<BaseEntityProfileRow, 'prRandId' | 'orPath' | 'meta'>>,
  schoolOrgPath: string,
  academicYear: string,
  grade: '11' | '12' | null,
  majorId: string | null,
): Map<string, Set<string>> {
  const wantedMajor = str(majorId);
  const years = rosterYearKeys(academicYear);
  const byMajorGrade = new Map<string, Set<string>>();
  profiles.forEach((profile, index) => {
    if (!profileOrPathMatchesSchool(profile.orPath, schoolOrgPath)) return;
    const meta =
      profile.meta && typeof profile.meta === 'object' && !Array.isArray(profile.meta)
        ? profile.meta
        : null;
    let matchedYear = '';
    for (const year of years) {
      if (isInternshipRosterEligibleUproMeta(meta, year, isInternshipPermitGradeKey)) {
        matchedYear = year;
        break;
      }
    }
    if (!matchedYear) return;
    const parsed = parseStudentProfileMeta(meta, matchedYear);
    const gradeKey = normalizeGradeBucket(parsed.grade);
    if (grade && gradeKey !== grade) return;
    if (!gradeKey && grade) return;
    const major = str(parsed.majorCode);
    if (!major) return;
    if (wantedMajor && major !== wantedMajor) return;
    if (!gradeKey) return;
    const personId = str(profile.prRandId) || `row:${index}`;
    const key = `${major}|${gradeKey}`;
    const bucket = byMajorGrade.get(key) || new Set<string>();
    bucket.add(personId);
    byMajorGrade.set(key, bucket);
  });
  return byMajorGrade;
}

function metricKey(schoolPath: string, majorId: string, grade: string): string {
  return `${normalizeOrgPath(schoolPath)}|${str(majorId)}|${str(grade)}`;
}

export function mergeSchoolMajorMetrics(
  roster: RosterCount[],
  progress: ProgressMetric[],
  rosterSchools: Set<string>,
  failedSchools: Set<string>,
): MergedMetric[] {
  const rosterByKey = new Map<string, number>();
  for (const row of roster) {
    const school = normalizeOrgPath(row.schoolPath);
    const major = str(row.majorId);
    const grade = normalizeGradeBucket(row.grade);
    if (!school || !major || row.students <= 0) continue;
    rosterByKey.set(metricKey(school, major, grade), row.students);
  }
  const progressByKey = new Map<string, ProgressMetric>();
  for (const row of progress) {
    const school = normalizeOrgPath(row.schoolPath);
    const major = str(row.majorId);
    const grade = normalizeGradeBucket(row.grade);
    if (!school || !major) continue;
    progressByKey.set(metricKey(school, major, grade), {
      ...row,
      schoolPath: school,
      majorId: major,
      grade,
    });
  }

  const keys = new Set<string>([...rosterByKey.keys(), ...progressByKey.keys()]);
  const out: MergedMetric[] = [];
  for (const key of keys) {
    const progressRow = progressByKey.get(key);
    const parts = key.split('|');
    const schoolPath = progressRow?.schoolPath || parts[0] || '';
    const majorId = progressRow?.majorId || parts[1] || '';
    const grade = progressRow?.grade || normalizeGradeBucket(parts[2]);
    const rosterKnown = rosterSchools.has(schoolPath) && !failedSchools.has(schoolPath);
    const studentsSource: SchoolMajorStudentsSource = rosterKnown ? 'roster' : 'internship';
    const students = rosterKnown
      ? rosterByKey.get(key) || 0
      : num(progressRow?.internshipStudents);
    const placed = num(progressRow?.placed);
    const permitted = num(progressRow?.permitted);
    const classified = num(progressRow?.classified);
    const gradesRecorded = num(progressRow?.gradesRecorded);
    if (students <= 0 && placed <= 0 && permitted <= 0 && classified <= 0 && gradesRecorded <= 0) {
      continue;
    }
    out.push({
      schoolPath,
      majorId,
      grade,
      students,
      studentsSource,
      placed,
      permitted,
      classified,
      gradesRecorded,
    });
  }
  return out;
}

function isOrgInside(child: string, scope: string): boolean {
  const c = normalizeOrgPath(child).toLowerCase();
  const s = normalizeOrgPath(scope).toLowerCase();
  if (!c || !s) return false;
  return c === s || c.startsWith(`${s}o`);
}

/**
 * فیلتر کلاینت فقط داخل قلمرو نشست باریک می‌شود.
 * استانِ والد برای کارشناس منطقه، گزارش را به کل استان باز نمی‌کند.
 */
export function schoolMajorDataPrefix(
  sessionPrefix: string | null,
  provincePath: string,
  regionPath: string,
  schoolCode: string,
): string | null {
  const session = sessionPrefix ? normalizeOrgPath(sessionPrefix) : '';
  const requested =
    normalizeOrgPath(schoolCode) || normalizeOrgPath(regionPath) || normalizeOrgPath(provincePath);
  if (!requested) return session || null;
  if (!session) return requested;
  if (isOrgInside(requested, session)) return requested;
  if (isOrgInside(session, requested)) return session;
  return session;
}

function hierarchyPath(item: OrganHierarchyItem): string {
  return normalizeOrgPath(item.path);
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(Math.max(concurrency, 1), items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return out;
}

type ListedSchool = {
  path: string;
  randId: string;
  localId: string;
  name: string;
};

async function listVocationalSchools(
  req: AuthenticatedRequest,
  prefix: string,
): Promise<{ schools: ListedSchool[]; unavailable: boolean; partial: boolean }> {
  const tier = orgPathTier(prefix);
  if (tier === 'school' || isSchoolOrgPath(prefix)) {
    const details = await fetchOrganDetailsByPathsMap(req, [prefix]);
    const organ = details[prefix] || details[normalizeOrgPath(prefix)];
    return {
      unavailable: false,
      partial: false,
      schools: [
        {
          path: normalizeOrgPath(prefix),
          randId: str(organ?.randId ?? organ?.rand_id),
          localId: str(organ?.localId ?? organ?.local_id),
          name: str(organ?.name),
        },
      ],
    };
  }

  if (tier === 'region') {
    const data = await fetchOrganHierarchy(req, prefix, { vocationalOnly: true });
    if (!data) return { schools: [], unavailable: true, partial: false };
    return { unavailable: false, partial: false, schools: schoolsFromHierarchy(data.items) };
  }

  if (tier === 'province') {
    const regions = await fetchOrganHierarchy(req, prefix, { vocationalOnly: false });
    if (!regions) return { schools: [], unavailable: true, partial: false };
    const regionItems = regions.items.filter((item) => {
      const path = hierarchyPath(item);
      if (orgPathTier(path) !== 'region') return false;
      return item.childrenCount == null || Number(item.childrenCount) > 0;
    });
    const listed = await mapPool(regionItems, 4, async (region) => {
      const schools = await fetchOrganHierarchy(req, hierarchyPath(region), { vocationalOnly: true });
      if (!schools) return { failed: true as const, schools: [] as ListedSchool[] };
      return { failed: false as const, schools: schoolsFromHierarchy(schools.items) };
    });
    const byPath = new Map<string, ListedSchool>();
    for (const row of listed) {
      for (const school of row.schools) byPath.set(school.path, school);
    }
    const failed = listed.some((row) => row.failed);
    const schools = [...byPath.values()];
    return {
      schools,
      unavailable: failed && schools.length === 0,
      partial: failed && schools.length > 0,
    };
  }

  return { schools: [], unavailable: true, partial: false };
}

function schoolsFromHierarchy(items: OrganHierarchyItem[]): ListedSchool[] {
  const out: ListedSchool[] = [];
  for (const item of items) {
    const path = hierarchyPath(item);
    if (!isSchoolOrgPath(path)) continue;
    out.push({
      path,
      randId: str(item.randId),
      localId: str(item.localId),
      name: str(item.name),
    });
  }
  return out;
}

async function fetchProgress(input: {
  academicYear: string;
  includeUntaggedAcademicYear?: boolean;
  territoryOrgPrefix: string;
  grade: '11' | '12' | null;
  periodType: 'summer' | 'during_year' | null;
  locationScope: 'inside_school' | 'outside_school' | null;
  majorId: string | null;
  studentGender: 'male' | 'female' | 'both' | null;
}): Promise<ProgressMetric[]> {
  const { sql, params } = buildSchoolMajorProgressQuery(input);
  const result = await query<{
    school_path: string;
    major_id: string;
    grade_key: string;
    internship_students: number;
    placed: number;
    permitted: number;
    classified: number;
    grades_recorded: number;
  }>(sql, params);
  return result.rows.map((row) => ({
    schoolPath: normalizeOrgPath(row.school_path),
    majorId: str(row.major_id),
    grade: normalizeGradeBucket(row.grade_key),
    internshipStudents: num(row.internship_students),
    placed: num(row.placed),
    permitted: num(row.permitted),
    classified: num(row.classified),
    gradesRecorded: num(row.grades_recorded),
  }));
}

export async function buildHqSchoolMajorProgressReport(
  req: AuthenticatedRequest,
  filters: SchoolMajorProgressFilters,
): Promise<SchoolMajorProgressReport> {
  const access = assertInternshipTerritoryPathsAllowed(req, {
    provincePath: filters.provincePath,
    regionPath: filters.regionPath,
    schoolCode: filters.schoolCode,
  });
  if (!access.ok) {
    const err = new Error(access.message) as Error & { status?: number };
    err.status = access.status;
    throw err;
  }
  const territoryScope = resolveTerritoryReportScope(req);
  if (territoryScope.actor === 'denied') {
    const err = new Error('دسترسی گزارش قلمرویی برای نقش یا مسیر سازمانی شما تعریف نشده است') as Error & {
      status?: number;
    };
    err.status = 403;
    throw err;
  }

  const dataPrefix = schoolMajorDataPrefix(
    territoryScope.orgPrefix,
    filters.provincePath,
    filters.regionPath,
    filters.schoolCode,
  );
  if (!dataPrefix || orgPathTier(dataPrefix) === 'hq') {
    const err = new Error(
      'برای این گزارش استان، منطقه یا مدرسه را انتخاب کنید. شمارش دانش‌آموز هر رشته از فهرست همان مدارس خوانده می‌شود.',
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const academicYear = str(filters.academicYear) || resolveInternshipAcademicYearKey();
  const queryInput = {
    academicYear,
    includeUntaggedAcademicYear: !str(filters.academicYear),
    territoryOrgPrefix: dataPrefix,
    grade: filters.grade,
    periodType: filters.periodType,
    locationScope: filters.locationScope,
    majorId: filters.majorId,
    studentGender: filters.studentGender,
  };

  const [progress, listed] = await Promise.all([
    fetchProgress(queryInput),
    listVocationalSchools(req, dataPrefix),
  ]);

  let rosterSchoolList = listed.schools;
  if (filters.studentGender && listed.schools.length) {
    const genderByPath = await resolveSchoolStudentGenderByPaths(
      req,
      listed.schools.map((school) => school.path),
    );
    rosterSchoolList = listed.schools.filter((school) => genderByPath[school.path] === filters.studentGender);
  }

  const failedSchools = new Set<string>();
  const roster: RosterCount[] = [];
  let rosterStatus: SchoolMajorProgressReport['rosterStatus'] = listed.unavailable
    ? 'unavailable'
    : listed.partial
      ? 'partial'
      : 'ok';

  if (!listed.unavailable) {
    const counts = await mapPool(rosterSchoolList, 6, async (school) => {
      if (!school.randId) {
        return { path: school.path, failed: true as const, majors: new Map<string, Set<string>>() };
      }
      try {
        const profiles = await fetchStudentProfilesAtOrgan(req, school.randId);
        return {
          path: school.path,
          failed: false as const,
          majors: countEligibleStudentsByMajor(
            profiles,
            school.path,
            academicYear,
            filters.grade,
            filters.majorId,
          ),
        };
      } catch {
        return { path: school.path, failed: true as const, majors: new Map<string, Set<string>>() };
      }
    });
    for (const row of counts) {
      if (row.failed) {
        failedSchools.add(row.path);
        continue;
      }
      for (const [majorGradeKey, people] of row.majors) {
        const sep = majorGradeKey.lastIndexOf('|');
        const majorId = sep >= 0 ? majorGradeKey.slice(0, sep) : majorGradeKey;
        const grade = normalizeGradeBucket(sep >= 0 ? majorGradeKey.slice(sep + 1) : '');
        if (!majorId || !grade) continue;
        roster.push({ schoolPath: row.path, majorId, grade, students: people.size });
      }
    }
    if (failedSchools.size) rosterStatus = 'partial';
  }

  const rosterSchools = new Set(rosterSchoolList.map((school) => school.path));
  let merged = mergeSchoolMajorMetrics(roster, progress, rosterSchools, failedSchools);
  const truncated = merged.length > ROW_CAP;
  if (truncated) merged = merged.slice(0, ROW_CAP);

  const schoolPaths = [...new Set(merged.map((row) => row.schoolPath))];
  const ancestorPaths = new Set<string>();
  for (const path of schoolPaths) {
    const province = provincePathFromOrgPath(path);
    const region = regionPathFromOrgPath(path);
    if (province) ancestorPaths.add(province);
    if (region) ancestorPaths.add(region);
  }
  const lookupPaths = [...new Set([...schoolPaths, ...ancestorPaths])];
  const [nameByPath, localIdByPath, detailByPath, majorTitles] = await Promise.all([
    fetchOrganNamesByPathsMap(req, lookupPaths).catch(() => ({} as Record<string, string>)),
    fetchOrganLocalIdsByPathsMap(req, schoolPaths).catch(() => ({} as Record<string, string>)),
    fetchOrganDetailsByPathsMap(req, schoolPaths).catch(() => ({} as Record<string, Record<string, unknown>>)),
    resolveMajorDisplaysByIds(merged.map((row) => row.majorId)).catch(() => ({} as Record<string, string>)),
  ]);

  const hierarchyName = new Map(listed.schools.map((school) => [school.path, school.name]));
  const hierarchyLocalId = new Map(listed.schools.map((school) => [school.path, school.localId]));

  const periodType = filters.periodType || '';
  const locationScope = filters.locationScope || '';
  const periodTypeLabel = periodTypeLabelFa(periodType || null);
  const locationScopeLabel = locationScopeLabelFa(locationScope || null);

  const rows: SchoolMajorProgressRow[] = merged.map((row) => {
    const provincePath = provincePathFromOrgPath(row.schoolPath) || '';
    const regionPath = regionPathFromOrgPath(row.schoolPath) || '';
    const gender = schoolStudentGenderFromOrganDetails(detailByPath[row.schoolPath]);
    const schoolName =
      str(nameByPath[row.schoolPath]) || hierarchyName.get(row.schoolPath) || row.schoolPath;
    const grade = row.grade || (filters.grade as '11' | '12' | '') || '';
    return {
      provincePath,
      provinceName: provincePath
        ? territoryDisplayTitle(nameByPath[provincePath], '') || provincePath
        : '',
      regionPath,
      regionName:
        regionPath && regionPath !== provincePath
          ? territoryDisplayTitle(nameByPath[regionPath], '') || regionPath
          : '',
      schoolPath: row.schoolPath,
      schoolName,
      schoolLocalId: str(localIdByPath[row.schoolPath] || hierarchyLocalId.get(row.schoolPath)) || null,
      schoolGender: gender,
      schoolGenderLabel: schoolGenderLabelFa(gender),
      majorId: row.majorId,
      majorTitle: applyMajorDisplay(row.majorId, majorTitles),
      grade,
      gradeLabel: grade ? gradeLabelFa(grade) : 'نامشخص',
      periodType,
      periodTypeLabel,
      locationScope,
      locationScopeLabel,
      students: row.students,
      studentsSource: row.studentsSource,
      placed: row.placed,
      permitted: row.permitted,
      classified: row.classified,
      gradesRecorded: row.gradesRecorded,
    };
  });

  rows.sort((a, b) => {
    return (
      a.provinceName.localeCompare(b.provinceName, 'fa') ||
      a.regionName.localeCompare(b.regionName, 'fa') ||
      a.schoolName.localeCompare(b.schoolName, 'fa') ||
      a.majorTitle.localeCompare(b.majorTitle, 'fa') ||
      a.grade.localeCompare(b.grade) ||
      a.schoolPath.localeCompare(b.schoolPath) ||
      a.majorId.localeCompare(b.majorId)
    );
  });

  const notes = [
    'هر ردیف یک رشته و پایه داخل یک مدرسه است. دانش‌آموز، تعیین محل، مجوز، کلاس‌بندی و نمره فقط برای همان جفت رشته×پایه حساب شده‌اند.',
    'ستون‌های نوع دوره و محل دوره مقدار فیلتر گزارش را نشان می‌دهند (بدون فیلتر: همه).',
    'تعداد دانش‌آموز از فهرست فعال پایه ۱۱ و ۱۲ همان هنرستان در سال تحصیلی گزارش است.',
    'تعیین محل: هنرجویانی که ثبت محل همان رشته و پایه برایشان تأیید شده است.',
    'مجوز: هنرجویان کلاس فعال همان رشته و پایه که مجوزشان صادر شده یا نیاز به مجوز نداشته است.',
    'کلاس‌بندی: هنرجوی فعال کلاسی که کلاس‌بندی‌اش تکمیل شده است. ملاک همان تکمیل کلاس در گزارش عملکردی است و اینجا به ازای هنرجو شمرده می‌شود، نه به ازای مجوز.',
    'نمره: هنرجویانی که برای همان رشته و پایه نمره ثبت شده است.',
    'جنسیت مدرسه از نوع مدرسه در اطلاعات سازمانی است.',
  ];
  if (filters.studentGender) {
    notes.push(
      'فیلتر جنسیت روی تعیین محل از جنسیت ثبت‌شدهٔ هنرجو اعمال می‌شود. مجوز، کلاس‌بندی و نمره برای مدرسهٔ همان جنسیت است و در مدرسهٔ مختلط فقط مجوزی که جنسیت هنرجویش با فیلتر یکی است. تعداد دانش‌آموز فهرست فقط مدرسه‌های همان جنسیت را می‌شمارد.',
    );
  }
  if (filters.periodType || filters.locationScope) {
    notes.push('فیلتر نوع دوره یا محل اجرا فقط ستون‌های پیشرفت را محدود می‌کند و تعداد دانش‌آموز فهرست را کم نمی‌کند.');
  }
  if (rosterStatus === 'unavailable') {
    notes.push(
      'فهرست هنرستان‌ها یا دانش‌آموزان در دسترس نبود. تعداد دانش‌آموز از هنرجویان ثبت‌شده در کارورزی پر شده و ممکن است از فهرست واقعی رشته کمتر باشد.',
    );
  } else if (rosterStatus === 'partial') {
    if (failedSchools.size) {
      notes.push(
        `فهرست دانش‌آموز ${failedSchools.size.toLocaleString('fa-IR')} مدرسه خوانده نشد. برای همان مدرسه‌ها تعداد دانش‌آموز از هنرجویان ثبت‌شده در کارورزی گذاشته شده است.`,
      );
    }
    if (listed.partial) {
      notes.push('فهرست هنرستان‌های بخشی از مناطق خوانده نشد. ردیف‌های همان بخش از هنرجویان ثبت‌شده در کارورزی شمرده شده‌اند.');
    }
  }
  const listedPaths = new Set(listed.schools.map((school) => school.path));
  if (
    rosterStatus === 'ok' &&
    rows.some((row) => row.studentsSource === 'internship' && !listedPaths.has(row.schoolPath))
  ) {
    notes.push('برخی مدرسه‌ها در فهرست هنرستان‌های قلمرو نبودند. تعداد دانش‌آموز آن‌ها از هنرجویان ثبت‌شده در کارورزی است.');
  }
  if (rows.some((row) => row.studentsSource === 'roster' && row.placed > row.students)) {
    notes.push('در برخی ردیف‌ها تعیین محل از تعداد دانش‌آموز فهرست مدرسه بیشتر است. این اختلاف معمولاً از هنرجوی مهمان می‌آید.');
  }
  if (truncated) {
    notes.push(`خروجی به ${ROW_CAP.toLocaleString('fa-IR')} ردیف محدود شد. قلمرو را کوچک‌تر کنید.`);
  }

  return {
    generatedAt: new Date().toISOString(),
    grain: 'school_major_grade',
    academicYear,
    rosterStatus,
    notes,
    rows,
  };
}
