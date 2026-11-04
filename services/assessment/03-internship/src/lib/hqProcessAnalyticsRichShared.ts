/**
 * اشتراک گزارش تحلیلی غنی فرایندهای کارورزی — territory، سری زمانی، توزیع‌ها.
 */
import { query } from '../db/index.js';
import {
  bucketStartExprTehran,
  maxTimeBucketsForRange,
} from './hqInternshipAnalyticsTime.js';

export type HqProcessTerritoryRow = {
  provincePath: string;
  regionPath?: string | null;
  schoolKey?: string | null;
  total: number;
  primary: number;
  secondary: number;
  tertiary: number;
  quaternary: number;
  grade11: number;
  grade12: number;
  grade11Primary: number;
  grade11Rejected: number;
  grade12Primary: number;
  grade12Rejected: number;
};

/** شکل متریک نقشهٔ استان — سازگار با HqInternshipProvinceMapMetricRow در فرانت */
export type HqInternshipProvinceMapMetricRow = {
  provincePath: string;
  provinceName: string | null;
  provinceLocalId: string | null;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
  managerPending: number;
  grade11: number;
  grade11Issued: number;
  grade11Rejected: number;
  grade12: number;
  grade12Issued: number;
  grade12Rejected: number;
};

export type HqProcessDistributionRow = {
  dimension: string;
  key: string;
  label: string;
  count: number;
};

export type HqProcessTimeBucketRow = {
  start: string;
  total: number;
};

export type HqProcessRichAnalyticsReportBase = {
  generatedAt: string;
  window: Record<string, unknown>;
  timeBuckets: HqProcessTimeBucketRow[];
  byProvince: HqProcessTerritoryRow[];
  byRegion: HqProcessTerritoryRow[];
  bySchool: HqProcessTerritoryRow[];
  provinceMap: HqInternshipProvinceMapMetricRow[];
  distributions: HqProcessDistributionRow[];
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function territoryRowFromSql(r: Record<string, unknown>): HqProcessTerritoryRow {
  return {
    provincePath: str(r.province_path),
    regionPath: r.region_path != null ? str(r.region_path) : null,
    schoolKey: r.school_key != null ? str(r.school_key) : null,
    total: num(r.total ?? r.n),
    primary: num(r.primary),
    secondary: num(r.secondary),
    tertiary: num(r.tertiary),
    quaternary: num(r.quaternary),
    grade11: num(r.grade_11),
    grade12: num(r.grade_12),
    grade11Primary: num(r.grade_11_primary),
    grade11Rejected: num(r.grade_11_rejected),
    grade12Primary: num(r.grade_12_primary),
    grade12Rejected: num(r.grade_12_rejected),
  };
}

export function territoryRowToProvinceMapMetric(
  row: HqProcessTerritoryRow,
  names?: { provinceName?: string | null; provinceLocalId?: string | null },
): HqInternshipProvinceMapMetricRow {
  return {
    provincePath: row.provincePath,
    provinceName: names?.provinceName ?? null,
    provinceLocalId: names?.provinceLocalId ?? null,
    permitRequests: row.total,
    issued: row.primary,
    rejected: row.tertiary,
    inWorkflow: row.secondary,
    managerPending: row.quaternary,
    grade11: row.grade11,
    grade11Issued: row.grade11Primary,
    grade11Rejected: row.grade11Rejected,
    grade12: row.grade12,
    grade12Issued: row.grade12Primary,
    grade12Rejected: row.grade12Rejected,
  };
}

export function buildProvinceMapFromTerritoryRows(
  rows: HqProcessTerritoryRow[],
): HqInternshipProvinceMapMetricRow[] {
  return rows.map((row) => territoryRowToProvinceMapMetric(row));
}

const TERRITORY_AGG_SELECT = `
  COUNT(*)::int AS total,
  COUNT(*) FILTER (WHERE is_primary)::int AS primary,
  COUNT(*) FILTER (WHERE is_secondary)::int AS secondary,
  COUNT(*) FILTER (WHERE is_tertiary)::int AS tertiary,
  COUNT(*) FILTER (WHERE is_quaternary)::int AS quaternary,
  COUNT(*) FILTER (WHERE grade_bucket = '11')::int AS grade_11,
  COUNT(*) FILTER (WHERE grade_bucket = '12')::int AS grade_12,
  COUNT(*) FILTER (WHERE grade_bucket = '11' AND is_primary)::int AS grade_11_primary,
  COUNT(*) FILTER (WHERE grade_bucket = '11' AND is_tertiary)::int AS grade_11_rejected,
  COUNT(*) FILTER (WHERE grade_bucket = '12' AND is_primary)::int AS grade_12_primary,
  COUNT(*) FILTER (WHERE grade_bucket = '12' AND is_tertiary)::int AS grade_12_rejected
`;

export { TERRITORY_AGG_SELECT };

export async function buildTimeSeriesFromSql(input: {
  sql: string;
  params: unknown[];
  bucketTrunc: 'day' | 'week' | 'month';
  from: string | null;
  to: string | null;
  tsAlias?: string;
  countKey?: string;
}): Promise<HqProcessTimeBucketRow[]> {
  const tsExpr = input.tsAlias ?? 'updated_at';
  const bucketExpr = bucketStartExprTehran(input.bucketTrunc, tsExpr);
  const limit = maxTimeBucketsForRange(input.from, input.to, input.bucketTrunc);

  const result = await query<{ bucket_start: string | Date; n: number }>(
    `
    WITH base AS (${input.sql})
    SELECT (${bucketExpr}) AS bucket_start, COUNT(*)::int AS n
    FROM base
    GROUP BY 1
    ORDER BY 1 ASC
    LIMIT ${limit}
    `,
    input.params,
  );

  return result.rows.map((b) => ({
    start: typeof b.bucket_start === 'string' ? b.bucket_start : new Date(b.bucket_start).toISOString(),
    total: b.n,
  }));
}

export type DistributionSpec = {
  dimension: string;
  keyExpr: string;
  labelExpr?: string;
};

function sqlLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export async function aggregateDistributions(input: {
  sql: string;
  params: unknown[];
  specs: DistributionSpec[];
}): Promise<HqProcessDistributionRow[]> {
  if (!input.specs.length) return [];

  const selects = input.specs.map(
    (spec) => `
    SELECT
      ${sqlLiteral(spec.dimension)} AS dimension,
      ${spec.keyExpr}::text AS key,
      COALESCE((${spec.labelExpr ?? spec.keyExpr})::text, 'نامشخص') AS label,
      COUNT(*)::int AS count
    FROM base
    GROUP BY 2, 3
  `,
  );

  const unionSql = selects.join('\nUNION ALL\n');
  const result = await query<{ dimension: string; key: string; label: string; count: number }>(
    `
    WITH base AS (${input.sql})
    ${unionSql}
    ORDER BY dimension, count DESC
    `,
    input.params,
  );

  return result.rows.map((r) => ({
    dimension: str(r.dimension),
    key: str(r.key) || 'UNKNOWN',
    label: str(r.label) || str(r.key) || 'نامشخص',
    count: num(r.count),
  }));
}

export function toNamedCounts(map: Record<string, number>): Array<{ key: string; count: number }> {
  return Object.entries(map)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
}
