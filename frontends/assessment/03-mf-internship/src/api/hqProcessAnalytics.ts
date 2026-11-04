import { APP_API_BASE } from './config';
import type { HqInternshipAnalyticsBucket, HqInternshipProvinceMapMetricRow } from './hqAnalytics';

async function fetchProcessAnalyticsJson<T>(url: string, fallbackMessage: string): Promise<T> {
  const timeoutMs = 60_000;
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || fallbackMessage);
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`${fallbackMessage} — زمان انتظار به پایان رسید.`)), timeoutMs);
    }),
  ]);
  if (!raw?.data) throw new Error(fallbackMessage);
  return raw.data;
}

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

export type HqProcessRichReportWindow = {
  from: string | null;
  to: string | null;
  bucket?: HqInternshipAnalyticsBucket | string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
  periodType?: string | null;
  majorId?: string | null;
  grade?: string | null;
  studentGender?: string | null;
  workflowStatus?: string | null;
};

export type HqProcessRichAnalyticsBase = {
  flowKey: string;
  flowTitleFa: string;
  generatedAt: string;
  window: HqProcessRichReportWindow;
  timeBuckets: HqProcessTimeBucketRow[];
  byProvince: HqProcessTerritoryRow[];
  byRegion: HqProcessTerritoryRow[];
  bySchool: HqProcessTerritoryRow[];
  provinceMap: HqInternshipProvinceMapMetricRow[];
  distributions: HqProcessDistributionRow[];
};

export type HqProcessTerritoryBreakdownRow = {
  provincePath?: string;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  regionPath?: string;
  regionName?: string | null;
  regionLocalId?: string | null;
  schoolKey?: string;
  schoolName?: string | null;
  schoolLocalId?: string | null;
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

type ProcessKey = 'classification' | 'staff-assignment' | 'grade-certificate';

function appendWindowParams(sp: URLSearchParams, params: {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket | string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
  periodType?: string | null;
  majorId?: string | null;
  grade?: string | null;
  studentGender?: string | null;
  workflowStatus?: string | null;
}) {
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.bucket) sp.set('bucket', String(params.bucket));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.majorId) sp.set('majorId', params.majorId);
  if (params.grade) sp.set('grade', params.grade);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
}

function reportUrl(process: ProcessKey, params: Record<string, string | null | undefined>) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/${process}-report${q ? `?${q}` : ''}`;
}

function breakdownUrl(
  process: ProcessKey,
  params: {
    level: 'region' | 'school';
    from?: string | null;
    to?: string | null;
    bucket?: HqInternshipAnalyticsBucket | string | null;
    provincePath?: string | null;
    regionPath?: string | null;
    schoolCode?: string | null;
    academicYear?: string | null;
    locationScope?: string | null;
    periodType?: string | null;
    majorId?: string | null;
    grade?: string | null;
    studentGender?: string | null;
    workflowStatus?: string | null;
  },
) {
  const sp = new URLSearchParams();
  sp.set('level', params.level);
  appendWindowParams(sp, params);
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/${process}-territory-breakdown?${q}`;
}

function timeSeriesUrl(process: ProcessKey, params: Record<string, string | null | undefined> & { provincePath: string }) {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  appendWindowParams(sp, params);
  return `${APP_API_BASE}/hq/analytics/${process}-time-series?${sp.toString()}`;
}

export type HqClassificationReportFilterParams = {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
  periodType?: string | null;
  majorId?: string | null;
  studentGender?: string | null;
};

