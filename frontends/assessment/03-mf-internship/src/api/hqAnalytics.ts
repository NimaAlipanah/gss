import { APP_API_BASE } from './config';

const HQ_LOCATION_ANALYTICS_TIMEOUT_MS = 60_000;

async function fetchHqLocationAnalyticsJson<T>(url: string, fallbackMessage: string): Promise<T> {
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: T;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || fallbackMessage);
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              'زمان انتظار برای گزارش تحلیلی ثبت محل به پایان رسید (بیش از ۶۰ ثانیه). فیلتر بازهٔ تاریخ را محدود کنید یا دوباره تلاش کنید.',
            ),
          ),
        HQ_LOCATION_ANALYTICS_TIMEOUT_MS,
      );
    }),
  ]);
  if (!raw?.data) throw new Error(fallbackMessage);
  return raw.data;
}

export type HqInternshipAnalyticsBucket = 'day' | 'week' | 'month';

export type HqInternshipAnalyticsSummary = {
  cohortPermitRequests: number;
  issued: number;
  rejected: number;
  managerPending: number;
  regionReview: number;
  provinceReview: number;
  hqReview: number;
  workflowOther: number;
  inWorkflow: number;
  grade10: number;
  grade11: number;
  grade12: number;
  gradeOther: number;
  branchIndustry: number;
  branchArt: number;
  branchServices: number;
  branchAgriculture: number;
  branchUnknown: number;
  periodSummer: number;
  periodDuringYear: number;
  periodUnknown: number;
  locationInside: number;
  locationOutside: number;
  locationUnknown: number;
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
  totalCourseHours: number;
  avgCourseHours: number;
  withCourseHours: number;
};

