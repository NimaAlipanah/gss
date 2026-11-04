/**
 * تجمیع گزارش تحلیلی مجوز کارآموزی — از internship.permit_requests
 */
import { query } from '../db/index.js';
import {
  SQL_GRADE_BUCKET,
  SQL_IS_HQ_REVIEW,
  SQL_IS_IN_WORKFLOW,
  SQL_IS_ISSUED,
  SQL_IS_MANAGER_PENDING,
  SQL_IS_PROVINCE_REVIEW,
  SQL_IS_REGION_REVIEW,
  SQL_IS_REJECTED,
  SQL_GENDER_BUCKET,
  SQL_LOCATION_SCOPE_BUCKET,
  SQL_ACADEMIC_YEAR_KEY,
  SQL_COURSE_HOURS_NUM,
  SQL_MAJOR_BRANCH_BUCKET,
  SQL_MAJOR_BRANCH_KEY,
  SQL_MAJOR_BRANCH_LABEL,
  SQL_MAJOR_KEY,
  SQL_PERIOD_TYPE_BUCKET,
  SQL_PROVINCE_PATH,
  SQL_REGION_PATH,
  SQL_SCHOOL_KEY,
} from './hqInternshipAnalyticsQuery.js';
import {
  bucketStartExprTehran,
  buildTehranSubmittedAtRangeSql,
  maxTimeBucketsForRange,
} from './hqInternshipAnalyticsTime.js';
import { buildSessionAndDrillTerritorySql } from './internshipTerritoryReportAccess.js';

const COHORT_WHERE_BASE = `submitted_at IS NOT NULL AND ${SQL_SCHOOL_KEY} <> 'نامشخص'`;

function bucketFI(bucketExpr: string, name: string): string {
  return `COUNT(*) FILTER (WHERE ${bucketExpr})::int AS ${name},
        COUNT(*) FILTER (WHERE (${bucketExpr}) AND is_issued)::int AS ${name}_issued,
        COUNT(*) FILTER (WHERE (${bucketExpr}) AND is_rejected)::int AS ${name}_rejected`;
}

export type HqInternshipReportAggregateParams = {
  from: string | null;
  to: string | null;
  bucketTrunc: 'day' | 'week' | 'month';
  territoryOrgPrefix?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  schoolOrgPaths?: string[] | null;
};

/** full = صفحهٔ تخصصی مجوز؛ overview = فقط آنچه گزارش جامع/عملکردی لازم دارد */
export type HqInternshipAggregateScope = 'full' | 'overview_summary' | 'overview_with_provinces';

export type HqInternshipReportAggregateOptions = {
  scope?: HqInternshipAggregateScope;
};

export type HqInternshipReportAggregateRaw = {
  summary: Record<string, number>;
  totalAll: number;
  provinces: Array<Record<string, number | string>>;
  provincesByGrade: Array<Record<string, number | string>>;
  regions: Array<Record<string, number | string>>;
  schools: Array<Record<string, number | string>>;
  majors: Array<Record<string, number | string>>;
  branches: Array<Record<string, number | string>>;
  academicYears: Array<Record<string, number | string>>;
  timeBuckets: Array<{ bucket_start: string; n: number }>;
};

