import type { HqInternshipAnalyticsBucket } from '../api/hqAnalytics';

const TEHRAN = 'Asia/Tehran';
const PERSIAN_LOCALE = 'fa-IR-u-ca-persian';

function tehranFormat(ms: number, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(PERSIAN_LOCALE, { timeZone: TEHRAN, ...opts }).format(ms);
}

export function formatInternshipAnalyticsTimeBucketLabel(iso: string, bucket: HqInternshipAnalyticsBucket): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;

  if (bucket === 'month') {
    return tehranFormat(ms, { month: 'short', year: 'numeric' });
  }

  if (bucket === 'week') {
    const endMs = ms + 6 * 86_400_000;
    const start = tehranFormat(ms, { month: 'short', day: 'numeric' });
    const end = tehranFormat(endMs, { month: 'short', day: 'numeric' });
    return `هفته ${start}–${end}`;
  }

  return tehranFormat(ms, { month: 'short', day: 'numeric', weekday: 'short' });
}

export function sumInternshipAnalyticsTimeBuckets(
  buckets: Array<{ permitRequests: number }> | undefined,
): number {
  return (buckets ?? []).reduce((s, b) => s + (b.permitRequests ?? 0), 0);
}

export function sumLocationAnalyticsTimeBuckets(
  buckets: Array<{ registrations: number }> | undefined,
): number {
  return (buckets ?? []).reduce((s, b) => s + (b.registrations ?? 0), 0);
}