function classificationSectionUrl(
  section: 'summary' | 'distributions' | 'provinces' | 'time-series' | 'details',
  params: HqClassificationReportFilterParams & { kind?: string; limit?: number; all?: boolean },
) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  if (section === 'details') {
    if (params.kind) sp.set('kind', params.kind);
    if (params.all || params.limit === 0) sp.set('all', '1');
    else if (params.limit != null) sp.set('limit', String(params.limit));
  }
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/classification-report/${section}${q ? `?${q}` : ''}`;
}

export async function fetchHqClassificationSummarySection(params: HqClassificationReportFilterParams) {
  return fetchProcessAnalyticsJson<Record<string, unknown>>(
    classificationSectionUrl('summary', params),
    'خلاصهٔ کلاس‌بندی دریافت نشد',
  );
}

export async function fetchHqClassificationDistributionsSection(params: HqClassificationReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    distributions?: HqProcessDistributionRow[];
    locationScopeBreakdown?: Record<string, number>;
  }>(classificationSectionUrl('distributions', params), 'توزیع‌های کلاس‌بندی دریافت نشد');
}

export async function fetchHqClassificationProvincesSection(params: HqClassificationReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    byProvince?: HqProcessTerritoryRow[];
    byRegion?: HqProcessTerritoryRow[];
    bySchool?: HqProcessTerritoryRow[];
    provinceMap?: HqInternshipProvinceMapMetricRow[];
    geoBreakdown?: Record<string, unknown>;
  }>(classificationSectionUrl('provinces', params), 'آمار استانی کلاس‌بندی دریافت نشد');
}

export async function fetchHqClassificationTimeSeriesSection(params: HqClassificationReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    timeBuckets?: HqProcessTimeBucketRow[];
    timeSeries?: Array<{ date: string; count: number }>;
  }>(classificationSectionUrl('time-series', params), 'روند زمانی کلاس‌بندی دریافت نشد');
}

export async function fetchHqClassificationDetailsSection(
  params: HqClassificationReportFilterParams & { kind?: 'majors' | 'grades'; limit?: number },
) {
  return fetchProcessAnalyticsJson<{
    kind: string;
    limit: number;
    totalCount: number;
    distributions: HqProcessDistributionRow[];
  }>(
    classificationSectionUrl('details', {
      ...params,
      kind: params.kind ?? 'majors',
      limit: params.limit,
      all: params.limit === 0,
    }),
    'جزئیات کلاس‌بندی دریافت نشد',
  );
}

export async function fetchHqClassificationNationwideExport(params: HqClassificationReportFilterParams) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return fetchProcessAnalyticsJson<{
    byRegion: HqProcessTerritoryRow[];
    bySchool: HqProcessTerritoryRow[];
  }>(
    `${APP_API_BASE}/hq/analytics/classification-nationwide-export${q ? `?${q}` : ''}`,
    'آمار سراسری کلاس‌بندی برای اکسل دریافت نشد',
  );
}

const CLASSIFICATION_FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'statusDistribution', titleFa: 'توزیع وضعیت' },
  { id: 'locationScope', titleFa: 'محل اجرا' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
  { id: 'f07Readiness', titleFa: 'آمادگی مربی (F07)' },
];

/** بارگذاری موازی سکشن‌ها (مثل مجوز/ثبت محل) و ادغام به شکل گزارش غنی */
export async function fetchHqClassificationRichReport(
  params: HqClassificationReportFilterParams & { majorsLimit?: number },
): Promise<HqProcessRichAnalyticsBase & Record<string, unknown>> {
  const majorsLimit = params.majorsLimit ?? 20;
  const [summary, distributions, provinces, timeSeries, details] = await Promise.all([
    fetchHqClassificationSummarySection(params),
    fetchHqClassificationDistributionsSection(params),
    fetchHqClassificationProvincesSection(params),
    fetchHqClassificationTimeSeriesSection(params),
    fetchHqClassificationDetailsSection({ ...params, kind: 'majors', limit: majorsLimit }),
  ]);

  const distRows = [
    ...((distributions.distributions ?? []).filter((d) => d.dimension !== 'major')),
    ...(details.distributions ?? []),
  ];

  return {
    flowKey: String(summary.flowKey ?? 'classification'),
    flowTitleFa: String(summary.flowTitleFa ?? 'کلاس‌بندی'),
    generatedAt: String(summary.generatedAt ?? new Date().toISOString()),
    window: (summary.window ?? {}) as HqProcessRichReportWindow,
    filters: summary.filters,
    overview: summary.overview,
    summary: summary.summary,
    statusFunnel: summary.statusFunnel,
    statusDistribution: summary.statusDistribution,
    f07Readiness: summary.f07Readiness,
    schoolTypeBreakdown: summary.schoolTypeBreakdown,
    meta: summary.meta,
    locationScopeBreakdown: distributions.locationScopeBreakdown ?? {},
    distributions: distRows,
    byProvince: provinces.byProvince ?? [],
    byRegion: provinces.byRegion ?? [],
    bySchool: provinces.bySchool ?? [],
    provinceMap: provinces.provinceMap ?? [],
    geoBreakdown: provinces.geoBreakdown,
    timeBuckets: timeSeries.timeBuckets ?? [],
    timeSeries: timeSeries.timeSeries ?? [],
    sections: CLASSIFICATION_FLOW_SECTIONS,
    recentClasses: [],
    samples: [],
    majorsTotalCount: details.totalCount,
    majorsLimit: details.limit,
  };
}

export type HqStaffAssignmentReportFilterParams = {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  workflowStatus?: string | null;
};

function staffAssignmentSectionUrl(
  section: 'summary' | 'distributions' | 'provinces' | 'time-series',
  params: HqStaffAssignmentReportFilterParams,
) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/staff-assignment-report/${section}${q ? `?${q}` : ''}`;
}

