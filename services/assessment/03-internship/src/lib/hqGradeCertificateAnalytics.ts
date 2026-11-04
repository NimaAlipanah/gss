/**
 * گزارش تحلیلی ستاد — ثبت نمره و گواهینامه (class_grade_profiles).
 */
import { query } from '../db/index.js';
import { GRADE_SUBMISSION_FLOW_KEY } from './classGradeFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';
import {
  buildTerritoryOrgPrefixSql,
  buildUpdatedAtWindowSql,
  parseAnalyticsBucketTrunc,
  SQL_CGP_PROVINCE_PATH,
  SQL_CGP_REGION_PATH,
  SQL_CGP_SCHOOL_KEY,
  SQL_OC_GRADE_BUCKET,
  SQL_OC_LOCATION_SCOPE_BUCKET,
  SQL_OC_MAJOR_KEY,
  SQL_OC_PERIOD_TYPE_BUCKET,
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

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const PENDING_MANAGER_STATUSES = new Set([
  'pending_manager_review',
  'supervisor_submitted',
  'both_submitted',
  'workshop_submitted',
]);

const RETURNED_STATUSES = new Set([
  'returned_to_supervisor',
  'supervisor_returned',
  'workshop_returned',
]);

const IN_PROGRESS_STATUSES = new Set([
  'supervisor_draft',
  'workshop_draft',
  'in_progress',
  'manager_in_progress',
]);

const GRADE_COHORT_COLUMN = `
  cgp.id,
  cgp.operational_class_id,
  cgp.workflow_status,
  cgp.manager_decision,
  cgp.student_count,
  cgp.students_complete_count,
  cgp.updated_at,
  oc.class_name,
  oc.school,
  oc.province,
  oc.region,
  oc.major,
  oc.grade,
  oc.location_scope,
  oc.period_type,
  COALESCE(NULLIF(BTRIM(cgp.academic_year), ''), NULLIF(BTRIM(oc.academic_year), ''), '') AS academic_year,
  ${SQL_CGP_PROVINCE_PATH} AS province_path,
  ${SQL_CGP_REGION_PATH} AS region_path,
  ${SQL_CGP_SCHOOL_KEY} AS school_key,
  ${SQL_OC_GRADE_BUCKET} AS grade_bucket,
  ${SQL_OC_PERIOD_TYPE_BUCKET} AS period_bucket,
  ${SQL_OC_LOCATION_SCOPE_BUCKET} AS location_bucket,
  COALESCE(NULLIF(BTRIM(cgp.academic_year), ''), NULLIF(BTRIM(oc.academic_year), ''), 'نامشخص') AS academic_year_key,
  ${SQL_OC_MAJOR_KEY} AS major_key,
  NULLIF(BTRIM(cgp.workflow_status), '') AS status_bucket,
  (NULLIF(BTRIM(cgp.workflow_status), '') = 'manager_approved') AS is_primary,
  (
    NULLIF(BTRIM(cgp.workflow_status), '') IN (
      'supervisor_draft', 'workshop_draft', 'in_progress', 'manager_in_progress'
    )
  ) AS is_secondary,
  (
    NULLIF(BTRIM(cgp.workflow_status), '') IN (
      'returned_to_supervisor', 'supervisor_returned', 'workshop_returned'
    )
  ) AS is_tertiary,
  (
    NULLIF(BTRIM(cgp.workflow_status), '') IN (
      'pending_manager_review', 'supervisor_submitted', 'both_submitted', 'workshop_submitted'
    )
  ) AS is_quaternary,
  (
    SELECT COUNT(*)::int > 0
    FROM internship.student_internship_certificates sic
    WHERE sic.profile_id = cgp.id AND sic.status = 'issued'
  ) AS has_certificate,
  (
    SELECT COUNT(*)::int
    FROM internship.student_internship_certificates sic
    WHERE sic.profile_id = cgp.id AND sic.status = 'issued'
  ) AS certificate_count
`;

export type HqGradeCertificateAnalyticsFilters = {
  territoryOrgPrefix?: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  academicYear: string;
  workflowStatus: string;
  locationScope: string;
  periodType?: string | null;
  majorId?: string | null;
  /** پایه تحصیلی کلاس: 10 | 11 | 12 */
  grade?: string | null;
  /** نوع مدرسه — فقط برای window/API؛ فیلتر واقعی با schoolOrgPaths */
  studentGender?: string | null;
  /** مسیرهای مدرسهٔ هم‌خوان با نوع مدرسه (از base-entity) */
  schoolOrgPaths?: string[] | null;
  from?: string | null;
  to?: string | null;
  bucket?: string | null;
};

export type HqGradeCertificateAnalyticsBuildOptions = {
  depth?: 'full' | 'overview';
  territoryLevels?: Array<'province' | 'region' | 'school'>;
};

export type HqGradeCertificateTerritoryBreakdownLevel = 'region' | 'school';

export type HqGradeCertificateTerritoryBreakdownParams = HqGradeCertificateAnalyticsFilters & {
  level: HqGradeCertificateTerritoryBreakdownLevel;
  parentOrgPath: string;
};

function buildWhere(filters: HqGradeCertificateAnalyticsFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    `oc.status NOT IN ('archived', 'deleted')`,
    `oc.classification_complete = true`,
  ];

  const territory = buildTerritoryOrgPrefixSql(
    `COALESCE(NULLIF(BTRIM(cgp.school_org_path), ''), NULLIF(BTRIM(oc.school_org_path), ''), '')`,
    filters.territoryOrgPrefix,
    p,
  );
  if (territory.sql) {
    clauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }

  if (filters.provincePath) {
    clauses.push(`(
      oc.province ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
      OR cgp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      oc.region ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
      OR cgp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      oc.school ILIKE '%' || $${p} || '%'
      OR oc.school_org_path ILIKE '%' || $${p} || '%'
      OR oc.school_local_id ILIKE '%' || $${p} || '%'
      OR cgp.school_org_path ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`(
      NULLIF(BTRIM(cgp.academic_year), '') = $${p}
      OR NULLIF(BTRIM(oc.academic_year), '') = $${p}
    )`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.workflowStatus) {
    clauses.push(`NULLIF(BTRIM(cgp.workflow_status), '') = $${p}`);
    params.push(filters.workflowStatus);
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
  if (filters.grade === '10' || filters.grade === '11' || filters.grade === '12') {
    clauses.push(`${SQL_OC_GRADE_BUCKET} = $${p}`);
    params.push(filters.grade);
    p += 1;
  }
  if (filters.schoolOrgPaths != null) {
    const paths = [...new Set(filters.schoolOrgPaths.map((x) => str(x)).filter(Boolean))];
    if (!paths.length) {
      clauses.push('FALSE');
    } else {
      clauses.push(`${SQL_CGP_SCHOOL_KEY} = ANY($${p}::text[])`);
      params.push(paths);
      p += 1;
    }
  }

  const window = buildUpdatedAtWindowSql('cgp', filters.from ?? null, filters.to ?? null, p);
  if (window.sql) {
    clauses.push(window.sql.replace(/^\s*AND\s*/, ''));
    params.push(...window.params);
    p = window.nextParam;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

function cohortBaseSql(where: string): string {
  return `
    SELECT
      base.*,
      (base.grade_bucket = '11' AND base.has_certificate) AS is_grade_11_cert,
      (base.grade_bucket = '12' AND base.is_primary) AS is_grade_12_primary,
      (base.grade_bucket = '11' AND base.is_tertiary) AS is_grade_11_rejected_flag,
      (base.grade_bucket = '12' AND base.is_tertiary) AS is_grade_12_rejected_flag
    FROM (
      SELECT
        ${GRADE_COHORT_COLUMN}
      FROM internship.class_grade_profiles cgp
      INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
      ${where}
    ) base
  `;
}

/** شمارش پروفایل نمره به تفکیک مسیر مدرسه — برای استنتاج نوع مدرسه */
export async function fetchHqGradeCertificateSchoolPathCounts(
  filters: Omit<HqGradeCertificateAnalyticsFilters, 'studentGender' | 'schoolOrgPaths'>,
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

async function queryGradeOverviewAggregates(
  where: string,
  params: unknown[],
  lite = false,
): Promise<{
  totalProfiles: number;
  managerApproved: number;
  pendingManager: number;
  returned: number;
  notStarted: number;
  inProgress: number;
  passStudents: number;
  failStudents: number;
  totalStudents: number;
  certificatesIssued: number;
  profilesWithCertificates: number;
  statusFunnel: Record<string, number>;
}> {
  const overviewP = query<{
    total_profiles: number;
    manager_approved: number;
    pending_manager: number;
    returned: number;
    not_started: number;
    in_progress: number;
    profiles_with_certificates: number;
  }>(
    `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT
        COUNT(*)::int AS total_profiles,
        COUNT(*) FILTER (WHERE is_primary)::int AS manager_approved,
        COUNT(*) FILTER (WHERE is_quaternary)::int AS pending_manager,
        COUNT(*) FILTER (WHERE is_tertiary)::int AS returned,
        COUNT(*) FILTER (WHERE NULLIF(BTRIM(workflow_status), '') = 'not_started' OR workflow_status IS NULL)::int AS not_started,
        COUNT(*) FILTER (WHERE is_secondary)::int AS in_progress,
        COUNT(*) FILTER (WHERE has_certificate)::int AS profiles_with_certificates
      FROM cohort
      `,
    params,
  );

  /**
   * lite: همان اعداد full، بدون ۴ correlated subquery تودرتو برای هر ردیف.
   * total_students = SUM(GREATEST(student_count, grade_rows)) مثل قبل.
   */
  const gradesLiteP = query<{
    pass_students: number;
    fail_students: number;
    total_students: number;
    certificates: number;
  }>(
    `
      WITH cohort_profiles AS (
        SELECT cgp.id, cgp.student_count
        FROM internship.class_grade_profiles cgp
        INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
        ${where}
      ),
      grade_counts AS (
        SELECT
          profile_id,
          COUNT(*)::int AS grade_rows,
          COUNT(*) FILTER (WHERE pass_status = 'pass')::int AS pass_count,
          COUNT(*) FILTER (WHERE pass_status = 'fail')::int AS fail_count
        FROM internship.class_student_grades
        WHERE profile_id IN (SELECT id FROM cohort_profiles)
        GROUP BY profile_id
      ),
      cert_counts AS (
        SELECT profile_id, COUNT(*)::int AS certificate_count
        FROM internship.student_internship_certificates
        WHERE profile_id IN (SELECT id FROM cohort_profiles)
          AND status = 'issued'
        GROUP BY profile_id
      )
      SELECT
        COALESCE(SUM(gc.pass_count), 0)::int AS pass_students,
        COALESCE(SUM(gc.fail_count), 0)::int AS fail_students,
        COALESCE(SUM(GREATEST(cp.student_count, COALESCE(gc.grade_rows, 0))), 0)::int AS total_students,
        COALESCE(SUM(cc.certificate_count), 0)::int AS certificates
      FROM cohort_profiles cp
      LEFT JOIN grade_counts gc ON gc.profile_id = cp.id
      LEFT JOIN cert_counts cc ON cc.profile_id = cp.id
      `,
    params,
  );

  const gradesFullP = query<{
    pass_students: number;
    fail_students: number;
    total_students: number;
    certificates: number;
  }>(
    `
      SELECT
        COALESCE(SUM(pass_count), 0)::int AS pass_students,
        COALESCE(SUM(fail_count), 0)::int AS fail_students,
        COALESCE(SUM(GREATEST(student_count, grade_rows)), 0)::int AS total_students,
        COALESCE(SUM(certificate_count), 0)::int AS certificates
      FROM (
        SELECT
          cgp.id,
          cgp.student_count,
          (
            SELECT COUNT(*)::int FROM internship.class_student_grades csg WHERE csg.profile_id = cgp.id
          ) AS grade_rows,
          (
            SELECT COUNT(*)::int FROM internship.class_student_grades csg
            WHERE csg.profile_id = cgp.id AND csg.pass_status = 'pass'
          ) AS pass_count,
          (
            SELECT COUNT(*)::int FROM internship.class_student_grades csg
            WHERE csg.profile_id = cgp.id AND csg.pass_status = 'fail'
          ) AS fail_count,
          (
            SELECT COUNT(*)::int FROM internship.student_internship_certificates sic
            WHERE sic.profile_id = cgp.id AND sic.status = 'issued'
          ) AS certificate_count
        FROM internship.class_grade_profiles cgp
        INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
        ${where}
      ) t
      `,
    params,
  );

  const [overviewR, statusR, gradesR] = lite
    ? await Promise.all([
        overviewP,
        Promise.resolve({ rows: [] as Array<{ status_bucket: string; n: number }> }),
        gradesLiteP,
      ])
    : await Promise.all([
        overviewP,
        query<{ status_bucket: string; n: number }>(
          `
      WITH cohort AS MATERIALIZED (${cohortBaseSql(where)})
      SELECT COALESCE(NULLIF(BTRIM(workflow_status), ''), 'not_started') AS status_bucket,
             COUNT(*)::int AS n
      FROM cohort
      GROUP BY 1
      `,
          params,
        ),
        gradesFullP,
      ]);

  const statusFunnel: Record<string, number> = {};
  for (const row of statusR.rows) {
    statusFunnel[str(row.status_bucket)] = row.n;
  }

  const ov = overviewR.rows[0];
  const gr = gradesR.rows[0];
  return {
    totalProfiles: ov?.total_profiles ?? 0,
    managerApproved: ov?.manager_approved ?? 0,
    pendingManager: ov?.pending_manager ?? 0,
    returned: ov?.returned ?? 0,
    notStarted: ov?.not_started ?? 0,
    inProgress: ov?.in_progress ?? 0,
    profilesWithCertificates: ov?.profiles_with_certificates ?? 0,
    passStudents: gr?.pass_students ?? 0,
    failStudents: gr?.fail_students ?? 0,
    totalStudents: gr?.total_students ?? 0,
    certificatesIssued: gr?.certificates ?? 0,
    statusFunnel,
  };
}

const GRADE_TERRITORY_AGG_SELECT = `
  COUNT(*)::int AS total,
  COUNT(*) FILTER (WHERE is_primary)::int AS primary,
  COUNT(*) FILTER (WHERE is_secondary)::int AS secondary,
  COUNT(*) FILTER (WHERE is_tertiary)::int AS tertiary,
  COUNT(*) FILTER (WHERE is_quaternary)::int AS quaternary,
  COUNT(*) FILTER (WHERE grade_bucket = '11')::int AS grade_11,
  COUNT(*) FILTER (WHERE grade_bucket = '12')::int AS grade_12,
  COUNT(*) FILTER (WHERE is_grade_11_cert)::int AS grade_11_primary,
  COUNT(*) FILTER (WHERE is_grade_11_rejected_flag)::int AS grade_11_rejected,
  COUNT(*) FILTER (WHERE is_grade_12_primary)::int AS grade_12_primary,
  COUNT(*) FILTER (WHERE is_grade_12_rejected_flag)::int AS grade_12_rejected
`;

async function queryGradeTerritoryRows(
  filters: HqGradeCertificateAnalyticsFilters,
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
      ${GRADE_TERRITORY_AGG_SELECT}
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

export async function fetchHqGradeCertificateTerritoryBreakdown(
  input: HqGradeCertificateTerritoryBreakdownParams,
): Promise<HqProcessTerritoryRow[]> {
  const parentPath = str(input.parentOrgPath);
  if (!parentPath) return [];
  const groupField = input.level === 'region' ? 'region_path' : 'school_key';
  return queryGradeTerritoryRows(input, { groupField, limit: input.level === 'region' ? 200 : 500, parentPath });
}

export async function fetchHqGradeCertificateTimeSeriesBuckets(
  filters: HqGradeCertificateAnalyticsFilters & { bucketTrunc: 'day' | 'week' | 'month'; provincePath?: string },
): Promise<HqProcessTimeBucketRow[]> {
  const { where, params } = buildWhere(filters);
  let sql = `SELECT updated_at FROM (${cohortBaseSql(where)}) t`;
  if (filters.provincePath) {
    sql = `
      SELECT updated_at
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
  });
}

