/**
 * گزارش تحلیلی ستاد — کلاس‌بندی (operational_classes).
 */
import { query } from '../db/index.js';
import { CLASSIFICATION_FLOW_KEY } from './classificationFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';
import {
  buildCreatedAtWindowSql,
  buildTerritoryOrgPrefixSql,
  parseAnalyticsBucketTrunc,
  SQL_OC_ACADEMIC_YEAR_KEY,
  SQL_OC_GRADE_BUCKET,
  SQL_OC_LOCATION_SCOPE_BUCKET,
  SQL_OC_MAJOR_KEY,
  SQL_OC_PERIOD_TYPE_BUCKET,
  SQL_OC_PROVINCE_PATH,
  SQL_OC_REGION_PATH,
  SQL_OC_SCHOOL_KEY,
} from './hqProcessAnalyticsQuery.js';
import {
  aggregateDistributions,
  buildProvinceMapFromTerritoryRows,
  buildTimeSeriesFromSql,
  TERRITORY_AGG_SELECT,
  territoryRowFromSql,
  toNamedCounts,
  type HqProcessTerritoryRow,
  type HqProcessTimeBucketRow,
} from './hqProcessAnalyticsRichShared.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type HqClassificationAnalyticsFilters = {
  territoryOrgPrefix?: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  academicYear: string;
  locationScope: string;
  /** فیلتر نوع دوره — summer | during_year */
  periodType?: string | null;
  /** فیلتر رشته سیدا (کد major در operational_classes) */
  majorId?: string | null;
  /**
   * نوع مدرسه (پسرانه/دخترانه/مختلط) — فقط برای API/window؛
   * فیلتر واقعی با schoolOrgPaths از base-entity اعمال می‌شود.
   */
  studentGender?: string | null;
  /** مسیرهای مدرسهٔ هم‌خوان با نوع مدرسه (از base-entity) */
  schoolOrgPaths?: string[] | null;
  from?: string | null;
  to?: string | null;
  bucket?: string | null;
};

/** full = صفحهٔ تخصصی کلاس‌بندی؛ overview = فقط KPI/قلمرو برای گزارش جامع/عملکردی */
export type HqProcessAnalyticsDepth = 'full' | 'overview';

export type HqClassificationAnalyticsBuildOptions = {
  depth?: HqProcessAnalyticsDepth;
  /** پیش‌فرض در overview: فقط استان؛ برای کاوش رشته region+school هم لازم است */
  territoryLevels?: Array<'province' | 'region' | 'school'>;
};

export type HqClassificationTerritoryBreakdownLevel = 'region' | 'school';

export type HqClassificationTerritoryBreakdownParams = HqClassificationAnalyticsFilters & {
  level: HqClassificationTerritoryBreakdownLevel;
  parentOrgPath: string;
};

const CLASSIFICATION_COHORT_COLUMN = `
  oc.id,
  oc.class_name,
  oc.school,
  oc.province,
  oc.region,
  oc.major,
  oc.grade,
  oc.academic_year,
  oc.location_scope,
  oc.period_type,
  oc.status,
  oc.classification_complete,
  oc.flow_business_state,
  oc.class_staff_status,
  oc.supervisor_id,
  oc.workshop_expert_id,
  oc.created_at,
  oc.updated_at,
  ${SQL_OC_PROVINCE_PATH} AS province_path,
  ${SQL_OC_REGION_PATH} AS region_path,
  ${SQL_OC_SCHOOL_KEY} AS school_key,
  ${SQL_OC_GRADE_BUCKET} AS grade_bucket,
  ${SQL_OC_PERIOD_TYPE_BUCKET} AS period_bucket,
  ${SQL_OC_LOCATION_SCOPE_BUCKET} AS location_bucket,
  ${SQL_OC_ACADEMIC_YEAR_KEY} AS academic_year_key,
  ${SQL_OC_MAJOR_KEY} AS major_key,
  (
    CASE
      WHEN oc.classification_complete THEN 'classification_complete'
      WHEN COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''))
        IN ('draft', 'end_draft_saved') THEN 'draft'
      WHEN COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''))
        IN ('ready_for_staff', 'end_class_ready_for_staff') THEN 'ready_for_staff'
      ELSE COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''), 'unknown')
    END
  ) AS status_bucket,
  (oc.classification_complete) AS is_primary,
  (
    NOT oc.classification_complete
    AND COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''))
      NOT IN ('draft', 'end_draft_saved')
  ) AS is_secondary,
  (
    NOT oc.classification_complete
    AND COALESCE(NULLIF(BTRIM(oc.flow_business_state), ''), NULLIF(BTRIM(oc.status), ''))
      IN ('draft', 'end_draft_saved')
  ) AS is_tertiary,
  (
    oc.classification_complete
    AND COALESCE(NULLIF(BTRIM(oc.class_staff_status), ''), 'pending')
      NOT IN ('supervisor_assigned', 'complete')
  ) AS is_quaternary
`;