export async function fetchHqStaffAssignmentSummarySection(params: HqStaffAssignmentReportFilterParams) {
  return fetchProcessAnalyticsJson<Record<string, unknown>>(
    staffAssignmentSectionUrl('summary', params),
    'خلاصهٔ تخصیص نیروی اداری دریافت نشد',
  );
}

export async function fetchHqStaffAssignmentDistributionsSection(params: HqStaffAssignmentReportFilterParams) {
  return fetchProcessAnalyticsJson<{ distributions?: HqProcessDistributionRow[] }>(
    staffAssignmentSectionUrl('distributions', params),
    'توزیع‌های تخصیص نیروی اداری دریافت نشد',
  );
}

export async function fetchHqStaffAssignmentProvincesSection(params: HqStaffAssignmentReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    byProvince?: HqProcessTerritoryRow[];
    byRegion?: HqProcessTerritoryRow[];
    bySchool?: HqProcessTerritoryRow[];
    provinceMap?: HqInternshipProvinceMapMetricRow[];
  }>(staffAssignmentSectionUrl('provinces', params), 'آمار استانی تخصیص نیروی اداری دریافت نشد');
}

export async function fetchHqStaffAssignmentTimeSeriesSection(params: HqStaffAssignmentReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    timeBuckets?: HqProcessTimeBucketRow[];
    timeSeries?: Array<{ date: string; count: number }>;
  }>(staffAssignmentSectionUrl('time-series', params), 'روند زمانی تخصیص نیروی اداری دریافت نشد');
}

export async function fetchHqStaffAssignmentNationwideExport(params: HqStaffAssignmentReportFilterParams) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return fetchProcessAnalyticsJson<{
    byRegion: HqProcessTerritoryRow[];
    bySchool: HqProcessTerritoryRow[];
  }>(
    `${APP_API_BASE}/hq/analytics/staff-assignment-nationwide-export${q ? `?${q}` : ''}`,
    'آمار سراسری تخصیص نیروی اداری برای اکسل دریافت نشد',
  );
}

const STAFF_ASSIGNMENT_FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'regionKartabl', titleFa: 'کارتابل منطقه' },
  { id: 'hourCapUtilization', titleFa: 'بهره‌برداری از سقف ساعت' },
  { id: 'supervisorBlockers', titleFa: 'موانع مربی / آمادگی کلاس' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
];

