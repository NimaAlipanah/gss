/** عبارات SQL مشترک گزارش تحلیلی فرایندهای کارورزی (کلاس‌بندی، تخصیص، نمره) */

import { buildTehranTimestampRangeSql } from './hqInternshipAnalyticsTime.js';

export const SQL_OC_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(oc.school_org_path), ''), 'نامشخص')`;

export const SQL_OC_PROVINCE_PATH = `COALESCE(
  (regexp_match(${SQL_OC_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_OC_REGION_PATH = `COALESCE(
  (regexp_match(${SQL_OC_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){2})'))[1],
  (regexp_match(${SQL_OC_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_CGP_SCHOOL_KEY = `COALESCE(NULLIF(BTRIM(cgp.school_org_path), ''), ${SQL_OC_SCHOOL_KEY})`;

export const SQL_CGP_PROVINCE_PATH = `COALESCE(
  (regexp_match(${SQL_CGP_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_CGP_REGION_PATH = `COALESCE(
  (regexp_match(${SQL_CGP_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){2})'))[1],
  (regexp_match(${SQL_CGP_SCHOOL_KEY}, '^((?:IR2O2)(?:O[a-z0-9]+){1})'))[1],
  'نامشخص'
)`;

export const SQL_OC_GRADE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(oc.grade, '')) IN ('10', '11', '12') THEN BTRIM(oc.grade)
    WHEN BTRIM(COALESCE(oc.grade, '')) IN ('ده', 'دهم') THEN '10'
    WHEN BTRIM(COALESCE(oc.grade, '')) IN ('یازده', 'یازدهم') THEN '11'
    WHEN BTRIM(COALESCE(oc.grade, '')) IN ('دوازده', 'دوازدهم') THEN '12'
    ELSE 'OTHER'
  END
)`;

export const SQL_OC_PERIOD_TYPE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(oc.period_type, '')) = 'summer' THEN 'SUMMER'
    WHEN BTRIM(COALESCE(oc.period_type, '')) = 'during_year' THEN 'DURING_YEAR'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_OC_LOCATION_SCOPE_BUCKET = `(
  CASE
    WHEN BTRIM(COALESCE(oc.location_scope, '')) = 'inside_school' THEN 'INSIDE'
    WHEN BTRIM(COALESCE(oc.location_scope, '')) = 'outside_school' THEN 'OUTSIDE'
    ELSE 'UNKNOWN'
  END
)`;

export const SQL_OC_ACADEMIC_YEAR_KEY = `COALESCE(NULLIF(BTRIM(oc.academic_year), ''), 'نامشخص')`;

export const SQL_OC_MAJOR_KEY = `COALESCE(NULLIF(BTRIM(oc.major), ''), 'UNKNOWN')`;

/**
 * قید اجباری قلمرو بر پایهٔ مسیر سازمانی معتبر.
 * مرز `O` مانع تطبیق اشتباه مسیرهای هم‌پیشوند (مثلاً O1 و O10) می‌شود.
 */
export function buildTerritoryOrgPrefixSql(
  schoolOrgPathExpr: string,
  territoryOrgPrefix: string | null | undefined,
  paramIndex: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const prefix = String(territoryOrgPrefix ?? '').trim();
  if (!prefix) return { sql: '', params: [], nextParam: paramIndex };
  return {
    sql: `(
      LOWER(BTRIM(${schoolOrgPathExpr})) = LOWER($${paramIndex})
      OR LOWER(BTRIM(${schoolOrgPathExpr})) LIKE LOWER($${paramIndex}) || 'o%'
    )`,
    params: [prefix],
    nextParam: paramIndex + 1,
  };
}

/** فیلتر بازهٔ updated_at بر اساس تقویم تهران — بدون فیلتر اگر from/to خالی باشد. */
export function buildUpdatedAtWindowSql(
  alias: string,
  from: string | null,
  to: string | null,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const tsExpr = `${alias}.updated_at`;
  const range = buildTehranTimestampRangeSql(tsExpr, from, to, paramStart);
  return {
    sql: range.sql,
    params: range.params,
    nextParam: range.nextParam,
  };
}

/** فیلتر بازهٔ created_at — گزارش تخصصی کلاس‌بندی (نه updated_at نویزی). */
export function buildCreatedAtWindowSql(
  alias: string,
  from: string | null,
  to: string | null,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const tsExpr = `${alias}.created_at`;
  const range = buildTehranTimestampRangeSql(tsExpr, from, to, paramStart);
  return {
    sql: range.sql,
    params: range.params,
    nextParam: range.nextParam,
  };
}

export function parseAnalyticsBucketTrunc(raw: string): 'day' | 'week' | 'month' {
  const bucket = String(raw ?? '').trim().toLowerCase();
  if (bucket === 'month') return 'month';
  if (bucket === 'day') return 'day';
  return 'week';
}
