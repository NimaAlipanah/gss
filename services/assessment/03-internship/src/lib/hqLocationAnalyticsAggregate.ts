/**
 * تجمیع گزارش تحلیلی ثبت محل کارورزی — از internship.location_registrations
 */
import { query } from '../db/index.js';
import {
  LR_ANALYTICS_COHORT_BASE,
  SQL_LR_ACADEMIC_YEAR_KEY,
  SQL_LR_ACTIVITY_FIELD_KEY,
  SQL_LR_ANALYTICS_FROM,
  SQL_LR_APPROVAL_PATH_BUCKET,
  SQL_LR_GENDER_BUCKET,
  SQL_LR_GRADE_BUCKET,
  SQL_LR_IS_APPROVED,
  SQL_LR_IS_MANAGER_ASSIGNED,
  SQL_LR_IS_REJECTED,
  SQL_LR_IS_RETURNED,
  SQL_LR_IS_SUBMITTED_PENDING,
  SQL_LR_LOCATION_SCOPE_BUCKET_FORM,
  SQL_LR_MAJOR_KEY,
  SQL_LR_ORG_TYPE_BUCKET,
  SQL_LR_PERIOD_TYPE_BUCKET_FORM,
  SQL_LR_PROVINCE_PATH,
  SQL_LR_REGION_PATH,
  SQL_LR_SCHOOL_KEY,
} from './hqLocationAnalyticsQuery.js';
import {
  bucketStartExprTehran,
  buildTehranTimestampRangeSql,
  maxTimeBucketsForRange,
} from './hqInternshipAnalyticsTime.js';
import { buildSessionAndDrillTerritorySql } from './internshipTerritoryReportAccess.js';

function bucketFI(bucketExpr: string, name: string): string {
  return `COUNT(*) FILTER (WHERE ${bucketExpr})::int AS ${name},
        COUNT(*) FILTER (WHERE (${bucketExpr}) AND is_approved)::int AS ${name}_approved,
        COUNT(*) FILTER (WHERE (${bucketExpr}) AND is_rejected)::int AS ${name}_rejected`;
}

function buildOptionalFilterSql(
  academicYear: string | null | undefined,
  locationScope: string | null | undefined,
  orgType: string | null | undefined,
  grade: string | null | undefined,
  assignedByManager: boolean | null | undefined,
  periodType: string | null | undefined,
  studentGender: string | null | undefined,
  majorId: string | null | undefined,
  activityField: string | null | undefined,
  approvalPath: string | null | undefined,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const parts: string[] = [];
  const params: unknown[] = [];
  let p = paramStart;

  if (academicYear) {
    parts.push(`BTRIM(${SQL_LR_ACADEMIC_YEAR_KEY}) = $${p}`);
    params.push(academicYear);
    p += 1;
  }
  if (locationScope === 'inside_school' || locationScope === 'outside_school') {
    const bucket = locationScope === 'inside_school' ? 'INSIDE' : 'OUTSIDE';
    parts.push(`(${SQL_LR_LOCATION_SCOPE_BUCKET_FORM}) = $${p}`);
    params.push(bucket);
    p += 1;
  }
  if (orgType === 'private' || orgType === 'governmental') {
    parts.push(`(${SQL_LR_ORG_TYPE_BUCKET}) = $${p}`);
    params.push(orgType);
    p += 1;
  }
  if (grade === '10' || grade === '11' || grade === '12') {
    parts.push(`(${SQL_LR_GRADE_BUCKET}) = $${p}`);
    params.push(grade);
    p += 1;
  }
  if (assignedByManager === true) {
    parts.push(`(${SQL_LR_IS_MANAGER_ASSIGNED})`);
  } else if (assignedByManager === false) {
    parts.push(`NOT (${SQL_LR_IS_MANAGER_ASSIGNED})`);
  }
  if (periodType === 'summer' || periodType === 'during_year') {
    parts.push(`(${SQL_LR_PERIOD_TYPE_BUCKET_FORM}) = $${p}`);
    params.push(periodType === 'summer' ? 'SUMMER' : 'DURING_YEAR');
    p += 1;
  }
  if (studentGender === 'male' || studentGender === 'female' || studentGender === 'both') {
    parts.push(`(${SQL_LR_GENDER_BUCKET}) = $${p}`);
    params.push(studentGender === 'male' ? 'MALE' : studentGender === 'female' ? 'FEMALE' : 'BOTH');
    p += 1;
  }
  if (majorId) {
    parts.push(`BTRIM(COALESCE(lr.form_data->>'major', '')) = $${p}`);
    params.push(majorId);
    p += 1;
  }
  if (activityField) {
    parts.push(`BTRIM(COALESCE(lr.form_data->>'activityField', '')) = $${p}`);
    params.push(activityField);
    p += 1;
  }
  if (approvalPath === 'inside_school' || approvalPath === 'outside_school') {
    const bucket = approvalPath === 'inside_school' ? 'INSIDE' : 'OUTSIDE';
    parts.push(`(${SQL_LR_APPROVAL_PATH_BUCKET}) = $${p}`);
    params.push(bucket);
    p += 1;
  }

  return {
    sql: parts.length ? ` AND ${parts.join(' AND ')}` : '',
    params,
    nextParam: p,
  };
}