export type HqInternshipAnalyticsByBranchRow = {
  branchKey: string;
  branchTitle: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsByAcademicYearRow = {
  academicYear: string;
  permitRequests: number;
  issued: number;
  rejected: number;
};

export type HqInternshipAnalyticsByMajorRow = {
  majorId: string;
  majorTitle: string;
  permitRequests: number;
  issued: number;
  rejected: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsWorkflowCounts = {
  permitRequests: number;
  issued: number;
  rejected: number;
  managerPending: number;
  regionReview: number;
  provinceReview: number;
  hqReview: number;
  workflowOther: number;
  inWorkflow: number;
};

export type HqInternshipAnalyticsByProvinceRow = HqInternshipAnalyticsWorkflowCounts & {
  provincePath: string;
  provinceName: string | null;
  provinceLocalId: string | null;
  grade11: number;
  grade11Issued: number;
  grade11Rejected: number;
  grade12: number;
  grade12Issued: number;
  grade12Rejected: number;
  byGrade: Record<string, { submitted: number; issued: number; rejected: number }>;
};

export type HqInternshipAnalyticsByRegionRow = HqInternshipAnalyticsWorkflowCounts & {
  regionPath: string;
  regionName: string | null;
  regionLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
};

export type HqInternshipAnalyticsBySchoolRow = HqInternshipAnalyticsWorkflowCounts & {
  schoolKey: string;
  schoolName: string | null;
  schoolLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  regionPath?: string | null;
  regionName?: string | null;
  regionLocalId?: string | null;
};

export type HqInternshipAnalyticsTimeBucketRow = {
  start: string;
  permitRequests: number;
};

export type HqInternshipAnalyticsReportData = {
  generatedAt: string;
  window: {
    from: string | null;
    to: string | null;
    bucket: HqInternshipAnalyticsBucket;
    academicYear: string | null;
    periodType: string | null;
    locationScope: string | null;
    studentGender: string | null;
    majorId: string | null;
  };
  totalsAllInWindow: number;
  summary: HqInternshipAnalyticsSummary;
  byProvince: HqInternshipAnalyticsByProvinceRow[];
  byRegion: HqInternshipAnalyticsByRegionRow[];
  bySchool: HqInternshipAnalyticsBySchoolRow[];
  byMajor: HqInternshipAnalyticsByMajorRow[];
  byBranch: HqInternshipAnalyticsByBranchRow[];
  byAcademicYear: HqInternshipAnalyticsByAcademicYearRow[];
  timeBuckets: HqInternshipAnalyticsTimeBucketRow[];
  meta: {
    territoryScope: {
      actor: 'hq' | 'province' | 'region';
      orgPrefix: string | null;
      provincePath: string | null;
      regionPath: string | null;
    };
    notesFa: string[];
  };
};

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

export async function fetchHqInternshipAnalyticsReport(params: {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.bucket) sp.set('bucket', params.bucket);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.majorId) sp.set('majorId', params.majorId);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-report${q ? `?${q}` : ''}`;
  const timeoutMs = 60_000;
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: HqInternshipAnalyticsReportData;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'گزارش تحلیلی دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error('زمان انتظار برای گزارش تحلیلی به پایان رسید؛ سرویس کارورزی را بررسی کنید.')),
        timeoutMs,
      );
    }),
  ]);
  if (!raw?.data) throw new Error('گزارش تحلیلی دریافت نشد');
  return raw.data;
}

export type HqInternshipAnalyticsFilterParams = {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  /** اسکوپ دریل‌داون استان / منطقه / مدرسه */
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
};

export type HqInternshipAnalyticsSummarySection = {
  generatedAt: string;
  window: HqInternshipAnalyticsReportData['window'];
  totalsAllInWindow: number;
  summary: HqInternshipAnalyticsSummary;
  meta: HqInternshipAnalyticsReportData['meta'];
};

export type HqInternshipAnalyticsDistributionsSection = {
  generatedAt: string;
  window: HqInternshipAnalyticsReportData['window'];
  byAcademicYear: HqInternshipAnalyticsByAcademicYearRow[];
};

export type HqInternshipAnalyticsProvincesSection = {
  generatedAt: string;
  window: HqInternshipAnalyticsReportData['window'];
  byProvince: HqInternshipAnalyticsByProvinceRow[];
};

export type HqInternshipAnalyticsTimeSeriesSection = {
  generatedAt: string;
  window: HqInternshipAnalyticsReportData['window'];
  timeBuckets: HqInternshipAnalyticsTimeBucketRow[];
};

export type HqInternshipAnalyticsDetailsSection = {
  generatedAt: string;
  window: HqInternshipAnalyticsReportData['window'];
  kind: 'majors' | 'branches';
  limit: number;
  totalCount: number;
  byMajor: HqInternshipAnalyticsByMajorRow[];
  byBranch: HqInternshipAnalyticsByBranchRow[];
};

function permitSectionUrl(path: string, params: HqInternshipAnalyticsFilterParams, extra?: Record<string, string>) {
  const sp = new URLSearchParams();
  appendHqInternshipAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) sp.set(k, v);
    }
  }
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/permit-report/${path}${q ? `?${q}` : ''}`;
}

async function fetchHqInternshipSectionJson<T>(url: string, fallbackMessage: string): Promise<T> {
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
      setTimeout(
        () => reject(new Error('زمان انتظار برای گزارش تحلیلی مجوز به پایان رسید؛ دوباره تلاش کنید.')),
        timeoutMs,
      );
    }),
  ]);
  if (!raw?.data) throw new Error(fallbackMessage);
  return raw.data;
}

export async function fetchHqInternshipAnalyticsSummary(
  params: HqInternshipAnalyticsFilterParams,
): Promise<HqInternshipAnalyticsSummarySection> {
  return fetchHqInternshipSectionJson(permitSectionUrl('summary', params), 'خلاصهٔ گزارش مجوز دریافت نشد');
}

export async function fetchHqInternshipAnalyticsDistributions(
  params: HqInternshipAnalyticsFilterParams,
): Promise<HqInternshipAnalyticsDistributionsSection> {
  return fetchHqInternshipSectionJson(permitSectionUrl('distributions', params), 'توزیع‌های گزارش مجوز دریافت نشد');
}

export async function fetchHqInternshipAnalyticsProvinces(
  params: HqInternshipAnalyticsFilterParams,
): Promise<HqInternshipAnalyticsProvincesSection> {
  return fetchHqInternshipSectionJson(permitSectionUrl('provinces', params), 'آمار استانی مجوز دریافت نشد');
}