/** بارگذاری موازی سکشن‌ها و ادغام به شکل گزارش غنی */
export async function fetchHqStaffAssignmentRichReport(
  params: HqStaffAssignmentReportFilterParams,
): Promise<HqProcessRichAnalyticsBase & Record<string, unknown>> {
  const [summary, distributions, provinces, timeSeries] = await Promise.all([
    fetchHqStaffAssignmentSummarySection(params),
    fetchHqStaffAssignmentDistributionsSection(params),
    fetchHqStaffAssignmentProvincesSection(params),
    fetchHqStaffAssignmentTimeSeriesSection(params),
  ]);

  return {
    flowKey: String(summary.flowKey ?? 'staff-assignment'),
    flowTitleFa: String(summary.flowTitleFa ?? 'تخصیص نیروی اداری'),
    generatedAt: String(summary.generatedAt ?? new Date().toISOString()),
    window: (summary.window ?? {}) as HqProcessRichReportWindow,
    filters: summary.filters,
    totals: summary.totals,
    summary: summary.summary ?? summary.totals,
    personnelComposition: summary.personnelComposition,
    statusFunnel: summary.statusFunnel,
    regionKartabl: summary.regionKartabl,
    hourCapUtilization: summary.hourCapUtilization,
    supervisorBlockers: summary.supervisorBlockers,
    hrm: summary.hrm,
    meta: summary.meta,
    distributions: distributions.distributions ?? [],
    byProvince: provinces.byProvince ?? [],
    byRegion: provinces.byRegion ?? [],
    bySchool: provinces.bySchool ?? [],
    provinceMap: provinces.provinceMap ?? [],
    timeBuckets: timeSeries.timeBuckets ?? [],
    timeSeries: timeSeries.timeSeries ?? [],
    sections: STAFF_ASSIGNMENT_FLOW_SECTIONS,
    samples: [],
  };
}

export type HqGradeCertificateReportFilterParams = {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
  periodType?: string | null;
  majorId?: string | null;
  grade?: string | null;
  studentGender?: string | null;
  workflowStatus?: string | null;
};