const COHORT_COLUMN_SELECT = `
        lr.status,
        lr.assigned_by_manager,
        ${SQL_LR_PROVINCE_PATH} AS province_path,
        ${SQL_LR_REGION_PATH} AS region_path,
        ${SQL_LR_SCHOOL_KEY} AS school_key,
        ${SQL_LR_GRADE_BUCKET} AS grade_bucket,
        ${SQL_LR_LOCATION_SCOPE_BUCKET_FORM} AS location_bucket,
        ${SQL_LR_ORG_TYPE_BUCKET} AS org_type_bucket,
        ${SQL_LR_ACADEMIC_YEAR_KEY} AS academic_year_key,
        ${SQL_LR_PERIOD_TYPE_BUCKET_FORM} AS period_bucket,
        ${SQL_LR_GENDER_BUCKET} AS gender_bucket,
        ${SQL_LR_MAJOR_KEY} AS major_key,
        ${SQL_LR_ACTIVITY_FIELD_KEY} AS activity_field_key,
        ${SQL_LR_APPROVAL_PATH_BUCKET} AS approval_path_bucket,
        (${SQL_LR_IS_APPROVED}) AS is_approved,
        (${SQL_LR_IS_REJECTED}) AS is_rejected,
        (${SQL_LR_IS_RETURNED}) AS is_returned,
        (${SQL_LR_IS_SUBMITTED_PENDING}) AS is_submitted_pending,
        (${SQL_LR_IS_MANAGER_ASSIGNED}) AS is_manager_assigned,
        COALESCE(lr.updated_at, lr.created_at) AS activity_at`;