export async function fetchHqInternshipAnalyticsSectionTimeSeries(
  params: HqInternshipAnalyticsFilterParams,
): Promise<HqInternshipAnalyticsTimeSeriesSection> {
  return fetchHqInternshipSectionJson(permitSectionUrl('time-series', params), 'روند زمانی مجوز دریافت نشد');
}

export async function fetchHqInternshipAnalyticsDetails(
  params: HqInternshipAnalyticsFilterParams & {
    kind: 'majors' | 'branches';
    limit?: number | null;
    all?: boolean;
  },
): Promise<HqInternshipAnalyticsDetailsSection> {
  const extra: Record<string, string> = { kind: params.kind };
  if (params.all || params.limit === 0) {
    extra.all = '1';
  } else if (params.limit != null && params.limit > 0) {
    extra.limit = String(params.limit);
  } else {
    extra.limit = '20';
  }
  if (params.all) extra.all = '1';
  return fetchHqInternshipSectionJson(permitSectionUrl('details', params, extra), 'جزئیات گزارش مجوز دریافت نشد');
}

export type HqInternshipAnalyticsTerritoryBreakdownLevel = 'region' | 'school';

export type HqInternshipAnalyticsNationwideExportData = {
  byRegion: HqInternshipAnalyticsByRegionRow[];
  bySchool: HqInternshipAnalyticsBySchoolRow[];
  generatedAt: string;
  window: { from: string | null; to: string | null };
};

function appendHqInternshipAnalyticsFilterParams(
  sp: URLSearchParams,
  params: {
    from?: string | null;
    to?: string | null;
    academicYear?: string | null;
    periodType?: string | null;
    locationScope?: string | null;
    studentGender?: string | null;
    majorId?: string | null;
    provincePath?: string | null;
    regionPath?: string | null;
    schoolCode?: string | null;
  },
): void {
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.majorId) sp.set('majorId', params.majorId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
}

export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: 'region';
  provincePath: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsByRegionRow[]>;
export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: 'school';
  regionPath: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsBySchoolRow[]>;
export async function fetchHqInternshipAnalyticsTerritoryBreakdown(params: {
  level: HqInternshipAnalyticsTerritoryBreakdownLevel;
  provincePath?: string;
  regionPath?: string;
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsByRegionRow[] | HqInternshipAnalyticsBySchoolRow[]> {
  const sp = new URLSearchParams();
  sp.set('level', params.level);
  if (params.level === 'region') {
    if (!params.provincePath) throw new Error('provincePath الزامی است');
    sp.set('provincePath', params.provincePath);
  } else {
    if (!params.regionPath) throw new Error('regionPath الزامی است');
    sp.set('regionPath', params.regionPath);
  }
  appendHqInternshipAnalyticsFilterParams(sp, params);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-territory-breakdown${q ? `?${q}` : ''}`;
  const raw = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: { rows?: HqInternshipAnalyticsByRegionRow[] | HqInternshipAnalyticsBySchoolRow[] };
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'آمار منطقه/مدرسه دریافت نشد');
    }
    return body;
  });
  if (!raw?.data?.rows) throw new Error('آمار منطقه/مدرسه دریافت نشد');
  return raw.data.rows;
}

export async function fetchHqInternshipAnalyticsProvinceTimeSeries(params: {
  provincePath: string;
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
}): Promise<HqInternshipAnalyticsTimeBucketRow[]> {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  appendHqInternshipAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-time-series${q ? `?${q}` : ''}`;
  const raw = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: { timeBuckets?: HqInternshipAnalyticsTimeBucketRow[] };
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'سری زمانی استان دریافت نشد');
    }
    return body;
  });
  if (!raw?.data?.timeBuckets) {
    throw new Error(typeof raw?.message === 'string' ? raw.message : 'سری زمانی استان دریافت نشد');
  }
  return raw.data.timeBuckets;
}

