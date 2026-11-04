export const HQ_ANALYTICS_REPORT_KEYS = [
  'overview',
  'performance',
  'location',
  'permit',
  'classification',
  'staff_assignment',
  'grade_certificate',
] as const;

export type HqAnalyticsReportKey = (typeof HQ_ANALYTICS_REPORT_KEYS)[number];

export type HqAnalyticsProcessReportKey = Exclude<HqAnalyticsReportKey, 'overview' | 'performance'>;

export const HQ_ANALYTICS_REPORT_LABELS: Record<HqAnalyticsReportKey, string> = {
  overview: 'گزارش جامع',
  performance: 'گزارش عملکردی',
  location: 'گزارش ثبت محل کارورزی',
  permit: 'گزارش مجوز',
  classification: 'گزارش کلاس‌بندی',
  staff_assignment: 'گزارش تخصیص عوامل',
  grade_certificate: 'گزارش ثبت نمره و گواهینامه',
};

function isReportKey(value: string): value is HqAnalyticsReportKey {
  return (HQ_ANALYTICS_REPORT_KEYS as readonly string[]).includes(value);
}

export function parseHqAnalyticsReportKey(hash = typeof window === 'undefined' ? '' : window.location.hash): HqAnalyticsReportKey {
  const raw = hash.startsWith('#/') ? hash.slice(2) : hash.startsWith('#') ? hash.slice(1) : hash;
  const qIndex = raw.indexOf('?');
  if (qIndex < 0) return 'overview';
  const params = new URLSearchParams(raw.slice(qIndex + 1));
  const report = String(params.get('report') || '').trim();
  return isReportKey(report) ? report : 'overview';
}

export function navigateHqAnalyticsReport(report: HqAnalyticsReportKey): void {
  const w = window as unknown as {
    __INTERNSHIP__?: { Actions?: { navigate?: (route: string, query?: Record<string, string>) => void } };
  };
  if (w.__INTERNSHIP__?.Actions?.navigate) {
    w.__INTERNSHIP__.Actions.navigate('workflows/hq-analytics', { report });
    return;
  }
  window.location.hash = `#/workflows/hq-analytics?report=${encodeURIComponent(report)}`;
}