function buildOptionalFilterSql(
  academicYear: string | null | undefined,
  periodType: string | null | undefined,
  locationScope: string | null | undefined,
  studentGender: string | null | undefined,
  majorId: string | null | undefined,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const params: unknown[] = [];
  const parts: string[] = [];
  let p = paramStart;

  if (academicYear) {
    parts.push(`BTRIM(COALESCE(form_data->>'academicYear', '')) = $${p}`);
    params.push(academicYear);
    p += 1;
  }
  if (periodType === 'summer' || periodType === 'during_year') {
    parts.push(`BTRIM(COALESCE(period_type, form_data->>'periodType', '')) = $${p}`);
    params.push(periodType);
    p += 1;
  }
  if (locationScope === 'inside_school' || locationScope === 'outside_school') {
    parts.push(`BTRIM(COALESCE(location_scope, form_data->>'locationScope', '')) = $${p}`);
    params.push(locationScope);
    p += 1;
  }
  if (studentGender === 'male' || studentGender === 'female' || studentGender === 'both') {
    parts.push(`(${SQL_GENDER_BUCKET}) = $${p}`);
    params.push(studentGender === 'male' ? 'MALE' : studentGender === 'female' ? 'FEMALE' : 'BOTH');
    p += 1;
  }
  if (majorId) {
    parts.push(`BTRIM(COALESCE(form_data->>'major', '')) = $${p}`);
    params.push(majorId);
    p += 1;
  }

  return {
    sql: parts.length ? ` AND ${parts.join(' AND ')}` : '',
    params,
    nextParam: p,
  };
}

const COHORT_SUMMARY_SELECT = `
  COUNT(*)::int AS cohort_total,
  COUNT(*) FILTER (WHERE is_issued)::int AS issued,
  COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
  COUNT(*) FILTER (WHERE is_manager_pending)::int AS manager_pending,
  COUNT(*) FILTER (WHERE is_region_review)::int AS region_review,
  COUNT(*) FILTER (WHERE is_province_review)::int AS province_review,
  COUNT(*) FILTER (WHERE is_hq_review)::int AS hq_review,
  COUNT(*) FILTER (WHERE is_in_workflow AND NOT is_region_review AND NOT is_province_review AND NOT is_hq_review)::int AS workflow_other,
  COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow,
  COUNT(*) FILTER (WHERE grade_bucket = '10')::int AS grade_10,
  COUNT(*) FILTER (WHERE grade_bucket = '11')::int AS grade_11,
  COUNT(*) FILTER (WHERE grade_bucket = '12')::int AS grade_12,
  COUNT(*) FILTER (WHERE grade_bucket = 'OTHER')::int AS grade_other,
  COUNT(*) FILTER (WHERE major_branch = 'industry')::int AS branch_industry,
  COUNT(*) FILTER (WHERE major_branch = 'art')::int AS branch_art,
  COUNT(*) FILTER (WHERE major_branch = 'services')::int AS branch_services,
  COUNT(*) FILTER (WHERE major_branch = 'agriculture')::int AS branch_agriculture,
  COUNT(*) FILTER (WHERE major_branch = 'UNKNOWN')::int AS branch_unknown,
  COUNT(*) FILTER (WHERE period_bucket = 'SUMMER')::int AS period_summer,
  COUNT(*) FILTER (WHERE period_bucket = 'DURING_YEAR')::int AS period_during_year,
  COUNT(*) FILTER (WHERE period_bucket = 'UNKNOWN')::int AS period_unknown,
  COUNT(*) FILTER (WHERE location_bucket = 'INSIDE')::int AS loc_inside,
  COUNT(*) FILTER (WHERE location_bucket = 'OUTSIDE')::int AS loc_outside,
  COUNT(*) FILTER (WHERE location_bucket = 'UNKNOWN')::int AS loc_unknown,
  COUNT(*) FILTER (WHERE gender_bucket = 'MALE')::int AS gender_male,
  COUNT(*) FILTER (WHERE gender_bucket = 'FEMALE')::int AS gender_female,
  COUNT(*) FILTER (WHERE gender_bucket = 'BOTH')::int AS gender_both,
  COUNT(*) FILTER (WHERE gender_bucket = 'UNKNOWN')::int AS gender_unknown,
  COUNT(*)::int AS submitted_total,
  COALESCE(SUM(course_hours_num), 0)::numeric AS total_course_hours,
  COALESCE(AVG(course_hours_num) FILTER (WHERE course_hours_num IS NOT NULL), 0)::numeric AS avg_course_hours,
  COUNT(*) FILTER (WHERE course_hours_num IS NOT NULL)::int AS with_course_hours
`;