export async function fetchHqInternshipAnalyticsNationwideExport(params: {
  from?: string | null;
  to?: string | null;
  academicYear?: string | null;
  periodType?: string | null;
  locationScope?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  /** فیلتر UI — فقط مناطق/مدارس همین استان */
  provincePath?: string | null;
}): Promise<HqInternshipAnalyticsNationwideExportData> {
  const sp = new URLSearchParams();
  appendHqInternshipAnalyticsFilterParams(sp, params);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/permit-nationwide-export${q ? `?${q}` : ''}`;
  const timeoutMs = 180_000;
  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: HqInternshipAnalyticsNationwideExportData;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'آمار سراسری منطقه/مدرسه دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              'زمان انتظار برای دریافت آمار مناطق و مدارس به پایان رسید؛ دوباره تلاش کنید یا فیلترها را محدود کنید.',
            ),
          ),
        timeoutMs,
      );
    }),
  ]);
  if (!raw?.data) throw new Error('آمار سراسری منطقه/مدرسه دریافت نشد');
  return raw.data;
}

export type HqLocationAnalyticsSummary = {
  cohortRegistrations: number;
  approved: number;
  rejected: number;
  returned: number;
  submittedPending: number;
  managerAssigned: number;
  studentSelf: number;
  grade10: number;
  grade11: number;
  grade12: number;
  gradeOther: number;
  locationInside: number;
  locationOutside: number;
  locationUnknown: number;
  orgPrivate: number;
  orgGovernmental: number;
  orgUnknown: number;
  periodSummer: number;
  periodDuringYear: number;
  periodUnknown: number;
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
  approvalInside: number;
  approvalOutside: number;
  approvalUnknown: number;
  registrationsTotal: number;
};

export type HqLocationAnalyticsWorkflowCounts = {
  registrations: number;
  approved: number;
  rejected: number;
  returned: number;
  submittedPending: number;
  inReview: number;
  managerAssigned: number;
  studentSelf: number;
};

export type HqLocationAnalyticsByProvinceRow = HqLocationAnalyticsWorkflowCounts & {
  provincePath: string;
  provinceName: string | null;
  provinceLocalId: string | null;
  grade11: number;
  grade11Approved: number;
  grade11Rejected: number;
  grade12: number;
  grade12Approved: number;
  grade12Rejected: number;
  byGrade: Record<string, { registrations: number; approved: number; rejected: number }>;
};

export type HqLocationAnalyticsByRegionRow = HqLocationAnalyticsWorkflowCounts & {
  regionPath: string;
  regionName: string | null;
  regionLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
};

export type HqLocationAnalyticsBySchoolRow = HqLocationAnalyticsWorkflowCounts & {
  schoolKey: string;
  schoolName: string | null;
  schoolLocalId: string | null;
  provincePath?: string | null;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  regionPath?: string | null;
  regionName?: string | null;
  regionLocalId?: string | null;
};

export type HqLocationAnalyticsByOrgTypeRow = {
  orgType: string;
  orgTypeTitle: string;
  registrations: number;
  approved: number;
  rejected: number;
  submittedPending: number;
};

export type HqLocationAnalyticsByAcademicYearRow = {
  academicYear: string;
  registrations: number;
  approved: number;
  rejected: number;
};

export type HqLocationAnalyticsByMajorRow = {
  majorId: string;
  majorTitle: string;
  registrations: number;
  approved: number;
  rejected: number;
  submittedPending: number;
};

export type HqLocationAnalyticsByActivityFieldRow = {
  activityField: string;
  registrations: number;
  approved: number;
  rejected: number;
  submittedPending: number;
};

export type HqLocationAnalyticsTimeBucketRow = {
  start: string;
  registrations: number;
};

/** مقایسه مشارکت ثبت محل نسبت به پایهٔ انتخاب واحد سیدا */
export type HqLocationAnalyticsParticipation = {
  sidaBaseStudents: number;
  locationRequests: number;
  locationApproved: number;
  notYetPlaced: number;
  requestsOfBasePct: number;
  approvedOfBasePct: number;
};

export type HqLocationAnalyticsReportData = {
  generatedAt: string;
  window: {
    from: string | null;
    to: string | null;
    bucket: HqInternshipAnalyticsBucket;
    academicYear: string | null;
    locationScope: string | null;
    orgType: string | null;
    grade: string | null;
    assignedByManager: boolean | null;
    periodType: string | null;
    studentGender: string | null;
    majorId: string | null;
    activityField: string | null;
    approvalPath: string | null;
  };
  totalsAllInWindow: number;
  summary: HqLocationAnalyticsSummary;
  /** پایهٔ سیدا و درصد مشارکت — همیشه هم‌قلمرو با گزارش (نه فیلتر نمایشی استان در UI) */
  participation?: HqLocationAnalyticsParticipation | null;
  byProvince: HqLocationAnalyticsByProvinceRow[];
  byRegion: HqLocationAnalyticsByRegionRow[];
  bySchool: HqLocationAnalyticsBySchoolRow[];
  byOrgType: HqLocationAnalyticsByOrgTypeRow[];
  byAcademicYear: HqLocationAnalyticsByAcademicYearRow[];
  byMajor: HqLocationAnalyticsByMajorRow[];
  byActivityField: HqLocationAnalyticsByActivityFieldRow[];
  timeBuckets: HqLocationAnalyticsTimeBucketRow[];
  meta: HqInternshipAnalyticsReportData['meta'];
};

function appendHqLocationAnalyticsFilterParams(
  sp: URLSearchParams,
  params: {
    from?: string | null;
    to?: string | null;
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
  },
): void {
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  if (params.orgType) sp.set('orgType', params.orgType);
  if (params.grade) sp.set('grade', params.grade);
  if (params.assignedByManager === true) sp.set('assignedByManager', 'manager');
  if (params.assignedByManager === false) sp.set('assignedByManager', 'student');
  if (params.periodType) sp.set('periodType', params.periodType);
  if (params.studentGender) sp.set('studentGender', params.studentGender);
  if (params.majorId) sp.set('majorId', params.majorId);
  if (params.activityField) sp.set('activityField', params.activityField);
  if (params.approvalPath) sp.set('approvalPath', params.approvalPath);
}

export type HqLocationAnalyticsFilterParams = {
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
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

export async function fetchHqLocationAnalyticsReport(
  params: HqLocationAnalyticsFilterParams,
): Promise<HqLocationAnalyticsReportData> {
  const sp = new URLSearchParams();
  appendHqLocationAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/location-report${q ? `?${q}` : ''}`;
  return fetchHqLocationAnalyticsJson<HqLocationAnalyticsReportData>(url, 'گزارش تحلیلی ثبت محل دریافت نشد');
}