const COHORT_SUMMARY_SELECT = `
  COUNT(*)::int AS cohort_total,
  COUNT(*) FILTER (WHERE is_approved)::int AS approved,
  COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
  COUNT(*) FILTER (WHERE is_returned)::int AS returned,
  COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending,
  COUNT(*) FILTER (WHERE is_manager_assigned)::int AS manager_assigned,
  COUNT(*) FILTER (WHERE NOT is_manager_assigned)::int AS student_self,
  COUNT(*) FILTER (WHERE grade_bucket = '10')::int AS grade_10,
  COUNT(*) FILTER (WHERE grade_bucket = '11')::int AS grade_11,
  COUNT(*) FILTER (WHERE grade_bucket = '12')::int AS grade_12,
  COUNT(*) FILTER (WHERE grade_bucket = 'OTHER')::int AS grade_other,
  COUNT(*) FILTER (WHERE location_bucket = 'INSIDE')::int AS loc_inside,
  COUNT(*) FILTER (WHERE location_bucket = 'OUTSIDE')::int AS loc_outside,
  COUNT(*) FILTER (WHERE location_bucket = 'UNKNOWN')::int AS loc_unknown,
  COUNT(*) FILTER (WHERE org_type_bucket = 'private')::int AS org_private,
  COUNT(*) FILTER (WHERE org_type_bucket = 'governmental')::int AS org_governmental,
  COUNT(*) FILTER (WHERE org_type_bucket = 'UNKNOWN')::int AS org_unknown,
  COUNT(*) FILTER (WHERE period_bucket = 'SUMMER')::int AS period_summer,
  COUNT(*) FILTER (WHERE period_bucket = 'DURING_YEAR')::int AS period_during_year,
  COUNT(*) FILTER (WHERE period_bucket = 'UNKNOWN')::int AS period_unknown,
  COUNT(*) FILTER (WHERE gender_bucket = 'MALE')::int AS gender_male,
  COUNT(*) FILTER (WHERE gender_bucket = 'FEMALE')::int AS gender_female,
  COUNT(*) FILTER (WHERE gender_bucket = 'BOTH')::int AS gender_both,
  COUNT(*) FILTER (WHERE gender_bucket = 'UNKNOWN')::int AS gender_unknown,
  COUNT(*) FILTER (WHERE approval_path_bucket = 'INSIDE')::int AS approval_inside,
  COUNT(*) FILTER (WHERE approval_path_bucket = 'OUTSIDE')::int AS approval_outside,
  COUNT(*) FILTER (WHERE approval_path_bucket = 'UNKNOWN')::int AS approval_unknown,
  COUNT(*)::int AS registrations_total`;

const TERRITORY_LEVEL_SELECT = `
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_returned)::int AS returned,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending,
        COUNT(*) FILTER (WHERE is_manager_assigned)::int AS manager_assigned`;

function cohortProvinceSelect(): string {
  return `
    COUNT(*)::int AS n,
    COUNT(*) FILTER (WHERE is_approved)::int AS approved,
    COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
    COUNT(*) FILTER (WHERE is_returned)::int AS returned,
    COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending,
    COUNT(*) FILTER (WHERE is_manager_assigned)::int AS manager_assigned,
    ${bucketFI(`grade_bucket = '11'`, 'grade_11')},
    ${bucketFI(`grade_bucket = '12'`, 'grade_12')}`;
}

function cohortProvinceByGradeSelect(): string {
  return `
    COUNT(*)::int AS n,
    COUNT(*) FILTER (WHERE is_approved)::int AS approved,
    COUNT(*) FILTER (WHERE is_rejected)::int AS rejected`;
}

export type HqLocationReportAggregateParams = {
  from: string | null;
  to: string | null;
  bucketTrunc: 'day' | 'week' | 'month';
  territoryOrgPrefix?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
  orgType?: string | null;
  grade?: string | null;
  assignedByManager?: boolean | null;
  periodType?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  activityField?: string | null;
  approvalPath?: string | null;
};

export type HqLocationAggregateScope =
  | 'full'
  | 'overview_summary'
  | 'overview_summary_majors'
  | 'overview_with_provinces'
  | 'overview_with_provinces_majors';

export type HqLocationReportAggregateOptions = {
  scope?: HqLocationAggregateScope;
};

export type HqLocationAnalyticsCohortFilter = Omit<HqLocationReportAggregateParams, 'bucketTrunc'> & {
  provinceOrgPath?: string | null;
};

export type HqLocationTerritoryBreakdownLevel = 'region' | 'school';

export type HqLocationTerritoryBreakdownParams = HqLocationAnalyticsCohortFilter & {
  level: HqLocationTerritoryBreakdownLevel;
  parentOrgPath: string;
};

export type HqLocationReportAggregateRaw = {
  summary: Record<string, number>;
  totalAll: number;
  provinces: Array<Record<string, number | string>>;
  provincesByGrade: Array<Record<string, number | string>>;
  orgTypes: Array<Record<string, number | string>>;
  academicYears: Array<Record<string, number | string>>;
  majors: Array<Record<string, number | string>>;
  activityFields: Array<Record<string, number | string>>;
  timeBuckets: Array<{ bucket_start: string; n: number }>;
};