function buildWhere(filters: HqClassificationAnalyticsFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [`oc.status NOT IN ('archived', 'deleted')`];

  const territory = buildTerritoryOrgPrefixSql('oc.school_org_path', filters.territoryOrgPrefix, p);
  if (territory.sql) {
    clauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }

  if (filters.provincePath) {
    clauses.push(`(oc.province ILIKE $${p} || '%' OR oc.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(oc.region ILIKE $${p} || '%' OR oc.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(oc.school ILIKE '%' || $${p} || '%' OR oc.school_org_path ILIKE '%' || $${p} || '%' OR oc.school_local_id ILIKE '%' || $${p} || '%')`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`NULLIF(BTRIM(oc.academic_year), '') = $${p}`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school') {
    clauses.push(`oc.location_scope = $${p}`);
    params.push(filters.locationScope);
    p += 1;
  }
  if (filters.periodType === 'summer' || filters.periodType === 'during_year') {
    clauses.push(`BTRIM(COALESCE(oc.period_type, '')) = $${p}`);
    params.push(filters.periodType);
    p += 1;
  }
  if (filters.majorId) {
    clauses.push(`${SQL_OC_MAJOR_KEY} = $${p}`);
    params.push(filters.majorId);
    p += 1;
  }
  if (filters.schoolOrgPaths != null) {
    const paths = [...new Set(filters.schoolOrgPaths.map((x) => str(x)).filter(Boolean))];
    if (!paths.length) {
      clauses.push('FALSE');
    } else {
      clauses.push(`${SQL_OC_SCHOOL_KEY} = ANY($${p}::text[])`);
      params.push(paths);
      p += 1;
    }
  }

  /** بازهٔ تخصصی کلاس‌بندی روی تاریخ ایجاد کلاس — نه updated_at */
  const window = buildCreatedAtWindowSql('oc', filters.from ?? null, filters.to ?? null, p);
  if (window.sql) {
    clauses.push(window.sql.replace(/^\s*AND\s*/, ''));
    params.push(...window.params);
    p = window.nextParam;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

function isSupervisorReady(classStaffStatus: string): boolean {
  const st = str(classStaffStatus);
  return st === 'supervisor_assigned' || st === 'complete';
}

function cohortBaseSql(where: string): string {
  return `
    SELECT ${CLASSIFICATION_COHORT_COLUMN}
    FROM internship.operational_classes oc
    ${where}
  `;
}

/** شمارش کلاس به تفکیک مسیر مدرسه — برای استنتاج نوع مدرسه */
export async function fetchHqClassificationSchoolPathCounts(
  filters: Omit<HqClassificationAnalyticsFilters, 'studentGender' | 'schoolOrgPaths'>,
): Promise<Array<{ schoolPath: string; n: number }>> {
  const { where, params } = buildWhere({ ...filters, studentGender: null, schoolOrgPaths: null });
  const result = await query<{ school_path: string; n: number }>(
    `
    WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
    SELECT school_key AS school_path, COUNT(*)::int AS n
    FROM cohort
    WHERE school_key IS NOT NULL AND school_key <> 'نامشخص'
    GROUP BY school_key
    ORDER BY n DESC
    `,
    params,
  );
  return result.rows.map((r) => ({ schoolPath: str(r.school_path), n: Number(r.n) || 0 }));
}

/** شمارش هنرآموزان متمایز (supervisor) به تفکیک رشته — برای گزارش جامع. */
export async function fetchHqClassificationArtTeachersByMajor(
  filters: HqClassificationAnalyticsFilters,
): Promise<Array<{ major_key: string; n: number }>> {
  const { where, params } = buildWhere(filters);
  const r = await query<{ major_key: string; n: number }>(
    `
    WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
    SELECT
      major_key,
      COUNT(DISTINCT NULLIF(BTRIM(supervisor_id), ''))::int AS n
    FROM cohort
    WHERE major_key <> 'UNKNOWN'
      AND NULLIF(BTRIM(supervisor_id), '') IS NOT NULL
    GROUP BY major_key
    ORDER BY n DESC
    LIMIT 80
    `,
    params,
  );
  return r.rows
    .map((row) => ({ major_key: str(row.major_key), n: Number(row.n) || 0 }))
    .filter((row) => row.major_key && row.n > 0);
}

export type HqArtTeacherTerritoryRow = { path: string; n: number };

/**
 * شمارش هنرآموزان متمایز به تفکیک استان / منطقه / مدرسه در یک اسکن cohort (GROUPING SETS).
 * بدون سقف ردیف — فراخواننده باید cohort را با فیلتر رشته / قلمرو محدود کند.
 */
export async function fetchHqClassificationArtTeachersTerritoryBreakdown(
  filters: HqClassificationAnalyticsFilters,
): Promise<{
  province: HqArtTeacherTerritoryRow[];
  region: HqArtTeacherTerritoryRow[];
  school: HqArtTeacherTerritoryRow[];
}> {
  const { where, params } = buildWhere(filters);
  const r = await query<{ level: string; path: string | null; n: number }>(
    `
    WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
    SELECT
      CASE
        WHEN GROUPING(province_path) = 0 THEN 'province'
        WHEN GROUPING(region_path) = 0 THEN 'region'
        ELSE 'school'
      END AS level,
      COALESCE(province_path, region_path, school_key) AS path,
      COUNT(DISTINCT NULLIF(BTRIM(supervisor_id), ''))::int AS n
    FROM cohort
    WHERE NULLIF(BTRIM(supervisor_id), '') IS NOT NULL
    GROUP BY GROUPING SETS ((province_path), (region_path), (school_key))
    `,
    params,
  );
  const out = {
    province: [] as HqArtTeacherTerritoryRow[],
    region: [] as HqArtTeacherTerritoryRow[],
    school: [] as HqArtTeacherTerritoryRow[],
  };
  for (const row of r.rows) {
    const path = str(row.path);
    const n = Number(row.n) || 0;
    if (!path || path === 'نامشخص' || n <= 0) continue;
    const level = row.level === 'province' || row.level === 'region' ? row.level : 'school';
    out[level].push({ path, n });
  }
  return out;
}

async function queryClassificationOverviewAggregates(
  where: string,
  params: unknown[],
  lite = false,
): Promise<{
  total: number;
  complete: number;
  inProgress: number;
  draft: number;
  missingSupervisor: number;
  classesWithMentor: number;
  classesWithoutMentor: number;
  artTeachers: number;
  masterCraftsmen: number;
  gradeEntryCompleted: number;
  gradeEntryRemaining: number;
  totalStudents: number;
  statusFunnel: Record<string, number>;
  f07Readiness: {
    ready: number;
    incomplete: number;
    supervisorAssigned: number;
    complete: number;
    byClassStaffStatus: Record<string, number>;
  };
}> {
  /**
   * lite (گزارش جامع/عملکردی): بدون join به class_grade_profiles — همان join عامل تایم‌اوت کارت کلاس‌بندی بود.
   * full صفحهٔ تخصصی: grade_entry هم حساب می‌شود.
   */
  const overviewSql = lite
    ? `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_primary)::int AS complete,
        COUNT(*) FILTER (WHERE is_secondary)::int AS in_progress,
        COUNT(*) FILTER (WHERE is_tertiary)::int AS draft,
        COUNT(*) FILTER (WHERE is_quaternary)::int AS missing_supervisor,
        COUNT(*) FILTER (
          WHERE NULLIF(BTRIM(supervisor_id), '') IS NOT NULL
             OR NULLIF(BTRIM(workshop_expert_id), '') IS NOT NULL
        )::int AS classes_with_mentor,
        COUNT(*) FILTER (
          WHERE NULLIF(BTRIM(supervisor_id), '') IS NULL
            AND NULLIF(BTRIM(workshop_expert_id), '') IS NULL
        )::int AS classes_without_mentor,
        COUNT(DISTINCT NULLIF(BTRIM(supervisor_id), ''))::int AS art_teachers,
        COUNT(DISTINCT NULLIF(BTRIM(workshop_expert_id), ''))::int AS master_craftsmen,
        0::int AS grade_entry_completed,
        0::int AS grade_entry_remaining
      FROM cohort c
      `
    : `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)}),
      grade_progress AS (
        SELECT
          operational_class_id,
          (
            COALESCE(student_count, 0) > 0
            AND COALESCE(students_complete_count, 0) >= student_count
          ) AS is_complete
        FROM internship.class_grade_profiles
      )
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_primary)::int AS complete,
        COUNT(*) FILTER (WHERE is_secondary)::int AS in_progress,
        COUNT(*) FILTER (WHERE is_tertiary)::int AS draft,
        COUNT(*) FILTER (WHERE is_quaternary)::int AS missing_supervisor,
        COUNT(*) FILTER (
          WHERE NULLIF(BTRIM(supervisor_id), '') IS NOT NULL
             OR NULLIF(BTRIM(workshop_expert_id), '') IS NOT NULL
        )::int AS classes_with_mentor,
        COUNT(*) FILTER (
          WHERE NULLIF(BTRIM(supervisor_id), '') IS NULL
            AND NULLIF(BTRIM(workshop_expert_id), '') IS NULL
        )::int AS classes_without_mentor,
        COUNT(DISTINCT NULLIF(BTRIM(supervisor_id), ''))::int AS art_teachers,
        COUNT(DISTINCT NULLIF(BTRIM(workshop_expert_id), ''))::int AS master_craftsmen,
        COUNT(*) FILTER (WHERE COALESCE(gp.is_complete, false))::int AS grade_entry_completed,
        COUNT(*) FILTER (WHERE NOT COALESCE(gp.is_complete, false))::int AS grade_entry_remaining
      FROM cohort c
      LEFT JOIN grade_progress gp ON gp.operational_class_id = c.id
      `;

  const overviewP = query<{
    total: number;
    complete: number;
    in_progress: number;
    draft: number;
    missing_supervisor: number;
    classes_with_mentor: number;
    classes_without_mentor: number;
    art_teachers: number;
    master_craftsmen: number;
    grade_entry_completed: number;
    grade_entry_remaining: number;
  }>(overviewSql, params);
  const studentsP = query<{ total_students: number }>(
    `
      SELECT COUNT(*)::int AS total_students
      FROM internship.operational_class_students s
      INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
      ${where}
        AND s.status = 'active'
      `,
    params,
  );

  const [overviewR, studentsR, statusR, staffR] = lite
    ? await Promise.all([
        overviewP,
        studentsP,
        Promise.resolve({ rows: [] as Array<{ status_bucket: string; n: number }> }),
        Promise.resolve({ rows: [] as Array<{ class_staff_status: string; n: number }> }),
      ])
    : await Promise.all([
        overviewP,
        studentsP,
        query<{ status_bucket: string; n: number }>(
          `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT status_bucket, COUNT(*)::int AS n
      FROM cohort
      GROUP BY status_bucket
      `,
          params,
        ),
        query<{ class_staff_status: string; n: number }>(
          `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT COALESCE(NULLIF(BTRIM(class_staff_status), ''), 'pending') AS class_staff_status,
             COUNT(*)::int AS n
      FROM cohort
      GROUP BY 1
      `,
          params,
        ),
      ]);

  const ov = overviewR.rows[0];
  const statusFunnel: Record<string, number> = {};
  for (const row of statusR.rows) {
    const key = str(row.status_bucket) || 'unknown';
    statusFunnel[key] = row.n;
  }

  const byClassStaffStatus: Record<string, number> = {};
  let f07Ready = 0;
  let f07Incomplete = 0;
  let supervisorAssigned = 0;
  let staffComplete = 0;
  for (const row of staffR.rows) {
    const st = str(row.class_staff_status) || 'pending';
    byClassStaffStatus[st] = row.n;
    if (isSupervisorReady(st)) {
      f07Ready += row.n;
      if (st === 'supervisor_assigned') supervisorAssigned += row.n;
      if (st === 'complete') staffComplete += row.n;
    } else {
      f07Incomplete += row.n;
    }
  }

  return {
    total: ov?.total ?? 0,
    complete: ov?.complete ?? 0,
    inProgress: ov?.in_progress ?? 0,
    draft: ov?.draft ?? 0,
    missingSupervisor: ov?.missing_supervisor ?? 0,
    classesWithMentor: ov?.classes_with_mentor ?? 0,
    classesWithoutMentor: ov?.classes_without_mentor ?? 0,
    artTeachers: ov?.art_teachers ?? 0,
    masterCraftsmen: ov?.master_craftsmen ?? 0,
    gradeEntryCompleted: ov?.grade_entry_completed ?? 0,
    gradeEntryRemaining: ov?.grade_entry_remaining ?? 0,
    totalStudents: studentsR.rows[0]?.total_students ?? 0,
    statusFunnel,
    f07Readiness: {
      ready: f07Ready,
      incomplete: f07Incomplete,
      supervisorAssigned,
      complete: staffComplete,
      byClassStaffStatus,
    },
  };
}

async function queryClassificationTerritoryRows(
  filters: HqClassificationAnalyticsFilters,
  input: { groupField: 'province_path' | 'region_path' | 'school_key'; limit: number; parentPath?: string },
): Promise<HqProcessTerritoryRow[]> {
  const { where, params } = buildWhere(filters);
  const groupExpr =
    input.groupField === 'province_path'
      ? 'province_path'
      : input.groupField === 'region_path'
        ? 'region_path'
        : 'school_key';

  let filterSql = '';
  const bindParams = [...params];
  const parentPath = str(input.parentPath);
  if (parentPath) {
    filterSql = ` AND ${groupExpr} LIKE ($${bindParams.length + 1}::text || '%') AND ${groupExpr} <> $${bindParams.length + 1}::text`;
    bindParams.push(parentPath);
  }
  if (input.groupField !== 'province_path') {
    filterSql += ` AND ${groupExpr} IS NOT NULL AND ${groupExpr} <> 'نامشخص'`;
  }

  const result = await query<Record<string, unknown>>(
    `
    WITH cohort AS MATERIALIZED (
      ${cohortBaseSql(where)}
    )
    SELECT
      ${input.groupField === 'province_path' ? 'province_path' : input.groupField === 'region_path' ? 'region_path, MAX(province_path) AS province_path' : 'school_key, MAX(province_path) AS province_path, MAX(region_path) AS region_path'},
      ${TERRITORY_AGG_SELECT}
    FROM cohort
    WHERE 1=1${filterSql}
    GROUP BY ${groupExpr}
    ORDER BY total DESC
    LIMIT ${Math.max(1, input.limit)}
    `,
    bindParams,
  );

  return result.rows.map((r) => territoryRowFromSql(r));
}

export async function fetchHqClassificationTerritoryBreakdown(
  input: HqClassificationTerritoryBreakdownParams,
): Promise<HqProcessTerritoryRow[]> {
  const parentPath = str(input.parentOrgPath);
  if (!parentPath) return [];
  const groupField = input.level === 'region' ? 'region_path' : 'school_key';
  return queryClassificationTerritoryRows(input, { groupField, limit: input.level === 'region' ? 200 : 500, parentPath });
}

export async function fetchHqClassificationTimeSeriesBuckets(
  filters: HqClassificationAnalyticsFilters & { bucketTrunc: 'day' | 'week' | 'month'; provincePath?: string },
): Promise<HqProcessTimeBucketRow[]> {
  const { where, params } = buildWhere(filters);
  let sql = `SELECT created_at FROM (${cohortBaseSql(where)}) t`;
  if (filters.provincePath) {
    sql = `
      SELECT created_at
      FROM (${cohortBaseSql(where)}) t
      WHERE province_path = $${params.length + 1}
    `;
    params.push(filters.provincePath);
  }

  return buildTimeSeriesFromSql({
    sql,
    params,
    bucketTrunc: filters.bucketTrunc,
    from: filters.from ?? null,
    to: filters.to ?? null,
    tsAlias: 'created_at',
  });
}

export type HqClassificationDetailsKind = 'majors' | 'grades';

const CLASSIFICATION_META_NOTES_FA = [
  'شاخص‌های کلیدی از کل جمعیت فیلترشده محاسبه می‌شود.',
  'بازهٔ تاریخ و روند زمانی بر اساس تاریخ ایجاد کلاس است (نه آخرین ویرایش).',
  '«فاقد آمادگی مربی» یعنی کلاس تکمیل‌شده ولی مربی یا سرپرست کلاس هنوز ثبت نشده است.',
  'آمار مربیان و تکمیل ورود نمره فقط از داده‌های محلی سامانهٔ کارورزی محاسبه می‌شود و برای تولید گزارش به Base Entity فراخوانی نمی‌زند.',
] as const;

function classificationWindowAndFilters(filters: HqClassificationAnalyticsFilters, bucketTrunc: 'day' | 'week' | 'month') {
  const from = filters.from ?? null;
  const to = filters.to ?? null;
  const shared = {
    from,
    to,
    bucket: bucketTrunc,
    provincePath: filters.provincePath || null,
    regionPath: filters.regionPath || null,
    schoolCode: filters.schoolCode || null,
    academicYear: filters.academicYear || null,
    locationScope: filters.locationScope || null,
    periodType: filters.periodType || null,
    majorId: filters.majorId || null,
    studentGender: filters.studentGender || null,
  };
  return {
    window: shared,
    filters: {
      provincePath: shared.provincePath,
      regionPath: shared.regionPath,
      schoolCode: shared.schoolCode,
      academicYear: shared.academicYear,
      locationScope: shared.locationScope,
      periodType: shared.periodType,
      majorId: shared.majorId,
      studentGender: shared.studentGender,
    },
  };
}

function mapOverviewFromAggregates(
  aggregates: Awaited<ReturnType<typeof queryClassificationOverviewAggregates>>,
) {
  const { statusFunnel, f07Readiness, ...overviewCore } = aggregates;
  const overview = {
    total: overviewCore.total,
    complete: overviewCore.complete,
    inProgress: overviewCore.inProgress,
    missingSupervisor: overviewCore.missingSupervisor,
    classesWithMentor: overviewCore.classesWithMentor,
    classesWithoutMentor: overviewCore.classesWithoutMentor,
    artTeachers: overviewCore.artTeachers,
    masterCraftsmen: overviewCore.masterCraftsmen,
    gradeEntryCompleted: overviewCore.gradeEntryCompleted,
    gradeEntryRemaining: overviewCore.gradeEntryRemaining,
    totalStudents: overviewCore.totalStudents,
  };
  const summary = {
    totalClasses: overview.total,
    totalStudents: overview.totalStudents,
    draft: overviewCore.draft,
    completed: overview.complete,
    inProgress: overview.inProgress,
    missingSupervisor: overview.missingSupervisor,
    classesWithMentor: overview.classesWithMentor,
    classesWithoutMentor: overview.classesWithoutMentor,
    artTeachers: overview.artTeachers,
    masterCraftsmen: overview.masterCraftsmen,
    gradeEntryCompleted: overview.gradeEntryCompleted,
    gradeEntryRemaining: overview.gradeEntryRemaining,
  };
  return { overview, summary, statusFunnel, f07Readiness, statusDistribution: toNamedCounts(statusFunnel) };
}

/** فقط KPI / funnel / F07 — سبک‌ترین سکشن صفحه */
export async function fetchHqClassificationSummaryAggregate(filters: HqClassificationAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildWhere(filters);
  const aggregates = await queryClassificationOverviewAggregates(where, params, false);
  const mapped = mapOverviewFromAggregates(aggregates);
  const { window, filters: filterSnapshot } = classificationWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    overview: mapped.overview,
    summary: mapped.summary,
    statusFunnel: mapped.statusFunnel,
    statusDistribution: mapped.statusDistribution,
    f07Readiness: mapped.f07Readiness,
    meta: { notesFa: [...CLASSIFICATION_META_NOTES_FA], dateField: 'created_at' as const },
  };
}

/** توزیع‌ها بدون رشته — رشته در details با limit */
export async function fetchHqClassificationDistributionsAggregate(filters: HqClassificationAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildWhere(filters);
  const distributions = await aggregateDistributions({
    sql: cohortBaseSql(where),
    params,
    specs: [
      { dimension: 'status', keyExpr: 'status_bucket', labelExpr: 'status_bucket' },
      { dimension: 'locationScope', keyExpr: 'location_bucket', labelExpr: 'location_bucket' },
      { dimension: 'periodType', keyExpr: 'period_bucket', labelExpr: 'period_bucket' },
      { dimension: 'academicYear', keyExpr: 'academic_year_key', labelExpr: 'academic_year_key' },
      { dimension: 'grade', keyExpr: 'grade_bucket', labelExpr: 'grade_bucket' },
    ],
  });
  const locationScopeBreakdown = distributions
    .filter((d) => d.dimension === 'locationScope')
    .reduce((m: Record<string, number>, d) => {
      m[d.key] = d.count;
      return m;
    }, {});
  const { window } = classificationWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    distributions,
    locationScopeBreakdown,
  };
}

export async function fetchHqClassificationProvincesAggregate(filters: HqClassificationAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const byProvince = await queryClassificationTerritoryRows(filters, {
    groupField: 'province_path',
    limit: 64,
  });
  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);
  const { window } = classificationWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    byProvince,
    byRegion: [] as HqProcessTerritoryRow[],
    bySchool: [] as HqProcessTerritoryRow[],
    provinceMap,
    geoBreakdown: {
      byProvince: byProvince.map((r) => ({ name: r.provincePath, count: r.total })),
      byRegion: [] as Array<{ name: string; count: number }>,
    },
  };
}