function gradeCertificateSectionUrl(
  section: 'summary' | 'distributions' | 'provinces' | 'time-series',
  params: HqGradeCertificateReportFilterParams,
) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/grade-certificate-report/${section}${q ? `?${q}` : ''}`;
}

export async function fetchHqGradeCertificateSummarySection(params: HqGradeCertificateReportFilterParams) {
  return fetchProcessAnalyticsJson<Record<string, unknown>>(
    gradeCertificateSectionUrl('summary', params),
    'خلاصهٔ ثبت نمره و گواهینامه دریافت نشد',
  );
}

export async function fetchHqGradeCertificateDistributionsSection(params: HqGradeCertificateReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    distributions?: HqProcessDistributionRow[];
    locationScopeBreakdown?: Record<string, number>;
  }>(gradeCertificateSectionUrl('distributions', params), 'توزیع‌های ثبت نمره و گواهینامه دریافت نشد');
}

export async function fetchHqGradeCertificateProvincesSection(params: HqGradeCertificateReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    byProvince?: HqProcessTerritoryRow[];
    byRegion?: HqProcessTerritoryRow[];
    bySchool?: HqProcessTerritoryRow[];
    provinceMap?: HqInternshipProvinceMapMetricRow[];
    geoBreakdown?: { byProvince?: Array<{ name: string; count: number }>; byRegion?: Array<{ name: string; count: number }> };
  }>(gradeCertificateSectionUrl('provinces', params), 'آمار استانی ثبت نمره و گواهینامه دریافت نشد');
}

export async function fetchHqGradeCertificateTimeSeriesSection(params: HqGradeCertificateReportFilterParams) {
  return fetchProcessAnalyticsJson<{
    timeBuckets?: HqProcessTimeBucketRow[];
    timeSeries?: Array<{ date: string; count: number }>;
  }>(gradeCertificateSectionUrl('time-series', params), 'روند زمانی ثبت نمره و گواهینامه دریافت نشد');
}

export async function fetchHqGradeCertificateNationwideExport(params: HqGradeCertificateReportFilterParams) {
  const sp = new URLSearchParams();
  appendWindowParams(sp, params);
  const q = sp.toString();
  return fetchProcessAnalyticsJson<{
    byRegion: HqProcessTerritoryRow[];
    bySchool: HqProcessTerritoryRow[];
  }>(
    `${APP_API_BASE}/hq/analytics/grade-certificate-nationwide-export${q ? `?${q}` : ''}`,
    'آمار سراسری ثبت نمره و گواهینامه برای اکسل دریافت نشد',
  );
}

const GRADE_CERTIFICATE_FLOW_SECTIONS = [
  { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
  { id: 'contracts', titleFa: 'کلاس و دانش‌آموز' },
  { id: 'sidaExport', titleFa: 'ارسال به سیدا' },
  { id: 'statusFunnel', titleFa: 'قیف وضعیت گردش‌کار' },
  { id: 'managerKartabl', titleFa: 'کارتابل مدیر' },
  { id: 'certificateCoverage', titleFa: 'پوشش گواهی' },
  { id: 'passFail', titleFa: 'قبولی / مردودی' },
  { id: 'geo', titleFa: 'تفکیک جغرافیایی' },
];

/** بارگذاری موازی سکشن‌ها و ادغام به شکل گزارش غنی */
export async function fetchHqGradeCertificateRichReport(
  params: HqGradeCertificateReportFilterParams,
): Promise<HqProcessRichAnalyticsBase & Record<string, unknown>> {
  const [summary, distributions, provinces, timeSeries] = await Promise.all([
    fetchHqGradeCertificateSummarySection(params),
    fetchHqGradeCertificateDistributionsSection(params),
    fetchHqGradeCertificateProvincesSection(params),
    fetchHqGradeCertificateTimeSeriesSection(params),
  ]);

  return {
    flowKey: String(summary.flowKey ?? 'grade-certificate'),
    flowTitleFa: String(summary.flowTitleFa ?? 'ثبت نمره و گواهینامه'),
    generatedAt: String(summary.generatedAt ?? new Date().toISOString()),
    window: (summary.window ?? {}) as HqProcessRichReportWindow,
    filters: summary.filters,
    overview: summary.overview ?? summary.summary,
    summary: summary.summary ?? summary.overview,
    contracts: summary.contracts,
    sidaExportByBase: summary.sidaExportByBase,
    statusFunnel: summary.statusFunnel,
    statusDistribution: summary.statusDistribution,
    managerKartabl: summary.managerKartabl,
    certificateCoverage: summary.certificateCoverage,
    passFailBreakdown: summary.passFailBreakdown,
    meta: summary.meta,
    locationScopeBreakdown: distributions.locationScopeBreakdown ?? {},
    distributions: distributions.distributions ?? [],
    byProvince: provinces.byProvince ?? [],
    byRegion: provinces.byRegion ?? [],
    bySchool: provinces.bySchool ?? [],
    provinceMap: provinces.provinceMap ?? [],
    geoBreakdown: provinces.geoBreakdown,
    timeBuckets: timeSeries.timeBuckets ?? [],
    timeSeries: timeSeries.timeSeries ?? [],
    sections: GRADE_CERTIFICATE_FLOW_SECTIONS,
    samples: [],
  };
}

export async function fetchHqProcessTerritoryBreakdown(
  process: ProcessKey,
  params: {
    level: 'region' | 'school';
    provincePath?: string | null;
    regionPath?: string | null;
    from?: string | null;
    to?: string | null;
    bucket?: HqInternshipAnalyticsBucket | null;
    schoolCode?: string | null;
    academicYear?: string | null;
    locationScope?: string | null;
    periodType?: string | null;
    majorId?: string | null;
    grade?: string | null;
    studentGender?: string | null;
    workflowStatus?: string | null;
  },
): Promise<HqProcessTerritoryBreakdownRow[]> {
  const data = await fetchProcessAnalyticsJson<{ rows: HqProcessTerritoryBreakdownRow[] }>(
    breakdownUrl(process, params),
    'تفکیک منطقه‌ای دریافت نشد',
  );
  return data.rows ?? [];
}

export async function fetchHqProcessProvinceTimeSeries(
  process: ProcessKey,
  params: {
    provincePath: string;
    from?: string | null;
    to?: string | null;
    bucket?: HqInternshipAnalyticsBucket | null;
    schoolCode?: string | null;
    academicYear?: string | null;
    locationScope?: string | null;
    periodType?: string | null;
    majorId?: string | null;
    grade?: string | null;
    studentGender?: string | null;
    workflowStatus?: string | null;
  },
): Promise<HqProcessTimeBucketRow[]> {
  const data = await fetchProcessAnalyticsJson<{ timeBuckets: HqProcessTimeBucketRow[] }>(
    timeSeriesUrl(process, params),
    'سری زمانی استان دریافت نشد',
  );
  return data.timeBuckets ?? [];
}