export type HqGradeSidaExportBaseKey = 'withRecordedGrade' | 'inGradeProfileClasses' | 'sidaEnrollment';

export type HqGradeSidaExportBaseRow = {
  key: HqGradeSidaExportBaseKey;
  labelFa: string;
  descriptionFa: string;
  baseStudents: number;
  sent: number;
  failed: number;
  awaiting: number;
};

/**
 * وضعیت ارسال نمره به سیدا روی سه مبنا:
 * 1) هنرجویان دارای نمره قبول/مردود
 * 2) همهٔ هنرجویان کلاس‌های دارای پروفایل نمره
 * 3) انتخاب‌واحد سیدا (هنرجویان active کلاس‌بندی‌شده)
 */
export async function fetchHqGradeSidaExportByBases(
  filters: HqGradeCertificateAnalyticsFilters,
): Promise<HqGradeSidaExportBaseRow[]> {
  const params: unknown[] = [];
  let p = 1;
  const ocClauses: string[] = [
    `oc.status NOT IN ('archived', 'deleted')`,
    `oc.classification_complete = true`,
    `ocs.status = 'active'`,
  ];

  const territory = buildTerritoryOrgPrefixSql(`NULLIF(BTRIM(oc.school_org_path), '')`, filters.territoryOrgPrefix, p);
  if (territory.sql) {
    ocClauses.push(territory.sql);
    params.push(...territory.params);
    p = territory.nextParam;
  }
  if (filters.provincePath) {
    ocClauses.push(`(oc.province ILIKE $${p} || '%' OR oc.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    ocClauses.push(`(oc.region ILIKE $${p} || '%' OR oc.school_org_path ILIKE $${p} || '%')`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    ocClauses.push(
      `(oc.school ILIKE '%' || $${p} || '%' OR oc.school_org_path ILIKE '%' || $${p} || '%' OR oc.school_local_id ILIKE '%' || $${p} || '%')`,
    );
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.academicYear) {
    ocClauses.push(`NULLIF(BTRIM(oc.academic_year), '') = $${p}`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school') {
    ocClauses.push(`oc.location_scope = $${p}`);
    params.push(filters.locationScope);
    p += 1;
  }
  if (filters.periodType === 'summer' || filters.periodType === 'during_year') {
    ocClauses.push(`BTRIM(COALESCE(oc.period_type, '')) = $${p}`);
    params.push(filters.periodType);
    p += 1;
  }
  if (filters.majorId) {
    ocClauses.push(`${SQL_OC_MAJOR_KEY} = $${p}`);
    params.push(filters.majorId);
    p += 1;
  }
  if (filters.grade === '10' || filters.grade === '11' || filters.grade === '12') {
    ocClauses.push(`${SQL_OC_GRADE_BUCKET} = $${p}`);
    params.push(filters.grade);
    p += 1;
  }
  if (filters.schoolOrgPaths != null) {
    const paths = [...new Set(filters.schoolOrgPaths.map((x) => str(x)).filter(Boolean))];
    if (!paths.length) {
      ocClauses.push('FALSE');
    } else {
      ocClauses.push(`${SQL_OC_SCHOOL_KEY} = ANY($${p}::text[])`);
      params.push(paths);
      p += 1;
    }
  }

  const whereOc = ocClauses.join(' AND ');
  const hasGradeProfileSql = `EXISTS (
    SELECT 1
    FROM internship.class_grade_profiles cgp
    WHERE cgp.operational_class_id = oc.id
  )`;
  const hasRecordedGradeSql = `g.pass_status IN ('pass', 'fail')`;

  const r = await query<{
    enrollment_base: number;
    enrollment_sent: number;
    enrollment_failed: number;
    enrollment_awaiting: number;
    profile_base: number;
    profile_sent: number;
    profile_failed: number;
    profile_awaiting: number;
    graded_base: number;
    graded_sent: number;
    graded_failed: number;
    graded_awaiting: number;
  }>(
    `
    SELECT
      COUNT(*)::int AS enrollment_base,
      COUNT(*) FILTER (WHERE g.sida_sent_at IS NOT NULL)::int AS enrollment_sent,
      COUNT(*) FILTER (
        WHERE g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NOT NULL
      )::int AS enrollment_failed,
      COUNT(*) FILTER (
        WHERE g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NULL
      )::int AS enrollment_awaiting,

      COUNT(*) FILTER (WHERE ${hasGradeProfileSql})::int AS profile_base,
      COUNT(*) FILTER (WHERE ${hasGradeProfileSql} AND g.sida_sent_at IS NOT NULL)::int AS profile_sent,
      COUNT(*) FILTER (
        WHERE ${hasGradeProfileSql}
          AND g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NOT NULL
      )::int AS profile_failed,
      COUNT(*) FILTER (
        WHERE ${hasGradeProfileSql}
          AND g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NULL
      )::int AS profile_awaiting,

      COUNT(*) FILTER (WHERE ${hasRecordedGradeSql})::int AS graded_base,
      COUNT(*) FILTER (WHERE ${hasRecordedGradeSql} AND g.sida_sent_at IS NOT NULL)::int AS graded_sent,
      COUNT(*) FILTER (
        WHERE ${hasRecordedGradeSql}
          AND g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NOT NULL
      )::int AS graded_failed,
      COUNT(*) FILTER (
        WHERE ${hasRecordedGradeSql}
          AND g.sida_sent_at IS NULL
          AND NULLIF(BTRIM(COALESCE(g.sida_last_error, '')), '') IS NULL
      )::int AS graded_awaiting
    FROM internship.operational_class_students ocs
    INNER JOIN internship.operational_classes oc ON oc.id = ocs.operational_class_id
    LEFT JOIN internship.class_student_grades g
      ON g.operational_class_id = oc.id
     AND g.student_user_id = ocs.student_user_id
    WHERE ${whereOc}
    `,
    params,
  );

  const row = r.rows[0];
  return [
    {
      key: 'withRecordedGrade',
      labelFa: 'هنرجویان دارای نمره قبول/مردود',
      descriptionFa: 'فقط کسانی که در سامانه نمرهٔ قبول یا مردود دارند.',
      baseStudents: num(row?.graded_base),
      sent: num(row?.graded_sent),
      failed: num(row?.graded_failed),
      awaiting: num(row?.graded_awaiting),
    },
    {
      key: 'inGradeProfileClasses',
      labelFa: 'همهٔ هنرجویان کلاس‌های دارای پروفایل نمره',
      descriptionFa: 'هنرجویان active کلاس‌هایی که پروفایل ثبت نمره دارند (حتی اگر هنوز نمره ثبت نشده باشد).',
      baseStudents: num(row?.profile_base),
      sent: num(row?.profile_sent),
      failed: num(row?.profile_failed),
      awaiting: num(row?.profile_awaiting),
    },
    {
      key: 'sidaEnrollment',
      labelFa: 'انتخاب‌واحد سیدا (کلاس‌بندی‌شده)',
      descriptionFa: 'همهٔ هنرجویان active در کلاس‌های کلاس‌بندی‌شده — پایهٔ قیف عملکردی.',
      baseStudents: num(row?.enrollment_base),
      sent: num(row?.enrollment_sent),
      failed: num(row?.enrollment_failed),
      awaiting: num(row?.enrollment_awaiting),
    },
  ];
}

const GRADE_META_NOTES_FA = [
  'دو نگاه جدا: پروفایل کلاس (تأیید مدیر) و هنرجو (نمره/گواهی/سیدا).',
  'فقط کلاس‌های کلاس‌بندی‌شده که پروفایل ثبت نمره دارند در قیف کلاس لحاظ می‌شوند.',
  'ارسال به سیدا روی سه مبنا نمایش داده می‌شود: دارای نمره، کلاس‌های دارای پروفایل، انتخاب‌واحد سیدا.',
  'پوشش گواهی = تعداد گواهی صادرشده ÷ هنرجویان قبول.',
  'شاخص‌های کلیدی از کل جمعیت فیلترشده محاسبه می‌شود.',
  'جدول قلمرو در صفحه فقط استان را پیش‌بار می‌کند؛ منطقه و مدرسه با دریل بارگذاری می‌شود.',
] as const;

const GRADE_FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'contracts', titleFa: 'کلاس و دانش‌آموز' },
  { id: 'sidaExport', titleFa: 'ارسال به سیدا' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'managerKartabl', titleFa: 'کارتابل مدیر' },
  { id: 'certificateCoverage', titleFa: 'پوشش گواهی' },
  { id: 'passFail', titleFa: 'قبولی / مردودی' },
  { id: 'locationScope', titleFa: 'محل اجرا' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
] as const;

const GRADE_DISTRIBUTION_SPECS = [
  { dimension: 'status', keyExpr: 'status_bucket', labelExpr: 'status_bucket' },
  { dimension: 'locationScope', keyExpr: 'location_bucket', labelExpr: 'location_bucket' },
  { dimension: 'periodType', keyExpr: 'period_bucket', labelExpr: 'period_bucket' },
  { dimension: 'academicYear', keyExpr: 'academic_year_key', labelExpr: 'academic_year_key' },
  { dimension: 'major', keyExpr: 'major_key', labelExpr: 'major_key' },
  { dimension: 'grade', keyExpr: 'grade_bucket', labelExpr: 'grade_bucket' },
] as const;

function gradeWindowAndFilters(
  filters: HqGradeCertificateAnalyticsFilters,
  bucketTrunc: 'day' | 'week' | 'month',
) {
  return {
    window: {
      from: filters.from ?? null,
      to: filters.to ?? null,
      bucket: bucketTrunc,
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
      locationScope: filters.locationScope || null,
      periodType: filters.periodType || null,
      majorId: filters.majorId || null,
      grade: filters.grade || null,
      studentGender: filters.studentGender || null,
    },
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
      locationScope: filters.locationScope || null,
      periodType: filters.periodType || null,
      majorId: filters.majorId || null,
      grade: filters.grade || null,
      studentGender: filters.studentGender || null,
    },
  };
}

function mapGradeSummaryCore(
  aggregates: Awaited<ReturnType<typeof queryGradeOverviewAggregates>>,
  sidaExportByBase: HqGradeSidaExportBaseRow[],
) {
  const { statusFunnel, ...agg } = aggregates;
  const returnDenom = agg.pendingManager + agg.returned + agg.managerApproved;
  const returnRate = returnDenom > 0 ? agg.returned / returnDenom : 0;
  const certificateCoverageRate =
    agg.passStudents > 0 ? Math.round((agg.certificatesIssued / agg.passStudents) * 1000) / 1000 : 0;
  const certificatesRemaining = Math.max(0, agg.passStudents - agg.certificatesIssued);
  const undecidedStudents = Math.max(0, agg.totalStudents - agg.passStudents - agg.failStudents);
  const overview = {
    totalProfiles: agg.totalProfiles,
    totalStudents: agg.totalStudents,
    managerApproved: agg.managerApproved,
    pendingManagerReview: agg.pendingManager,
    returnedToRoles: agg.returned,
    notStarted: agg.notStarted,
    inProgress: agg.inProgress,
    passStudents: agg.passStudents,
    failStudents: agg.failStudents,
    certificatesIssued: agg.certificatesIssued,
    certificatesRemaining,
    profilesWithCertificates: agg.profilesWithCertificates,
    profilesFullyApproved: agg.managerApproved,
  };
  return {
    overview,
    summary: overview,
    contracts: {
      classProfile: {
        titleFa: 'پروفایل کلاس — گردش‌کار ثبت نمره',
        unitFa: 'پروفایل کلاس',
        total: agg.totalProfiles,
        done: agg.managerApproved,
        doneLabelFa: 'تأیید نهایی مدیر',
        pending: agg.pendingManager,
        returned: agg.returned,
        notStarted: agg.notStarted,
        inProgress: agg.inProgress,
      },
      student: {
        titleFa: 'هنرجو — نمره و گواهی',
        unitFa: 'هنرجو',
        totalInProfiles: agg.totalStudents,
        pass: agg.passStudents,
        fail: agg.failStudents,
        undecided: undecidedStudents,
        withRecordedGrade: agg.passStudents + agg.failStudents,
        certificatesIssued: agg.certificatesIssued,
        certificatesRemaining,
        coverageRate: certificateCoverageRate,
      },
    },
    sidaExportByBase,
    statusFunnel,
    statusDistribution: toNamedCounts(statusFunnel),
    managerKartabl: {
      pending: agg.pendingManager,
      returned: agg.returned,
      returnRate: Math.round(returnRate * 1000) / 1000,
      approved: agg.managerApproved,
    },
    certificateCoverage: {
      passStudents: agg.passStudents,
      certificatesIssued: agg.certificatesIssued,
      certificatesRemaining,
      coverageRate: certificateCoverageRate,
      profilesWithCertificates: agg.profilesWithCertificates,
      profilesFullyApproved: agg.managerApproved,
    },
    passFailBreakdown: {
      pass: agg.passStudents,
      fail: agg.failStudents,
      undecided: undecidedStudents,
    },
  };
}

/** KPI / دو نگاه / سیدا / کارتابل / گواهی */
export async function fetchHqGradeCertificateSummaryAggregate(filters: HqGradeCertificateAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildWhere(filters);
  const [aggregates, sidaExportByBase] = await Promise.all([
    queryGradeOverviewAggregates(where, params, false),
    fetchHqGradeSidaExportByBases(filters),
  ]);
  const mapped = mapGradeSummaryCore(aggregates, sidaExportByBase);
  const { window, filters: filterSnapshot } = gradeWindowAndFilters(filters, bucketTrunc);
  return {
    flowKey: GRADE_SUBMISSION_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PUBLISHED_FLOW_LABELS[GRADE_SUBMISSION_FLOW_KEY] || 'ثبت نمره و گواهینامه',
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    ...mapped,
    meta: { notesFa: [...GRADE_META_NOTES_FA], dateField: 'updated_at' as const },
    sections: [...GRADE_FLOW_SECTIONS],
  };
}

export async function fetchHqGradeCertificateDistributionsAggregate(filters: HqGradeCertificateAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const { where, params } = buildWhere(filters);
  const distributions = await aggregateDistributions({
    sql: cohortBaseSql(where),
    params,
    specs: [...GRADE_DISTRIBUTION_SPECS],
  });
  const { window } = gradeWindowAndFilters(filters, bucketTrunc);
  return {
    generatedAt: new Date().toISOString(),
    window,
    distributions,
    locationScopeBreakdown: distributions
      .filter((d) => d.dimension === 'locationScope')
      .reduce((m: Record<string, number>, d) => {
        m[d.key] = d.count;
        return m;
      }, {}),
  };
}

/** فقط استان — منطقه/مدرسه با drill یا nationwide-export */
export async function fetchHqGradeCertificateProvincesAggregate(filters: HqGradeCertificateAnalyticsFilters) {
  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const byProvince = await queryGradeTerritoryRows(filters, { groupField: 'province_path', limit: 64 });
  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);
  const { window } = gradeWindowAndFilters(filters, bucketTrunc);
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

/** همهٔ مناطق و مدارس برای خروجی اکسل — بدون eager در صفحه */
export async function fetchHqGradeCertificateNationwideTerritoryExport(
  filters: HqGradeCertificateAnalyticsFilters,
): Promise<{ byRegion: HqProcessTerritoryRow[]; bySchool: HqProcessTerritoryRow[] }> {
  const [byRegion, bySchool] = await Promise.all([
    queryGradeTerritoryRows(filters, { groupField: 'region_path', limit: 5000 }),
    queryGradeTerritoryRows(filters, { groupField: 'school_key', limit: 20000 }),
  ]);
  return { byRegion, bySchool };
}

export async function buildHqGradeCertificateAnalyticsReport(
  filters: HqGradeCertificateAnalyticsFilters,
  options: HqGradeCertificateAnalyticsBuildOptions = {},
) {
  const depth = options.depth === 'overview' ? 'overview' : 'full';
  /** full صفحهٔ تخصصی: فقط استان؛ region/school با drill یا nationwide-export */
  const territoryLevels =
    options.territoryLevels ??
    (depth === 'overview' ? (['province'] as const) : (['province'] as const));
  const wantProvince = territoryLevels.includes('province');
  const wantRegion = territoryLevels.includes('region');
  const wantSchool = territoryLevels.includes('school');

  const bucketTrunc = parseAnalyticsBucketTrunc(filters.bucket ?? '');
  const from = filters.from ?? null;
  const to = filters.to ?? null;
  const { where, params } = buildWhere(filters);

  const [byProvince, byRegion, bySchool, distributions, timeBuckets, aggregates, sidaExportByBase] = await Promise.all([
    wantProvince
      ? queryGradeTerritoryRows(filters, { groupField: 'province_path', limit: 64 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryGradeTerritoryRows>>),
    wantRegion
      ? queryGradeTerritoryRows(filters, { groupField: 'region_path', limit: 200 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryGradeTerritoryRows>>),
    wantSchool
      ? queryGradeTerritoryRows(filters, { groupField: 'school_key', limit: 500 })
      : Promise.resolve([] as Awaited<ReturnType<typeof queryGradeTerritoryRows>>),
    depth === 'full'
      ? aggregateDistributions({
          sql: cohortBaseSql(where),
          params,
          specs: [...GRADE_DISTRIBUTION_SPECS],
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof aggregateDistributions>>),
    depth === 'full'
      ? buildTimeSeriesFromSql({
          sql: `SELECT updated_at FROM (${cohortBaseSql(where)}) t`,
          params,
          bucketTrunc,
          from,
          to,
        })
      : Promise.resolve([] as Awaited<ReturnType<typeof buildTimeSeriesFromSql>>),
    queryGradeOverviewAggregates(where, params, depth === 'overview'),
    depth === 'full'
      ? fetchHqGradeSidaExportByBases(filters)
      : Promise.resolve([] as HqGradeSidaExportBaseRow[]),
  ]);

  const mapped = mapGradeSummaryCore(aggregates, sidaExportByBase);
  const { window, filters: filterSnapshot } = gradeWindowAndFilters(filters, bucketTrunc);
  const provinceMap = buildProvinceMapFromTerritoryRows(byProvince);

  return {
    flowKey: GRADE_SUBMISSION_FLOW_KEY,
    flowTitleFa: INTERNSHIP_PUBLISHED_FLOW_LABELS[GRADE_SUBMISSION_FLOW_KEY] || 'ثبت نمره و گواهینامه',
    generatedAt: new Date().toISOString(),
    window,
    filters: filterSnapshot,
    ...mapped,
    locationScopeBreakdown: distributions
      .filter((d) => d.dimension === 'locationScope')
      .reduce((m: Record<string, number>, d) => {
        m[d.key] = d.count;
        return m;
      }, {}),
    geoBreakdown: {
      byProvince: byProvince.map((r) => ({ name: r.provincePath, count: r.total })),
      byRegion: byRegion.map((r) => ({ name: r.regionPath ?? 'نامشخص', count: r.total })),
    },
    meta: {
      notesFa: [...GRADE_META_NOTES_FA],
    },
    byProvince,
    byRegion,
    bySchool,
    provinceMap,
    distributions,
    timeBuckets,
    sections: [...GRADE_FLOW_SECTIONS],
    samples: [],
    timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
  };
}