function buildLocationCohortBinding(input: HqLocationAnalyticsCohortFilter): {
  cohortFrom: string;
  cohortWhere: string;
  bindParams: unknown[];
} {
  const range = buildTehranTimestampRangeSql('COALESCE(lr.updated_at, lr.created_at)', input.from, input.to, 1);
  const opt = buildOptionalFilterSql(
    input.academicYear,
    input.locationScope,
    input.orgType,
    input.grade,
    input.assignedByManager ?? null,
    input.periodType,
    input.studentGender,
    input.majorId,
    input.activityField,
    input.approvalPath,
    range.params.length + 1,
  );
  const terr = buildSessionAndDrillTerritorySql(
    SQL_LR_SCHOOL_KEY,
    {
      territoryOrgPrefix: input.territoryOrgPrefix,
      provinceOrgPath: input.provinceOrgPath,
    },
    range.params.length + opt.params.length + 1,
  );
  return {
    cohortFrom: SQL_LR_ANALYTICS_FROM,
    cohortWhere: `${LR_ANALYTICS_COHORT_BASE}${range.sql}${opt.sql}${terr.sql}`,
    bindParams: [...range.params, ...opt.params, ...terr.params],
  };
}

export async function fetchDistinctLocationCohortSchoolPaths(
  input: HqLocationAnalyticsCohortFilter,
): Promise<string[]> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding({
    ...input,
  });
  const sql = `
    SELECT DISTINCT BTRIM(lr.school_org_path) AS school_path
    FROM ${cohortFrom}
    WHERE ${cohortWhere}
      AND BTRIM(lr.school_org_path) <> ''
      AND BTRIM(lr.school_org_path) <> 'نامشخص'
  `;
  const result = await query<{ school_path: string }>(sql, bindParams);
  return result.rows.map((r) => String(r.school_path ?? '').trim()).filter(Boolean);
}

async function queryLocationTerritoryRows(
  input: HqLocationAnalyticsCohortFilter & {
    level: HqLocationTerritoryBreakdownLevel;
    parentOrgPath?: string;
    limit?: number | null;
  },
): Promise<Array<Record<string, number | string>>> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const pathSource = input.level === 'region' ? SQL_LR_REGION_PATH : SQL_LR_SCHOOL_KEY;
  const pathAlias = input.level === 'region' ? 'region_path' : 'school_key';
  const params = [...bindParams];
  const parentPath = String(input.parentOrgPath ?? '').trim();

  let cohortFilterSql = `AND ${pathSource} IS NOT NULL`;
  if (input.level === 'school') {
    cohortFilterSql += ` AND ${pathSource} <> 'نامشخص'`;
  }
  if (parentPath) {
    const parentParamIdx = params.length + 1;
    cohortFilterSql += ` AND ${pathSource} LIKE ($${parentParamIdx}::text || '%') AND ${pathSource} <> $${parentParamIdx}::text`;
    params.push(parentPath);
  }

  const limitSql = input.limit == null ? '' : ` LIMIT ${Math.max(1, input.limit)}`;

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
        ${cohortFilterSql}
    )
    SELECT
      ${pathAlias},
      ${TERRITORY_LEVEL_SELECT}
    FROM cohort
    GROUP BY ${pathAlias}
    ORDER BY n DESC
    ${limitSql}
  `;

  const result = await query<Record<string, number | string>>(sql, params);
  return result.rows;
}

export async function fetchHqLocationTerritoryBreakdown(
  input: HqLocationTerritoryBreakdownParams,
): Promise<Array<Record<string, number | string>>> {
  const parentPath = String(input.parentOrgPath ?? '').trim();
  if (!parentPath) return [];
  return queryLocationTerritoryRows({ ...input, parentOrgPath: parentPath, limit: null });
}

export async function fetchHqLocationTimeSeriesBuckets(
  input: HqLocationAnalyticsCohortFilter & { bucketTrunc: 'day' | 'week' | 'month' },
): Promise<Array<{ bucket_start: string; n: number }>> {
  const { bucketTrunc } = input;
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const bucketExpr = bucketStartExprTehran(bucketTrunc, 'activity_at');
  const timeBucketLimit = maxTimeBucketsForRange(input.from, input.to, bucketTrunc);

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT COALESCE(lr.updated_at, lr.created_at) AS activity_at
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    )
    SELECT (${bucketExpr}) AS bucket_start, COUNT(*)::int AS n
    FROM cohort
    GROUP BY 1
    ORDER BY 1 ASC
    LIMIT ${timeBucketLimit}
  `;

  const result = await query<{ bucket_start: string | Date; n: number }>(sql, bindParams);
  return result.rows.map((b) => ({
    bucket_start: typeof b.bucket_start === 'string' ? b.bucket_start : new Date(b.bucket_start).toISOString(),
    n: b.n,
  }));
}