function cohortProvinceSelect(): string {
  return `
    COUNT(*)::int AS n,
    COUNT(*) FILTER (WHERE is_issued)::int AS issued,
    COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
    COUNT(*) FILTER (WHERE is_manager_pending)::int AS manager_pending,
    COUNT(*) FILTER (WHERE is_region_review)::int AS region_review,
    COUNT(*) FILTER (WHERE is_province_review)::int AS province_review,
    COUNT(*) FILTER (WHERE is_hq_review)::int AS hq_review,
    COUNT(*) FILTER (WHERE is_in_workflow AND NOT is_region_review AND NOT is_province_review AND NOT is_hq_review)::int AS workflow_other,
    COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow,
    ${bucketFI(`grade_bucket = '11'`, 'grade_11')},
    ${bucketFI(`grade_bucket = '12'`, 'grade_12')},
    ${bucketFI(`major_branch = 'industry'`, 'branch_industry')},
    ${bucketFI(`major_branch = 'art'`, 'branch_art')},
    ${bucketFI(`major_branch = 'services'`, 'branch_services')},
    ${bucketFI(`major_branch = 'agriculture'`, 'branch_agriculture')}
  `;
}

function cohortProvinceByGradeSelect(): string {
  return `
    COUNT(*)::int AS n,
    COUNT(*) FILTER (WHERE is_issued)::int AS issued,
    COUNT(*) FILTER (WHERE is_rejected)::int AS rejected
  `;
}

const COHORT_COLUMN_SELECT = `
        status,
        current_node,
        tracking_code,
        issued_at,
        submitted_at,
        ${SQL_PROVINCE_PATH} AS province_path,
        ${SQL_REGION_PATH} AS region_path,
        ${SQL_SCHOOL_KEY} AS school_key,
        ${SQL_GRADE_BUCKET} AS grade_bucket,
        ${SQL_MAJOR_BRANCH_BUCKET} AS major_branch,
        ${SQL_MAJOR_BRANCH_KEY} AS branch_key,
        ${SQL_MAJOR_BRANCH_LABEL} AS branch_label,
        ${SQL_MAJOR_KEY} AS major_key,
        ${SQL_ACADEMIC_YEAR_KEY} AS academic_year_key,
        ${SQL_COURSE_HOURS_NUM} AS course_hours_num,
        ${SQL_PERIOD_TYPE_BUCKET} AS period_bucket,
        ${SQL_LOCATION_SCOPE_BUCKET} AS location_bucket,
        ${SQL_GENDER_BUCKET} AS gender_bucket,
        (${SQL_IS_ISSUED}) AS is_issued,
        (${SQL_IS_REJECTED}) AS is_rejected,
        (${SQL_IS_MANAGER_PENDING}) AS is_manager_pending,
        (${SQL_IS_REGION_REVIEW}) AS is_region_review,
        (${SQL_IS_PROVINCE_REVIEW}) AS is_province_review,
        (${SQL_IS_HQ_REVIEW}) AS is_hq_review,
        (${SQL_IS_IN_WORKFLOW}) AS is_in_workflow`;

const TERRITORY_LEVEL_SELECT = `
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_manager_pending)::int AS manager_pending,
        COUNT(*) FILTER (WHERE is_region_review)::int AS region_review,
        COUNT(*) FILTER (WHERE is_province_review)::int AS province_review,
        COUNT(*) FILTER (WHERE is_hq_review)::int AS hq_review,
        COUNT(*) FILTER (WHERE is_in_workflow AND NOT is_region_review AND NOT is_province_review AND NOT is_hq_review)::int AS workflow_other,
        COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow`;

export type HqInternshipAnalyticsCohortFilter = {
  from: string | null;
  to: string | null;
  territoryOrgPrefix?: string | null;
  /** فیلتر UI استان — محدود کردن خروجی اکسل منطقه/مدرسه به یک استان */
  provinceOrgPath?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  /**
   * محدودیت مدارس (پس از استنتاج جنسیت نوع مدرسه از base-entity).
   * اگر آرایهٔ خالی باشد → هیچ ردیفی؛ اگر undefined باشد اعمال نمی‌شود.
   */
  schoolOrgPaths?: string[] | null;
};

