import { internshipApiFetch } from './internshipApiFetch';

export const HQ_ANALYTICS_ACCESS_ROLES = ['region_expert', 'province_expert', 'hq'] as const;
export type HqAnalyticsAccessRole = (typeof HQ_ANALYTICS_ACCESS_ROLES)[number];

export const HQ_ANALYTICS_ACCESS_REPORTS = [
  'overview',
  'performance',
  'location',
  'permit',
  'classification',
  'staff_assignment',
  'grade_certificate',
] as const;
export type HqAnalyticsAccessReport = (typeof HQ_ANALYTICS_ACCESS_REPORTS)[number];

export type HqAnalyticsDepth = 'summary' | 'region' | 'school';
export type HqAnalyticsClosedPresentation = 'hidden' | 'disabled';

export type HqAnalyticsReportGrant = {
  enabled: boolean;
  closedPresentation: HqAnalyticsClosedPresentation;
  maxDepth: HqAnalyticsDepth;
};

export type HqAnalyticsAccessPolicy = {
  byRole: Record<HqAnalyticsAccessRole, Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>>;
};

export type HqAnalyticsEffectiveAccess = {
  unrestricted: boolean;
  actor: 'app_manager' | 'hq' | 'province' | 'region' | 'denied';
  reports: Record<HqAnalyticsAccessReport, HqAnalyticsReportGrant>;
};

export const HQ_ANALYTICS_ACCESS_ROLE_LABELS: Record<HqAnalyticsAccessRole, string> = {
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'کارشناس ستاد',
};

export const HQ_ANALYTICS_ACCESS_REPORT_LABELS: Record<HqAnalyticsAccessReport, string> = {
  overview: 'گزارش جامع',
  performance: 'گزارش عملکردی',
  location: 'گزارش ثبت محل',
  permit: 'گزارش مجوز',
  classification: 'گزارش کلاس‌بندی',
  staff_assignment: 'گزارش تخصیص عوامل',
  grade_certificate: 'گزارش ثبت نمره و گواهینامه',
};

export const HQ_ANALYTICS_DEPTH_LABELS: Record<HqAnalyticsDepth, string> = {
  summary: 'فقط سطح خود نقش',
  region: 'تا منطقه',
  school: 'تا مدرسه',
};

const PROCESS_REPORT_BY_KEY: Record<string, HqAnalyticsAccessReport> = {
  location: 'location',
  permit: 'permit',
  classification: 'classification',
  staff_assignment: 'staff_assignment',
  'staff-assignment': 'staff_assignment',
  grade_certificate: 'grade_certificate',
  'grade-certificate': 'grade_certificate',
};

export function analyticsReportKeyFromProcess(key: string): HqAnalyticsAccessReport | null {
  return PROCESS_REPORT_BY_KEY[key] ?? null;
}

export function analyticsDepthAllows(depth: HqAnalyticsDepth, layer: 'region' | 'school'): boolean {
  if (depth === 'school') return true;
  if (depth === 'region') return layer === 'region';
  return false;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await internshipApiFetch(path, init);
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || json.ok === false) {
    throw new Error(json.message || res.statusText || 'خطا در دسترسی گزارش');
  }
  return json.data as T;
}

export async function fetchHqAnalyticsAccessPolicy(): Promise<HqAnalyticsAccessPolicy> {
  return fetchJson('/hq/analytics-access-policy');
}

export async function putHqAnalyticsAccessPolicy(doc: HqAnalyticsAccessPolicy): Promise<HqAnalyticsAccessPolicy> {
  return fetchJson('/hq/analytics-access-policy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: doc }),
  });
}

export async function fetchHqAnalyticsAccessEffective(): Promise<HqAnalyticsEffectiveAccess> {
  return fetchJson('/hq/analytics/access-effective');
}
