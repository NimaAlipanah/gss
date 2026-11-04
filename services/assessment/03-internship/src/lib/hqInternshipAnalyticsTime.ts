/** بازهٔ زمانی گزارش تحلیلی — مرز روز/هفته/ماه بر اساس تقویم رسمی ایران (Asia/Tehran). */
export const TEHRAN_TIME_ZONE = 'Asia/Tehran';

export function isIsoDateYmd(v: string | null | undefined): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim());
}

export function buildTehranSubmittedAtRangeSql(
  from: string | null,
  to: string | null,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const params: unknown[] = [];
  const conds: string[] = [];
  let p = paramStart;

  if (isIsoDateYmd(from)) {
    conds.push(`submitted_at >= ($${p}::date::timestamp AT TIME ZONE '${TEHRAN_TIME_ZONE}')`);
    params.push(from.trim());
    p += 1;
  }
  if (isIsoDateYmd(to)) {
    conds.push(`submitted_at < (($${p}::date + 1)::timestamp AT TIME ZONE '${TEHRAN_TIME_ZONE}')`);
    params.push(to.trim());
    p += 1;
  }

  return {
    sql: conds.length ? `AND ${conds.join(' AND ')}` : '',
    params,
    nextParam: p,
  };
}

export function buildTehranTimestampRangeSql(
  tsExpr: string,
  from: string | null,
  to: string | null,
  paramStart: number,
): { sql: string; params: unknown[]; nextParam: number } {
  const params: unknown[] = [];
  const parts: string[] = [];
  let p = paramStart;

  if (isIsoDateYmd(from)) {
    parts.push(`(${tsExpr}) >= ($${p}::date::timestamp AT TIME ZONE '${TEHRAN_TIME_ZONE}')`);
    params.push(from.trim());
    p += 1;
  }
  if (isIsoDateYmd(to)) {
    parts.push(`(${tsExpr}) < (($${p}::date + 1)::timestamp AT TIME ZONE '${TEHRAN_TIME_ZONE}')`);
    params.push(to.trim());
    p += 1;
  }

  return {
    sql: parts.length ? ` AND ${parts.join(' AND ')}` : '',
    params,
    nextParam: p,
  };
}

/** هفته: شنبه ۰۰:۰۰ تهران (نه دوشنبه ISO). */
export function bucketStartExprTehran(
  bucketTrunc: 'day' | 'week' | 'month',
  tsExpr = 'submitted_at',
): string {
  const local = `(${tsExpr} AT TIME ZONE '${TEHRAN_TIME_ZONE}')`;
  let inner: string;
  if (bucketTrunc === 'day') {
    inner = `date_trunc('day', ${local})`;
  } else if (bucketTrunc === 'month') {
    inner = `date_trunc('month', ${local})`;
  } else {
    inner = `date_trunc('week', ${local} + interval '2 days') - interval '2 days'`;
  }
  return `((${inner}) AT TIME ZONE '${TEHRAN_TIME_ZONE}')`;
}

export function maxTimeBucketsForRange(
  from: string | null,
  to: string | null,
  bucketTrunc: 'day' | 'week' | 'month',
): number {
  if (!isIsoDateYmd(from) || !isIsoDateYmd(to)) return 500;
  const fromMs = Date.parse(`${from}T00:00:00+03:30`);
  const toMs = Date.parse(`${to}T00:00:00+03:30`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs) || toMs < fromMs) return 500;
  const days = Math.floor((toMs - fromMs) / 86_400_000) + 1;
  if (bucketTrunc === 'day') return Math.min(500, Math.max(days + 5, 31));
  if (bucketTrunc === 'week') return Math.min(500, Math.max(Math.ceil(days / 7) + 2, 12));
  return Math.min(500, Math.max(Math.ceil(days / 28) + 2, 24));
}