export async function fetchHqLocationNationwideTerritoryExport(
  input: HqLocationAnalyticsCohortFilter,
): Promise<{
  regions: Array<Record<string, number | string>>;
  schools: Array<Record<string, number | string>>;
}> {
  const [regions, schools] = await Promise.all([
    queryLocationTerritoryRows({ ...input, level: 'region', limit: null }),
    queryLocationTerritoryRows({ ...input, level: 'school', limit: null }),
  ]);
  return { regions, schools };
}

/** همهٔ مناطق و مدارس در یک اسکن cohort (GROUPING SETS) — هم‌خروجی با `fetchHqLocationNationwideTerritoryExport`. */
export async function fetchHqLocationRegionSchoolBreakdown(
  input: HqLocationAnalyticsCohortFilter,
): Promise<{
  regions: Array<Record<string, number | string>>;
  schools: Array<Record<string, number | string>>;
}> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    )
    SELECT
      (GROUPING(region_path) = 0) AS is_region,
      region_path,
      school_key,
      ${TERRITORY_LEVEL_SELECT}
    FROM cohort
    GROUP BY GROUPING SETS ((region_path), (school_key))
    ORDER BY n DESC
  `;
  const result = await query<Record<string, unknown>>(sql, bindParams);
  const regions: Array<Record<string, number | string>> = [];
  const schools: Array<Record<string, number | string>> = [];
  for (const row of result.rows) {
    const { is_region: isRegion, region_path: regionPath, school_key: schoolKey, ...counts } = row;
    if (isRegion) {
      if (regionPath == null) continue;
      regions.push({ region_path: String(regionPath), ...(counts as Record<string, number>) });
    } else {
      if (schoolKey == null || schoolKey === 'نامشخص') continue;
      schools.push({ school_key: String(schoolKey), ...(counts as Record<string, number>) });
    }
  }
  return { regions, schools };
}

/** فقط summary — سبک‌ترین اسکن برای KPI / مشارکت */
export async function fetchHqLocationSummaryAggregate(
  input: HqLocationAnalyticsCohortFilter,
): Promise<{ summary: Record<string, number>; totalAll: number }> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    ),
    summary_row AS (
      SELECT ${COHORT_SUMMARY_SELECT}
      FROM cohort
    )
    SELECT
      (SELECT to_jsonb(summary_row.*) FROM summary_row) AS summary,
      (SELECT COUNT(*)::int FROM cohort) AS total_all
  `;
  const row = (
    await query<{ summary: Record<string, number> | null; total_all: number }>(sql, bindParams)
  ).rows[0];
  if (!row?.summary) throw new Error('location analytics summary returned empty');
  return { summary: row.summary, totalAll: row.total_all ?? 0 };
}