export type HqLocationAnalyticsSummarySection = {
  generatedAt: string;
  window: HqLocationAnalyticsReportData['window'];
  totalsAllInWindow: number;
  summary: HqLocationAnalyticsSummary;
  participation?: HqLocationAnalyticsParticipation | null;
  meta: HqLocationAnalyticsReportData['meta'];
};

export type HqLocationAnalyticsDistributionsSection = {
  generatedAt: string;
  window: HqLocationAnalyticsReportData['window'];
  byOrgType: HqLocationAnalyticsByOrgTypeRow[];
  byAcademicYear: HqLocationAnalyticsByAcademicYearRow[];
};

export type HqLocationAnalyticsProvincesSection = {
  generatedAt: string;
  window: HqLocationAnalyticsReportData['window'];
  byProvince: HqLocationAnalyticsByProvinceRow[];
};

export type HqLocationAnalyticsTimeSeriesSection = {
  generatedAt: string;
  window: HqLocationAnalyticsReportData['window'];
  timeBuckets: HqLocationAnalyticsTimeBucketRow[];
};

export type HqLocationAnalyticsDetailsSection = {
  generatedAt: string;
  window: HqLocationAnalyticsReportData['window'];
  kind: 'majors' | 'activityFields';
  limit: number;
  totalCount: number;
  byMajor: HqLocationAnalyticsByMajorRow[];
  byActivityField: HqLocationAnalyticsByActivityFieldRow[];
};