function buildInternshipCohortBinding(input: HqInternshipAnalyticsCohortFilter): {
  cohortWhere: string;
  bindParams: unknown[];
} {
  const range = buildTehranSubmittedAtRangeSql(input.from, input.to, 1);
  /** وقتی schoolOrgPaths ست شده، فیلتر form_data جنسیت اعمال نمی‌شود (داده خالی است). */
  const genderForSql = input.schoolOrgPaths != null ? null : input.studentGender;
  const opt = buildOptionalFilterSql(
    input.academicYear,
    input.periodType,
    input.locationScope,
    genderForSql,
    input.majorId,
    range.params.length + 1,
  );
  const terr = buildSessionAndDrillTerritorySql(
    SQL_SCHOOL_KEY,
    {
      territoryOrgPrefix: input.territoryOrgPrefix,
      provinceOrgPath: input.provinceOrgPath,
    },
    range.params.length + opt.params.length + 1,
  );
  const bindParams: unknown[] = [...range.params, ...opt.params, ...terr.params];
  let schoolSql = '';
  if (input.schoolOrgPaths != null) {
    const paths = [...new Set(input.schoolOrgPaths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    if (!paths.length) {
      schoolSql = ' AND FALSE';
    } else {
      const idx = bindParams.length + 1;
      schoolSql = ` AND ${SQL_SCHOOL_KEY} = ANY($${idx}::text[])`;
      bindParams.push(paths);
    }
  }
  return {
    cohortWhere: `${COHORT_WHERE_BASE}${range.sql}${opt.sql}${terr.sql}${schoolSql}`,
    bindParams,
  };
}

export type HqInternshipTerritoryBreakdownLevel = 'region' | 'school';

export type HqInternshipTerritoryBreakdownParams = HqInternshipAnalyticsCohortFilter & {
  level: HqInternshipTerritoryBreakdownLevel;
  /** مسیر استان (level=region) یا منطقه (level=school) */
  parentOrgPath: string;
};

async function queryInternshipTerritoryRows(
  input: HqInternshipAnalyticsCohortFilter & {
    level: HqInternshipTerritoryBreakdownLevel;
    parentOrgPath?: string;
    limit?: number | null;
  },
): Promise<Array<Record<string, number | string>>> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const pathSource = input.level === 'region' ? SQL_REGION_PATH : SQL_SCHOOL_KEY;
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
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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

/** drill-down منطقه/مدرسه — lazy (UI یا اکسل جزئی). */
export async function fetchHqInternshipTerritoryBreakdown(
  input: HqInternshipTerritoryBreakdownParams,
): Promise<Array<Record<string, number | string>>> {
  const parentPath = String(input.parentOrgPath ?? '').trim();
  if (!parentPath) return [];
  return queryInternshipTerritoryRows({ ...input, parentOrgPath: parentPath, limit: null });
}

export type HqInternshipTimeSeriesParams = HqInternshipAnalyticsCohortFilter & {
  bucketTrunc: 'day' | 'week' | 'month';
};

/** سری زمانی درخواست مجوز — با فیلتر اختیاری استان (سبک، بدون تجمیع کامل گزارش). */
export async function fetchHqInternshipTimeSeriesBuckets(
  input: HqInternshipTimeSeriesParams,
): Promise<Array<{ bucket_start: string; n: number }>> {
  const { bucketTrunc } = input;
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const bucketExpr = bucketStartExprTehran(bucketTrunc);
  const timeBucketLimit = maxTimeBucketsForRange(input.from, input.to, bucketTrunc);

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT submitted_at
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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

/** همهٔ مناطق و مدارس برای خروجی اکسل سراسری. */
export async function fetchHqInternshipNationwideTerritoryExport(
  input: HqInternshipAnalyticsCohortFilter,
): Promise<{
  regions: Array<Record<string, number | string>>;
  schools: Array<Record<string, number | string>>;
}> {
  const [regions, schools] = await Promise.all([
    queryInternshipTerritoryRows({ ...input, level: 'region', limit: null }),
    queryInternshipTerritoryRows({ ...input, level: 'school', limit: null }),
  ]);
  return { regions, schools };
}

/** همهٔ مناطق و مدارس در یک اسکن cohort (GROUPING SETS) — هم‌خروجی با `fetchHqInternshipNationwideTerritoryExport`. */
export async function fetchHqInternshipRegionSchoolBreakdown(
  input: HqInternshipAnalyticsCohortFilter,
): Promise<{
  regions: Array<Record<string, number | string>>;
  schools: Array<Record<string, number | string>>;
}> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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

/** شمارش درخواست مجوز به تفکیک مسیر مدرسه — برای استنتاج جنسیت نوع مدرسه */
export async function fetchHqInternshipSchoolPathCounts(
  input: Omit<HqInternshipAnalyticsCohortFilter, 'studentGender' | 'schoolOrgPaths'>,
): Promise<Array<{ schoolPath: string; n: number }>> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding({
    ...input,
    studentGender: null,
    schoolOrgPaths: null,
  });
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${SQL_SCHOOL_KEY} AS school_key
      FROM internship.permit_requests pr
      WHERE ${cohortWhere}
    )
    SELECT school_key AS school_path, COUNT(*)::int AS n
    FROM cohort
    WHERE school_key IS NOT NULL AND school_key <> 'نامشخص'
    GROUP BY school_key
    ORDER BY n DESC
  `;
  const result = await query<{ school_path: string; n: number }>(sql, bindParams);
  return result.rows.map((r) => ({ schoolPath: String(r.school_path), n: Number(r.n) || 0 }));
}

/** خلاصهٔ سبک برای KPI */
export async function fetchHqInternshipSummaryAggregate(
  input: HqInternshipAnalyticsCohortFilter,
): Promise<{ summary: Record<string, number>; totalAll: number }> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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
  if (!row?.summary) throw new Error('permit analytics summary returned empty');
  return { summary: row.summary, totalAll: row.total_all ?? 0 };
}

/** توزیع کم‌کاردینالیتی — سال تحصیلی */
export async function fetchHqInternshipDistributionsAggregate(
  input: HqInternshipAnalyticsCohortFilter,
): Promise<{ academicYears: Array<Record<string, number | string>> }> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_ACADEMIC_YEAR_KEY} AS academic_year_key,
        (${SQL_IS_ISSUED}) AS is_issued,
        (${SQL_IS_REJECTED}) AS is_rejected
      FROM internship.permit_requests pr
      WHERE ${cohortWhere}
    ),
    academic_year_rows AS (
      SELECT
        academic_year_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected
      FROM cohort
      WHERE academic_year_key <> 'نامشخص'
      GROUP BY academic_year_key
      ORDER BY academic_year_key DESC
      LIMIT 12
    )
    SELECT
      (SELECT COALESCE(json_agg(academic_year_rows.*), '[]'::json) FROM academic_year_rows) AS academic_years
  `;
  const row = (
    await query<{ academic_years: Array<Record<string, number | string>> | null }>(sql, bindParams)
  ).rows[0];
  return { academicYears: row?.academic_years ?? [] };
}

/** استان‌ها برای نقشه / نمودار / ریشهٔ دریل‌داون */
export async function fetchHqInternshipProvincesAggregate(
  input: HqInternshipAnalyticsCohortFilter,
): Promise<{
  provinces: Array<Record<string, number | string>>;
  provincesByGrade: Array<Record<string, number | string>>;
}> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_PROVINCE_PATH} AS province_path,
        ${SQL_GRADE_BUCKET} AS grade_bucket,
        (${SQL_IS_ISSUED}) AS is_issued,
        (${SQL_IS_REJECTED}) AS is_rejected,
        (${SQL_IS_MANAGER_PENDING}) AS is_manager_pending,
        (${SQL_IS_REGION_REVIEW}) AS is_region_review,
        (${SQL_IS_PROVINCE_REVIEW}) AS is_province_review,
        (${SQL_IS_HQ_REVIEW}) AS is_hq_review,
        (${SQL_IS_IN_WORKFLOW}) AS is_in_workflow,
        ${SQL_MAJOR_BRANCH_BUCKET} AS major_branch
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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