/** توزیع‌های کم‌کاردینالیتی (سال تحصیلی / نوع سازمان) */
export async function fetchHqLocationDistributionsAggregate(
  input: HqLocationAnalyticsCohortFilter,
): Promise<{
  orgTypes: Array<Record<string, number | string>>;
  academicYears: Array<Record<string, number | string>>;
}> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_LR_ORG_TYPE_BUCKET} AS org_type_bucket,
        ${SQL_LR_ACADEMIC_YEAR_KEY} AS academic_year_key,
        (${SQL_LR_IS_APPROVED}) AS is_approved,
        (${SQL_LR_IS_REJECTED}) AS is_rejected,
        (${SQL_LR_IS_SUBMITTED_PENDING}) AS is_submitted_pending
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    ),
    org_type_rows AS (
      SELECT
        org_type_bucket,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending
      FROM cohort
      GROUP BY org_type_bucket
      ORDER BY n DESC
    ),
    academic_year_rows AS (
      SELECT
        academic_year_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected
      FROM cohort
      WHERE academic_year_key <> 'نامشخص'
      GROUP BY academic_year_key
      ORDER BY academic_year_key DESC
      LIMIT 12
    )
    SELECT
      (SELECT COALESCE(json_agg(org_type_rows.*), '[]'::json) FROM org_type_rows) AS org_types,
      (SELECT COALESCE(json_agg(academic_year_rows.*), '[]'::json) FROM academic_year_rows) AS academic_years
  `;
  const row = (
    await query<{
      org_types: Array<Record<string, number | string>> | null;
      academic_years: Array<Record<string, number | string>> | null;
    }>(sql, bindParams)
  ).rows[0];
  return {
    orgTypes: row?.org_types ?? [],
    academicYears: row?.academic_years ?? [],
  };
}

/** استان‌ها برای نقشه / نمودار / ریشهٔ دریل‌داون */
export async function fetchHqLocationProvincesAggregate(
  input: HqLocationAnalyticsCohortFilter,
): Promise<{
  provinces: Array<Record<string, number | string>>;
  provincesByGrade: Array<Record<string, number | string>>;
}> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_LR_PROVINCE_PATH} AS province_path,
        ${SQL_LR_GRADE_BUCKET} AS grade_bucket,
        (${SQL_LR_IS_APPROVED}) AS is_approved,
        (${SQL_LR_IS_REJECTED}) AS is_rejected,
        (${SQL_LR_IS_RETURNED}) AS is_returned,
        (${SQL_LR_IS_SUBMITTED_PENDING}) AS is_submitted_pending,
        (${SQL_LR_IS_MANAGER_ASSIGNED}) AS is_manager_assigned
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    ),
    province_rows AS (
      SELECT province_path, ${cohortProvinceSelect()}
      FROM cohort
      GROUP BY province_path
      ORDER BY n DESC
      LIMIT 64
    ),
    province_grade_rows AS (
      SELECT province_path, grade_bucket AS grade, ${cohortProvinceByGradeSelect()}
      FROM cohort
      WHERE grade_bucket IN ('11', '12')
      GROUP BY province_path, grade_bucket
    )
    SELECT
      (SELECT COALESCE(json_agg(province_rows.*), '[]'::json) FROM province_rows) AS provinces,
      (SELECT COALESCE(json_agg(province_grade_rows.*), '[]'::json) FROM province_grade_rows) AS provinces_by_grade
  `;
  const row = (
    await query<{
      provinces: Array<Record<string, number | string>> | null;
      provinces_by_grade: Array<Record<string, number | string>> | null;
    }>(sql, bindParams)
  ).rows[0];
  return {
    provinces: row?.provinces ?? [],
    provincesByGrade: row?.provinces_by_grade ?? [],
  };
}

export type HqLocationDetailsKind = 'majors' | 'activityFields';