export async function fetchHqClassificationDetailsAggregate(
  filters: HqClassificationAnalyticsFilters & {
    kind: HqClassificationDetailsKind;
    limit: number | null;
  },
): Promise<{ rows: Array<{ key: string; label: string; count: number }>; totalCount: number }> {
  const { where, params } = buildWhere(filters);
  const isMajors = filters.kind === 'majors';
  const limit =
    filters.limit == null || filters.limit <= 0 ? null : Math.min(500, Math.max(1, Math.floor(filters.limit)));
  const limitSql = limit == null ? '' : ` LIMIT ${limit}`;
  const keyExpr = isMajors ? 'major_key' : 'grade_bucket';
  const sql = `
    WITH cohort AS MATERIALIZED (${cohortBaseSql(where)}),
    grouped AS (
      SELECT ${keyExpr} AS dim_key, COUNT(*)::int AS n
      FROM cohort
      WHERE ${keyExpr} IS NOT NULL AND ${keyExpr} <> '' AND ${keyExpr} <> 'UNKNOWN'
      GROUP BY ${keyExpr}
    ),
    ordered AS (
      SELECT * FROM grouped ORDER BY n DESC ${limitSql}
    )
    SELECT
      (SELECT COUNT(*)::int FROM grouped) AS total_count,
      (SELECT COALESCE(json_agg(json_build_object('key', dim_key, 'label', dim_key, 'count', n)), '[]'::json) FROM ordered) AS rows
  `;
  const result = await query<{ total_count: number; rows: unknown }>(sql, params);
  const row = result.rows[0];
  const rawRows = Array.isArray(row?.rows) ? row.rows : [];
  return {
    totalCount: Number(row?.total_count) || 0,
    rows: rawRows.map((r) => {
      const item = r as { key?: string; label?: string; count?: number };
      const key = str(item.key);
      return { key, label: str(item.label) || key, count: Number(item.count) || 0 };
    }),
  };
}