function locationSectionUrl(path: string, params: HqLocationAnalyticsFilterParams, extra?: Record<string, string>) {
  const sp = new URLSearchParams();
  appendHqLocationAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) sp.set(k, v);
    }
  }
  const q = sp.toString();
  return `${APP_API_BASE}/hq/analytics/location-report/${path}${q ? `?${q}` : ''}`;
}

export async function fetchHqLocationAnalyticsSummary(
  params: HqLocationAnalyticsFilterParams,
): Promise<HqLocationAnalyticsSummarySection> {
  return fetchHqLocationAnalyticsJson(
    locationSectionUrl('summary', params),
    'خلاصهٔ گزارش ثبت محل دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsDistributions(
  params: HqLocationAnalyticsFilterParams,
): Promise<HqLocationAnalyticsDistributionsSection> {
  return fetchHqLocationAnalyticsJson(
    locationSectionUrl('distributions', params),
    'توزیع‌های گزارش ثبت محل دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsProvinces(
  params: HqLocationAnalyticsFilterParams,
): Promise<HqLocationAnalyticsProvincesSection> {
  return fetchHqLocationAnalyticsJson(
    locationSectionUrl('provinces', params),
    'آمار استانی ثبت محل دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsSectionTimeSeries(
  params: HqLocationAnalyticsFilterParams,
): Promise<HqLocationAnalyticsTimeSeriesSection> {
  return fetchHqLocationAnalyticsJson(
    locationSectionUrl('time-series', params),
    'روند زمانی ثبت محل دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsDetails(
  params: HqLocationAnalyticsFilterParams & {
    kind: 'majors' | 'activityFields';
    limit?: number | null;
    all?: boolean;
  },
): Promise<HqLocationAnalyticsDetailsSection> {
  const extra: Record<string, string> = { kind: params.kind };
  if (params.all || params.limit === 0 || params.limit == null && params.all) {
    extra.all = '1';
  } else if (params.limit != null && params.limit > 0) {
    extra.limit = String(params.limit);
  } else {
    extra.limit = '20';
  }
  if (params.all) extra.all = '1';
  return fetchHqLocationAnalyticsJson(
    locationSectionUrl('details', params, extra),
    'جزئیات گزارش ثبت محل دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsTerritoryBreakdown(params: {
  level: 'region';
  provincePath: string;
  from?: string | null;
  to?: string | null;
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
}): Promise<HqLocationAnalyticsByRegionRow[]>;
export async function fetchHqLocationAnalyticsTerritoryBreakdown(params: {
  level: 'school';
  regionPath: string;
  from?: string | null;
  to?: string | null;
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
}): Promise<HqLocationAnalyticsBySchoolRow[]>;
export async function fetchHqLocationAnalyticsTerritoryBreakdown(params: {
  level: 'region' | 'school';
  provincePath?: string;
  regionPath?: string;
  from?: string | null;
  to?: string | null;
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
}): Promise<HqLocationAnalyticsByRegionRow[] | HqLocationAnalyticsBySchoolRow[]> {
  const sp = new URLSearchParams();
  sp.set('level', params.level);
  if (params.level === 'region') {
    if (!params.provincePath) throw new Error('provincePath الزامی است');
    sp.set('provincePath', params.provincePath);
  } else {
    if (!params.regionPath) throw new Error('regionPath الزامی است');
    sp.set('regionPath', params.regionPath);
  }
  appendHqLocationAnalyticsFilterParams(sp, params);
  const url = `${APP_API_BASE}/hq/analytics/location-territory-breakdown?${sp.toString()}`;
  const data = await fetchHqLocationAnalyticsJson<{
    rows?: HqLocationAnalyticsByRegionRow[] | HqLocationAnalyticsBySchoolRow[];
  }>(url, 'آمار منطقه/مدرسه ثبت محل دریافت نشد');
  if (!data?.rows) throw new Error('آمار منطقه/مدرسه ثبت محل دریافت نشد');
  return data.rows;
}

export async function fetchHqLocationAnalyticsProvinceTimeSeries(params: {
  provincePath: string;
  from?: string | null;
  to?: string | null;
  bucket?: HqInternshipAnalyticsBucket;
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
}): Promise<HqLocationAnalyticsTimeBucketRow[]> {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  appendHqLocationAnalyticsFilterParams(sp, params);
  if (params.bucket) sp.set('bucket', params.bucket);
  const url = `${APP_API_BASE}/hq/analytics/location-time-series?${sp.toString()}`;
  const data = await fetchHqLocationAnalyticsJson<{
    timeBuckets?: HqLocationAnalyticsTimeBucketRow[];
    message?: string;
  }>(url, 'سری زمانی ثبت محل دریافت نشد');
  if (!data?.timeBuckets) throw new Error('سری زمانی ثبت محل دریافت نشد');
  return data.timeBuckets;
}

export type HqLocationAnalyticsNationwideExportData = {
  byRegion: HqLocationAnalyticsByRegionRow[];
  bySchool: HqLocationAnalyticsBySchoolRow[];
  generatedAt: string;
  window: { from: string | null; to: string | null };
};

export type HqClassificationAnalyticsReportData = {
  flowKey: string;
  flowTitleFa: string;
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    academicYear: string | null;
    locationScope: string | null;
  };
  /** ساختار بخشی جدید (اختیاری برای سازگاری عقب‌رو) */
  overview?: {
    total: number;
    complete: number;
    inProgress: number;
    missingSupervisor: number;
    totalStudents: number;
  };
  statusDistribution?: Array<{ key: string; count: number }>;
  locationScopeBreakdown?: Array<{ key: string; count: number }>;
  geoBreakdown?: {
    byProvince: Array<{ name: string; count: number }>;
    byRegion: Array<{ name: string; count: number }>;
  };
  f07Readiness?: {
    ready: number;
    incomplete: number;
    supervisorAssigned: number;
    complete: number;
    byClassStaffStatus: Record<string, number>;
  };
  sections?: Array<{ id: string; titleFa: string }>;
  summary: {
    totalClasses: number;
    totalStudents: number;
    completed: number;
    draft: number;
    inProgress?: number;
    missingSupervisor?: number;
    byStatus: Record<string, number>;
    byLocationScope: Record<string, number>;
    byProvince: Record<string, number>;
  };
  recentClasses: Array<{
    operationalClassId: string;
    className: string;
    school: string;
    province: string;
    region: string;
    major: string;
    grade: string;
    academicYear: string;
    locationScope: string;
    periodType: string;
    status: string;
    classificationComplete: boolean;
    classStaffStatus: string;
    studentCount: number;
    updatedAt: string;
  }>;
  timeSeries: Array<{ date: string; count: number }>;
};

export async function fetchHqClassificationAnalyticsReport(params: {
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  locationScope?: string | null;
}): Promise<HqClassificationAnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/classification-report${q ? `?${q}` : ''}`;
  return fetchHqLocationAnalyticsJson<HqClassificationAnalyticsReportData>(url, 'گزارش تحلیلی کلاس‌بندی دریافت نشد');
}

export type HqStaffAssignmentAnalyticsReportData = {
  flowKey: string;
  flowTitleFa: string;
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    academicYear: string | null;
    workflowStatus: string | null;
  };
  totals: {
    profiles: number;
    adminLines: number;
    submittedToRegion: number;
    regionReturned: number;
    hrmQueuedOrSent: number;
    locked: number;
  };
  summary?: HqStaffAssignmentAnalyticsReportData['totals'];
  statusFunnel: Record<string, number>;
  regionKartabl: {
    pending: number;
    returned: number;
    returnRate: number;
  };
  hourCapUtilization: {
    avgAllocatedRatio: number;
    avgAllocatedHours: number;
    avgTotalCapHours: number;
    nearCap: number;
    nearCapRatioThreshold: number;
    schoolsWithReadyClassesButNoAllocation: number;
  };
  hrm?: {
    draft: number;
    queued: number;
    success: number;
    fail: number;
  };
  supervisorBlockers: {
    schoolCount: number;
    samples: Array<{
      schoolOrgPath: string;
      school: string;
      province: string;
      region: string;
      blockedClasses: number;
    }>;
  };
  byProvince: Array<{ name: string; count: number }>;
  byRegion: Array<{ name: string; count: number }>;
  sections?: Array<{ id: string; titleFa: string }>;
  samples: Array<{
    profileId: string;
    coursePermissionId: string;
    schoolOrgPath: string;
    school: string;
    province: string;
    region: string;
    academicYear: string;
    workflowStatus: string;
    hourCapTotal: number;
    hourCapAllocated: number;
    adminLineCount: number;
    hrmStatus: string;
    regionStatus: string;
    updatedAt: string;
  }>;
};

export async function fetchHqStaffAssignmentAnalyticsReport(params: {
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  workflowStatus?: string | null;
}): Promise<HqStaffAssignmentAnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/staff-assignment-report${q ? `?${q}` : ''}`;
  return fetchHqLocationAnalyticsJson<HqStaffAssignmentAnalyticsReportData>(
    url,
    'گزارش تحلیلی تخصیص نیروی اداری دریافت نشد',
  );
}

export type HqGradeCertificateAnalyticsReportData = {
  flowKey: string;
  flowTitleFa: string;
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    academicYear: string | null;
    workflowStatus: string | null;
    locationScope: string | null;
  };
  overview: {
    totalProfiles: number;
    totalStudents: number;
    managerApproved: number;
    pendingManagerReview: number;
    returnedToRoles: number;
    notStarted: number;
    inProgress: number;
    passStudents: number;
    failStudents: number;
    certificatesIssued: number;
    profilesWithCertificates: number;
    profilesFullyApproved: number;
  };
  summary?: HqGradeCertificateAnalyticsReportData['overview'];
  statusFunnel: Record<string, number>;
  statusDistribution: Array<{ key: string; count: number }>;
  managerKartabl: {
    pending: number;
    returned: number;
    returnRate: number;
    approved: number;
  };
  certificateCoverage: {
    passStudents: number;
    certificatesIssued: number;
    coverageRate: number;
    profilesWithCertificates: number;
    profilesFullyApproved: number;
  };
  passFailBreakdown: {
    pass: number;
    fail: number;
    undecided: number;
  };
  locationScopeBreakdown: Array<{ key: string; count: number }>;
  geoBreakdown: {
    byProvince: Array<{ name: string; count: number }>;
    byRegion: Array<{ name: string; count: number }>;
  };
  byProvince: Array<{ name: string; count: number }>;
  byRegion: Array<{ name: string; count: number }>;
  sections?: Array<{ id: string; titleFa: string }>;
  samples: Array<{
    profileId: string;
    operationalClassId: string;
    className: string;
    school: string;
    province: string;
    region: string;
    major: string;
    grade: string;
    academicYear: string;
    locationScope: string;
    periodType: string;
    workflowStatus: string;
    managerDecision: string;
    studentCount: number;
    studentsCompleteCount: number;
    passCount: number;
    failCount: number;
    certificateCount: number;
    updatedAt: string;
  }>;
  timeSeries: Array<{ date: string; count: number }>;
};

export async function fetchHqGradeCertificateAnalyticsReport(params: {
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
  academicYear?: string | null;
  workflowStatus?: string | null;
  locationScope?: string | null;
}): Promise<HqGradeCertificateAnalyticsReportData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
  if (params.locationScope) sp.set('locationScope', params.locationScope);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/grade-certificate-report${q ? `?${q}` : ''}`;
  return fetchHqLocationAnalyticsJson<HqGradeCertificateAnalyticsReportData>(
    url,
    'گزارش تحلیلی ثبت نمره و گواهینامه دریافت نشد',
  );
}

export async function fetchHqLocationAnalyticsNationwideExport(params: {
  from?: string | null;
  to?: string | null;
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
  provincePath?: string;
}): Promise<HqLocationAnalyticsNationwideExportData> {
  const sp = new URLSearchParams();
  appendHqLocationAnalyticsFilterParams(sp, params);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/location-nationwide-export${q ? `?${q}` : ''}`;
  return fetchHqLocationAnalyticsJson<HqLocationAnalyticsNationwideExportData>(url, 'خروجی سراسری ثبت محل دریافت نشد');
}