export type HqInternshipDetailsKind = 'majors' | 'branches';

/** جزئیات پرجمعیت با لیمیت + totalCount */
export async function fetchHqInternshipDetailsAggregate(
  input: HqInternshipAnalyticsCohortFilter & {
    kind: HqInternshipDetailsKind;
    limit: number | null;
  },
): Promise<{ rows: Array<Record<string, number | string>>; totalCount: number }> {
  const { cohortWhere, bindParams } = buildInternshipCohortBinding(input);
  const isMajors = input.kind === 'majors';
  const limit =
    input.limit == null || input.limit <= 0 ? null : Math.min(500, Math.max(1, Math.floor(input.limit)));
  const limitSql = limit == null ? '' : ` LIMIT ${limit}`;

  const sql = isMajors
    ? `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_MAJOR_KEY} AS major_key,
        (${SQL_IS_ISSUED}) AS is_issued,
        (${SQL_IS_REJECTED}) AS is_rejected,
        (${SQL_IS_IN_WORKFLOW}) AS is_in_workflow
      FROM internship.permit_requests pr
      WHERE ${cohortWhere}
    ),
    grouped AS (
      SELECT
        major_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow
      FROM cohort
      WHERE major_key <> 'UNKNOWN'
      GROUP BY major_key
    ),
    ordered AS (
      SELECT * FROM grouped ORDER BY n DESC ${limitSql}
    )
    SELECT
      (SELECT COUNT(*)::int FROM grouped) AS total_count,
      (SELECT COALESCE(json_agg(ordered.*), '[]'::json) FROM ordered) AS rows
  `
    : `
    WITH cohort AS MATERIALIZED (
      SELECT
        ${SQL_MAJOR_BRANCH_KEY} AS branch_key,
        ${SQL_MAJOR_BRANCH_LABEL} AS branch_label,
        (${SQL_IS_ISSUED}) AS is_issued,
        (${SQL_IS_REJECTED}) AS is_rejected,
        (${SQL_IS_IN_WORKFLOW}) AS is_in_workflow
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
      WHERE ${cohortWhere}
    ),
    grouped AS (
      SELECT
        branch_label,
        MAX(branch_key) AS branch_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow
      FROM cohort
      GROUP BY branch_label
    ),
    ordered AS (
      SELECT * FROM grouped ORDER BY n DESC ${limitSql}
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
    totalCount: Number(row?.total_count) || 0,
  };
}

export async function fetchHqInternshipReportAggregates(
  input: HqInternshipReportAggregateParams,
  options: HqInternshipReportAggregateOptions = {},
): Promise<HqInternshipReportAggregateRaw> {
  const scope = options.scope || 'full';
  const { from, to, bucketTrunc, territoryOrgPrefix, academicYear, periodType, locationScope, studentGender, majorId, schoolOrgPaths } =
    input;
  const { cohortWhere, bindParams } = buildInternshipCohortBinding({
    from,
    to,
    territoryOrgPrefix,
    academicYear,
    periodType,
    locationScope,
    studentGender,
    majorId,
    schoolOrgPaths,
  });
  const bucketExpr = bucketStartExprTehran(bucketTrunc);
  const timeBucketLimit = maxTimeBucketsForRange(from, to, bucketTrunc);
  const wantProvinces = scope === 'full' || scope === 'overview_with_provinces';
  const wantExtras = scope === 'full';

  const sql = `
    WITH cohort AS MATERIALIZED (
      SELECT ${COHORT_COLUMN_SELECT}
      FROM internship.permit_requests pr
      LEFT JOIN internship.major_internship_catalog mic
        ON mic.sida_major_id = BTRIM(COALESCE(pr.form_data->>'major', ''))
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
      wantExtras
        ? `,
    province_grade_rows AS (
      SELECT province_path, grade_bucket AS grade, ${cohortProvinceByGradeSelect()}
      FROM cohort
      WHERE grade_bucket IN ('11', '12')
      GROUP BY province_path, grade_bucket
    ),
    major_rows AS (
      SELECT
        major_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow
      FROM cohort
      WHERE major_key <> 'UNKNOWN'
      GROUP BY major_key
      ORDER BY n DESC
      LIMIT 80
    ),
    branch_rows AS (
      SELECT
        branch_label,
        MAX(branch_key) AS branch_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected,
        COUNT(*) FILTER (WHERE is_in_workflow)::int AS in_workflow
      FROM cohort
      GROUP BY branch_label
      ORDER BY n DESC
      LIMIT 32
    ),
    academic_year_rows AS (
      SELECT
        academic_year_key,
        COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE is_issued)::int AS issued,
        COUNT(*) FILTER (WHERE is_rejected)::int AS rejected
      FROM cohort
      WHERE academic_year_key <> 'نامشخص'
      GROUP BY academic_year_key
      ORDER BY academic_year_key DESC
      LIMIT 12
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
      ${
        wantProvinces
          ? `(SELECT COALESCE(json_agg(province_rows.*), '[]'::json) FROM province_rows) AS provinces`
          : `'[]'::json AS provinces`
      },
      ${
        wantExtras
          ? `(SELECT COALESCE(json_agg(province_grade_rows.*), '[]'::json) FROM province_grade_rows) AS provinces_by_grade,
      (SELECT COALESCE(json_agg(major_rows.*), '[]'::json) FROM major_rows) AS majors,
      (SELECT COALESCE(json_agg(branch_rows.*), '[]'::json) FROM branch_rows) AS branches,
      (SELECT COALESCE(json_agg(academic_year_rows.*), '[]'::json) FROM academic_year_rows) AS academic_years,
      (SELECT COALESCE(json_agg(json_build_object(
        'bucket_start', bucket_start,
        'n', n
      ) ORDER BY bucket_start), '[]'::json) FROM time_rows) AS time_buckets`
          : `'[]'::json AS provinces_by_grade,
      '[]'::json AS majors,
      '[]'::json AS branches,
      '[]'::json AS academic_years,
      '[]'::json AS time_buckets`
      }
  `;

  const row = (
    await query<{
      summary: Record<string, number> | null;
      total_all: number;
      provinces: Array<Record<string, number | string>> | null;
      provinces_by_grade: Array<Record<string, number | string>> | null;
      majors: Array<Record<string, number | string>> | null;
      branches: Array<Record<string, number | string>> | null;
      academic_years: Array<Record<string, number | string>> | null;
      time_buckets: Array<{ bucket_start: string | Date; n: number }> | null;
    }>(sql, bindParams)
  ).rows[0];

  if (!row?.summary) {
    throw new Error('internship analytics aggregate returned empty summary');
  }

  return {
    summary: row.summary,
    totalAll: row.total_all ?? 0,
    provinces: row.provinces ?? [],
    provincesByGrade: row.provinces_by_grade ?? [],
    regions: [],
    schools: [],
    majors: row.majors ?? [],
    branches: row.branches ?? [],
    academicYears: row.academic_years ?? [],
    timeBuckets: (row.time_buckets ?? []).map((b) => ({
      bucket_start: typeof b.bucket_start === 'string' ? b.bucket_start : new Date(b.bucket_start).toISOString(),
      n: b.n,
    })),
  };
}