/** همهٔ مناطق و مدارس برای خروجی اکسل — بدون eager در صفحه */
export async function fetchHqClassificationNationwideTerritoryExport(
  filters: HqClassificationAnalyticsFilters,
): Promise<{ byRegion: HqProcessTerritoryRow[]; bySchool: HqProcessTerritoryRow[] }> {
  const [byRegion, bySchool] = await Promise.all([
    queryClassificationTerritoryRows(filters, { groupField: 'region_path', limit: 5000 }),
    queryClassificationTerritoryRows(filters, { groupField: 'school_key', limit: 20000 }),
  ]);
  return { byRegion, bySchool };
}

export async function buildHqClassificationAnalyticsReport(
  filters: HqClassificationAnalyticsFilters,
  options: HqClassificationAnalyticsBuildOptions = {},
) {
  const depth = options.depth === 'overview' ? 'overview' : 'full';
  /** full صفحهٔ تخصصی: فقط استان؛ region/school با drill یا nationwide-export */
  const territoryLevels =
    options.territoryLevels ??
    (['province'] as const);
  const wantProvince = territoryLevels.includes('province');
  const wantRegion = territoryLevels.includes('region');
  const wantSchool = territoryLevels.includes('school');

  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildWhere(filters);
  const from = filters.from ?? null;
  const to = filters.to ?? null;

  const [byProvince, byRegion, bySchool, distributions, timeBuckets, aggregates] = await Promise.all([
    wantProvince
      ? queryClassificationTerritoryRows(filters, { groupField: 'province_path', limit: 64 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryClassificationTerritoryRows>>),
    wantRegion
      ? queryClassificationTerritoryRows(filters, { groupField: 'region_path', limit: 200 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryClassificationTerritoryRows>>),
    wantSchool
      ? queryClassificationTerritoryRows(filters, { groupField: 'school_key', limit: 500 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryClassificationTerritoryRows>>),
    depth === 'full'
      ? aggregateDistributions({
          sql: cohortBaseSql(where),
          params,
          specs: [
            { dimension: 'status', keyExpr: 'status_bucket', labelExpr: 'status_bucket' },
            { dimension: 'locationScope', keyExpr: 'location_bucket', labelExpr: 'location_bucket' },
            { dimension: 'periodType', keyExpr: 'period_bucket', labelExpr: 'period_bucket' },
            { dimension: 'academicYear', keyExpr: 'academic_year_key', labelExpr: 'academic_year_key' },
            { dimension: 'major', keyExpr: 'major_key', labelExpr: 'major_key' },
            { dimension: 'grade', keyExpr: 'grade_bucket', labelExpr: 'grade_bucket' },
          ],
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof aggregateDistributions>>),
    depth === 'full'
      ? buildTimeSeriesFromSql({
          sql: `SELECT created_at FROM (${cohortBaseSql(where)}) t`,
          params,
          bucketTrunc,
          from,
          to,
          tsAlias: 'created_at',
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof buildTimeSeriesFromSql>>),
    queryClassificationOverviewAggregates(where, params, depth === 'overview'),
  ]);

  const mapped = mapOverviewFromAggregates(aggregates);
  const { overview, summary, statusFunnel, f07Readiness, statusDistribution } = mapped;

  const locationScopeBreakdown = distributions
    .filter((d) => d.dimension === 'locationScope')
    .reduce((m: Record<string, number>, d) => {
      m[d.key] = d.count;
      return m;
    }, {});
  const geoBreakdown = {
    byProvince: byProvince.map((r) => ({
      name: r.provincePath,
      count: r.total,
    })),
    byRegion: byRegion.map((r) => ({
      name: r.regionPath ?? 'نامشخص',
      count: r.total,
    })),
  };

  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);
  const { window, filters: filterSnapshot } = classificationWindowAndFilters(filters, bucketTrunc);

  return {
    flowKey: CLASSIFICATION_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PUBLISHED_FLOW_LABELS[CLASSIFICATION_FLOW_KEY] || 'کلاس‌بندی',
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    overview,
    statusFunnel,
    statusDistribution,
    locationScopeBreakdown,
    geoBreakdown,
    f07Readiness,
    meta: {
      notesFa: [...CLASSIFICATION_META_NOTES_FA],
      dateField: 'created_at',
    },
    byProvince,
    byRegion,
    bySchool,
    provinceMap,
    distributions,
    timeBuckets,
    sections: [
      { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
      { id: 'statusDistribution', titleFa: 'توزیع وضعیت' },
      { id: 'locationScope', titleFa: 'محل اجرا' },
      { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
      { id: 'f07Readiness', titleFa: 'آمادگی مربی (F07)' },
    ],
    summary,
    recentClasses: [],
    samples: [],
    timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
  };
}