/** جزئیات پرجمعیت با لیمیت + totalCount */
export async function fetchHqLocationDetailsAggregate(
  input: HqLocationAnalyticsCohortFilter & {
    kind: HqLocationDetailsKind;
    limit: number | null;
  },
): Promise<{ rows: Array<Record<string, number | string>>; totalCount: number }> {
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding(input);
  const isMajors = input.kind === 'majors';
  const keyExpr = isMajors ? SQL_LR_MAJOR_KEY : SQL_LR_ACTIVITY_FIELD_KEY;
  const keyAlias = isMajors ? 'major_key' : 'activity_field_key';
  const unknownFilter = isMajors
    ? `WHERE major_key <> 'UNKNOWN'`
    : `WHERE activity_field_key <> 'نامشخص'`;
  const limit =
    input.limit == null || input.limit <= 0 ? null : Math.min(500, Math.max(1, Math.floor(input.limit)));
  const limitSql = limit == null ? '' : ` LIMIT ${limit}`;

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${keyExpr} AS ${keyAlias},
        (${SQL_LR_IS_APPROVED}) AS is_approved,
        (${SQL_LR_IS_REJECTED}) AS is_rejected,
        (${SQL_LR_IS_SUBMITTED_PENDING}) AS is_submitted_pending
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    ),
    grouped AS (
      SELECT
        ${keyAlias},
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending
      FROM cohort
      ${unknownFilter}
      GROUP BY ${keyAlias}
    ),
    ordered AS (
      SELECT * FROM grouped
      ORDER BY n DESC
      ${limitSql}
    )
    SELECT
      (SELECT COUNT(*)::int FROM grouped) AS total_count,
      (SELECT COALESCE(json_agg(ordered.*), '[]'::json) FROM ordered) AS rows
  `;
  const row = (
    await query<{
      total_count: number;
      rows: Array<Record<string, number | string>> | null;
    }>(sql, bindParams)
  ).rows[0];
  return {
    rows: row?.rows ?? [],
    totalCount: numSafe(row?.total_count),
  };
}

function numSafe(v: unknown): number {
  return Number(v) || 0;
}

export async function fetchHqLocationReportAggregates(
  input: HqLocationReportAggregateParams,
  options: HqLocationReportAggregateOptions = {},
): Promise<HqLocationReportAggregateRaw> {
  const scope = options.scope || 'full';
  const { from, to, bucketTrunc, territoryOrgPrefix, academicYear, locationScope, orgType, grade, assignedByManager, periodType, studentGender, majorId, activityField, approvalPath } =
    input;
  const { cohortFrom, cohortWhere, bindParams } = buildLocationCohortBinding({
    from,
    to,
    territoryOrgPrefix,
    academicYear,
    locationScope,
    orgType,
    grade,
    assignedByManager,
    periodType,
    studentGender,
    majorId,
    activityField,
    approvalPath,
  });
  const bucketExpr = bucketStartExprTehran(bucketTrunc, 'activity_at');
  const timeBucketLimit = maxTimeBucketsForRange(from, to, bucketTrunc);
  const wantProvinces =
    scope === 'full' || scope === 'overview_with_provinces' || scope === 'overview_with_provinces_majors';
  const wantMajors =
    scope === 'full' ||
    scope === 'overview_summary_majors' ||
    scope === 'overview_with_provinces_majors';
  const wantExtras = scope === 'full';

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM ${cohortFrom}
      WHERE ${cohortWhere}
    ),
    summary_row AS (
      SELECT ${COHORT_SUMMARY_SELECT}
      FROM cohort
    )
    ${
      wantProvinces
        ? `,
    province_rows AS (
      SELECT province_path, ${cohortProvinceSelect()}
      FROM cohort
      GROUP BY province_path
      ORDER BY n DESC
      LIMIT 64
    )`
        : ''
    }
    ${
      wantMajors
        ? `,
    major_rows AS (
      SELECT
        major_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending
      FROM cohort
      WHERE major_key <> 'UNKNOWN'
      GROUP BY major_key
      ORDER BY n DESC
      LIMIT 80
    )`
        : ''
    }
    ${
      wantExtras
        ? `,
    province_grade_rows AS (
      SELECT province_path, grade_bucket AS grade, ${cohortProvinceByGradeSelect()}
      FROM cohort
      WHERE grade_bucket IN ('11', '12')
      GROUP BY province_path, grade_bucket
    ),
    org_type_rows AS (
      SELECT
        org_type_bucket,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending
      FROM cohort
      GROUP BY org_type_bucket
      ORDER BY n DESC
    ),
    academic_year_rows AS (
      SELECT
        academic_year_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected
      FROM cohort
      WHERE academic_year_key <> 'نامشخص'
      GROUP BY academic_year_key
      ORDER BY academic_year_key DESC
      LIMIT 12
    ),
    activity_field_rows AS (
      SELECT
        activity_field_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_approved)::int AS approved,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_submitted_pending)::int AS submitted_pending
      FROM cohort
      WHERE activity_field_key <> 'نامشخص'
      GROUP BY activity_field_key
      ORDER BY n DESC
      LIMIT 16
    ),
    time_rows AS (
      SELECT (${bucketExpr}) AS bucket_start, COUNT(*)::int AS n
      FROM cohort
      GROUP BY 1
      ORDER BY 1 ASC
      LIMIT ${timeBucketLimit}
    )`
        : ''
    }
    SELECT
      (SELECT to_jsonb(summary_row.*) FROM summary_row) AS summary,
      (SELECT COUNT(*)::int FROM cohort) AS total_all,
      ${wantProvinces ? `(SELECT COALESCE(json_agg(province_rows.*), '[]'::json) FROM province_rows) AS provinces` : `'[]'::json AS provinces`},
      ${
        wantExtras
          ? `(SELECT COALESCE(json_agg(province_grade_rows.*), '[]'::json) FROM province_grade_rows) AS provinces_by_grade,
      (SELECT COALESCE(json_agg(org_type_rows.*), '[]'::json) FROM org_type_rows) AS org_types,
      (SELECT COALESCE(json_agg(academic_year_rows.*), '[]'::json) FROM academic_year_rows) AS academic_years`
          : `'[]'::json AS provinces_by_grade,
      '[]'::json AS org_types,
      '[]'::json AS academic_years`
      },
      ${wantMajors ? `(SELECT COALESCE(json_agg(major_rows.*), '[]'::json) FROM major_rows) AS majors` : `'[]'::json AS majors`},
      ${
        wantExtras
          ? `(SELECT COALESCE(json_agg(activity_field_rows.*), '[]'::json) FROM activity_field_rows) AS activity_fields,
      (SELECT COALESCE(json_agg(json_build_object(
        'bucket_start', bucket_start,
        'n', n
      ) ORDER BY bucket_start), '[]'::json) FROM time_rows) AS time_buckets`
          : `'[]'::json AS activity_fields,
      '[]'::json AS time_buckets`
      }
  `;

  const row = (
    await query<{
      summary: Record<string, number> | null;
      total_all: number;
      provinces: Array<Record<string, number | string>> | null;
      provinces_by_grade: Array<Record<string, number | string>> | null;
      org_types: Array<Record<string, number | string>> | null;
      academic_years: Array<Record<string, number | string>> | null;
      majors: Array<Record<string, number | string>> | null;
      activity_fields: Array<Record<string, number | string>> | null;
      time_buckets: Array<{ bucket_start: string | Date; n: number }> | null;
    }>(sql, bindParams)
  ).rows[0];

  if (!row?.summary) {
    throw new Error('location analytics aggregate returned empty summary');
  }

  return {
    summary: row.summary,
    totalAll: row.total_all ?? 0,
    provinces: row.provinces ?? [],
    provincesByGrade: row.provinces_by_grade ?? [],
    orgTypes: row.org_types ?? [],
    academicYears: row.academic_years ?? [],
    majors: row.majors ?? [],
    activityFields: row.activity_fields ?? [],
    timeBuckets: (row.time_buckets ?? []).map((b) => ({
      bucket_start: typeof b.bucket_start === 'string' ? b.bucket_start : new Date(b.bucket_start).toISOString(),
      n: b.n,
    })),
  };
}
