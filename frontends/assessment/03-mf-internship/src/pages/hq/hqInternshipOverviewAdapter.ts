import { APP_API_BASE } from '../../api/config';
import type { HqAnalyticsReportKey } from './hqAnalyticsReportNav';

export type OverviewFilters = {
  academicYear: string;
  periodType: string;
  locationScope: string;
  provincePath: string;
  regionPath: string;
  studentGender: string;
  orgType: string;
  grade: string;
  majorId: string;
  schoolKey: string;
};

export type OverviewKpi = {
  id: string;
  label: string;
  value: number;
  format: 'number' | 'percent';
};

export type OverviewProcessRow = {
  key: Exclude<HqAnalyticsReportKey, 'overview' | 'performance'>;
  label: string;
  completed: number;
  incomplete: number;
  total: number;
  completedLabel: string;
  incompleteLabel: string;
};

export type OverviewPerformanceFunnelStep = {
  key: string;
  label: string;
  value: number;
  unitLabel: string;
  prevKey: string | null;
  prevLabel: string | null;
  prevValue: number | null;
  fromPrevPct: number | null;
  compareSentence: string | null;
};

export type OverviewTerritoryRow = {
  id: string;
  name: string;
  path: string;
  parentPath?: string;
  classes: number;
  students: number;
  placed: number;
  classified: number;
  permitsIssued: number;
  gradesRecorded: number;
};

export type OverviewComposition = {
  gender: Array<{ key: string; name: string; value: number }>;
  orgType: Array<{ key: string; name: string; value: number }>;
  locationScope: Array<{ key: string; name: string; value: number }>;
  periodType: Array<{ key: string; name: string; value: number }>;
  majors: Array<{ key: string; name: string; code: string; value: number }>;
  artTeacherMajors: Array<{ key: string; name: string; code: string; value: number }>;
};

export type OverviewMajorTerritoryRow = {
  id: string;
  name: string;
  path: string;
  parentPath?: string;
  value: number;
};

export type OverviewSidaGradeExport = {
  baseStudents: number;
  sent: number;
  failed: number;
  awaiting: number;
};

export type OverviewDashboardData = {
  generatedAt: string;
  kpis: OverviewKpi[];
  processes: OverviewProcessRow[];
  performanceProcesses: OverviewProcessRow[];
  performanceFunnel: OverviewPerformanceFunnelStep[];
  territories: OverviewTerritoryRow[];
  detailTables: {
    province: OverviewTerritoryRow[];
    region: OverviewTerritoryRow[];
    school: OverviewTerritoryRow[];
  };
  artTeacherDetailTables: {
    province: OverviewMajorTerritoryRow[];
    region: OverviewMajorTerritoryRow[];
    school: OverviewMajorTerritoryRow[];
  };
  composition: OverviewComposition;
  sidaGradeExport: OverviewSidaGradeExport;
  scopeLevel: 'country' | 'province' | 'region';
  notes: string[];
};

const emptyComposition = (): OverviewComposition => ({
  gender: [],
  orgType: [],
  locationScope: [],
  periodType: [],
  majors: [],
  artTeacherMajors: [],
});

export type OverviewLoadMode = 'full' | 'summary' | 'shell' | 'performance';

export type PerformanceCardKey =
  | 'location'
  | 'permit'
  | 'classification'
  | 'staff_educational'
  | 'staff_admin'
  | 'grade';

export const PERFORMANCE_CARD_KEYS: readonly PerformanceCardKey[] = [
  'location',
  'permit',
  'classification',
  'staff_educational',
  'staff_admin',
  'grade',
] as const;

export type LoadOverviewOptions = {
  /** performance | shell (KPI سریع) | summary | full */
  mode?: OverviewLoadMode;
  /** پیش‌فرض همان ۹۰s قبلی */
  timeoutMs?: number;
  /** فقط یک کارت گزارش عملکردی (بارگذاری پیش‌رونده) */
  performanceCard?: PerformanceCardKey;
};

/**
 * بارگذاری گزارش جامع از API سروری (تجمیع fail-closed با قلمرو session).
 * دیگر fan-out کلاینت / ماک‌دیتا / فیلتر قلمرو در مرورگر انجام نمی‌شود.
 * شامل `performanceProcesses` برای صفحهٔ جداگانهٔ گزارش عملکردی.
 */
export async function loadInternshipOverviewDashboard(
  filters: OverviewFilters,
  options: LoadOverviewOptions = {},
): Promise<OverviewDashboardData> {
  const mode: OverviewLoadMode =
    options.mode === 'performance' || options.mode === 'summary' || options.mode === 'shell'
      ? options.mode
      : 'full';
  const sp = new URLSearchParams();
  if (filters.academicYear) sp.set('academicYear', filters.academicYear);
  if (filters.periodType) sp.set('periodType', filters.periodType);
  if (filters.locationScope) sp.set('locationScope', filters.locationScope);
  if (filters.studentGender) sp.set('studentGender', filters.studentGender);
  if (filters.orgType) sp.set('orgType', filters.orgType);
  if (filters.grade) sp.set('grade', filters.grade);
  if (filters.majorId) sp.set('majorId', filters.majorId);
  if (filters.provincePath) sp.set('provincePath', filters.provincePath);
  if (filters.regionPath) sp.set('regionPath', filters.regionPath);
  if (filters.schoolKey) sp.set('schoolCode', filters.schoolKey);
  sp.set('mode', mode);
  if (mode === 'performance' && options.performanceCard) {
    sp.set('performanceCard', options.performanceCard);
  }

  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/overview-report${q ? `?${q}` : ''}`;
  const timeoutMs =
    options.timeoutMs ??
    (mode === 'performance' ? (options.performanceCard ? 120_000 : 180_000) : 90_000);

  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: OverviewDashboardData;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'گزارش جامع تحلیلی دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              'زمان انتظار برای گزارش جامع به پایان رسید. فیلترها را محدود کنید یا دوباره تلاش کنید.',
            ),
          ),
        timeoutMs,
      );
    }),
  ]);

  if (!raw?.data) {
    throw new Error('گزارش جامع تحلیلی دریافت نشد');
  }

  const data = raw.data;
  const sidaRaw = data.sidaGradeExport;
  return {
    generatedAt: data.generatedAt || new Date().toISOString(),
    kpis: Array.isArray(data.kpis) ? data.kpis : [],
    processes: Array.isArray(data.processes) ? data.processes : [],
    performanceProcesses: Array.isArray(data.performanceProcesses) ? data.performanceProcesses : [],
    performanceFunnel: Array.isArray(data.performanceFunnel)
      ? data.performanceFunnel.map((step) => ({
          key: String(step.key || ''),
          label: String(step.label || ''),
          value: Number(step.value) || 0,
          unitLabel: String(step.unitLabel || ''),
          prevKey: step.prevKey == null ? null : String(step.prevKey),
          prevLabel: step.prevLabel == null ? null : String(step.prevLabel),
          prevValue: step.prevValue == null ? null : Number(step.prevValue) || 0,
          fromPrevPct: step.fromPrevPct == null ? null : Number(step.fromPrevPct),
          compareSentence: step.compareSentence == null ? null : String(step.compareSentence),
        }))
      : [],
    territories: Array.isArray(data.territories) ? data.territories : [],
    detailTables: {
      province: Array.isArray(data.detailTables?.province) ? data.detailTables.province : [],
      region: Array.isArray(data.detailTables?.region) ? data.detailTables.region : [],
      school: Array.isArray(data.detailTables?.school) ? data.detailTables.school : [],
    },
    artTeacherDetailTables: {
      province: Array.isArray(data.artTeacherDetailTables?.province) ? data.artTeacherDetailTables.province : [],
      region: Array.isArray(data.artTeacherDetailTables?.region) ? data.artTeacherDetailTables.region : [],
      school: Array.isArray(data.artTeacherDetailTables?.school) ? data.artTeacherDetailTables.school : [],
    },
    composition: {
      ...emptyComposition(),
      ...(data.composition || {}),
      artTeacherMajors: Array.isArray(data.composition?.artTeacherMajors)
        ? data.composition.artTeacherMajors
        : [],
      majors: Array.isArray(data.composition?.majors) ? data.composition.majors : [],
    },
    sidaGradeExport: {
      baseStudents: Number(sidaRaw?.baseStudents) || 0,
      sent: Number(sidaRaw?.sent) || 0,
      failed: Number(sidaRaw?.failed) || 0,
      awaiting: Number(sidaRaw?.awaiting) || 0,
    },
    scopeLevel: data.scopeLevel === 'province' || data.scopeLevel === 'region' ? data.scopeLevel : 'country',
    notes: Array.isArray(data.notes) ? data.notes : [],
  };
}

/** حالت A — هر ردیف یک رشته×پایه داخل یک مدرسه */
export type SchoolMajorProgressRow = {
  provincePath: string;
  provinceName: string;
  regionPath: string;
  regionName: string;
  schoolPath: string;
  schoolName: string;
  schoolLocalId: string | null;
  schoolGender: 'male' | 'female' | 'both' | null;
  schoolGenderLabel: string;
  majorId: string;
  majorTitle: string;
  grade: '11' | '12' | '';
  gradeLabel: string;
  periodType: 'summer' | 'during_year' | '';
  periodTypeLabel: string;
  locationScope: 'inside_school' | 'outside_school' | '';
  locationScopeLabel: string;
  students: number;
  studentsSource: 'roster' | 'internship';
  placed: number;
  permitted: number;
  classified: number;
  gradesRecorded: number;
};

export type SchoolMajorProgressReport = {
  generatedAt: string;
  grain: 'school_major' | 'school_major_grade';
  academicYear: string;
  rosterStatus: 'ok' | 'partial' | 'unavailable';
  notes: string[];
  rows: SchoolMajorProgressRow[];
};

export async function loadSchoolMajorProgressReport(
  filters: OverviewFilters,
): Promise<SchoolMajorProgressReport> {
  const sp = new URLSearchParams();
  if (filters.academicYear) sp.set('academicYear', filters.academicYear);
  if (filters.periodType) sp.set('periodType', filters.periodType);
  if (filters.locationScope) sp.set('locationScope', filters.locationScope);
  if (filters.grade) sp.set('grade', filters.grade);
  if (filters.majorId) sp.set('majorId', filters.majorId);
  if (filters.studentGender === 'male' || filters.studentGender === 'female' || filters.studentGender === 'both') {
    sp.set('studentGender', filters.studentGender);
  }
  if (filters.provincePath) sp.set('provincePath', filters.provincePath);
  if (filters.regionPath) sp.set('regionPath', filters.regionPath);
  if (filters.schoolKey) sp.set('schoolCode', filters.schoolKey);

  const q = sp.toString();
  const url = `${APP_API_BASE}/hq/analytics/school-major-progress${q ? `?${q}` : ''}`;
  const timeoutMs = 90_000;

  const raw = await Promise.race([
    fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: SchoolMajorProgressReport;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        throw new Error(body.message || res.statusText || 'گزارش پیشرفت رشته‌های مدرسه دریافت نشد');
      }
      return body;
    }),
    new Promise<never>((_, reject) => {
      setTimeout(
        () =>
          reject(
            new Error(
              'زمان انتظار برای گزارش مدرسه×رشته به پایان رسید. استان یا منطقه را محدود کنید.',
            ),
          ),
        timeoutMs,
      );
    }),
  ]);

  if (!raw?.data) {
    throw new Error('گزارش پیشرفت رشته‌های مدرسه دریافت نشد');
  }

  const rows = Array.isArray(raw.data.rows) ? raw.data.rows : [];
  const periodFallback =
    filters.periodType === 'summer' || filters.periodType === 'during_year' ? filters.periodType : '';
  const locationFallback =
    filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
      ? filters.locationScope
      : '';
  const gradeFallback = filters.grade === '11' || filters.grade === '12' ? filters.grade : '';
  return {
    generatedAt: raw.data.generatedAt || new Date().toISOString(),
    grain: raw.data.grain === 'school_major_grade' ? 'school_major_grade' : 'school_major',
    academicYear: raw.data.academicYear || filters.academicYear || '',
    rosterStatus:
      raw.data.rosterStatus === 'partial' || raw.data.rosterStatus === 'unavailable'
        ? raw.data.rosterStatus
        : 'ok',
    notes: Array.isArray(raw.data.notes) ? raw.data.notes : [],
    rows: rows.map((row) => {
      const periodType =
        row.periodType === 'summer' || row.periodType === 'during_year'
          ? row.periodType
          : periodFallback;
      const locationScope =
        row.locationScope === 'inside_school' || row.locationScope === 'outside_school'
          ? row.locationScope
          : locationFallback;
      const grade = row.grade === '11' || row.grade === '12' ? row.grade : gradeFallback;
      return {
        provincePath: String(row.provincePath || ''),
        provinceName: String(row.provinceName || ''),
        regionPath: String(row.regionPath || ''),
        regionName: String(row.regionName || ''),
        schoolPath: String(row.schoolPath || ''),
        schoolName: String(row.schoolName || ''),
        schoolLocalId: row.schoolLocalId == null ? null : String(row.schoolLocalId),
        schoolGender:
          row.schoolGender === 'male' || row.schoolGender === 'female' || row.schoolGender === 'both'
            ? row.schoolGender
            : null,
        schoolGenderLabel: String(row.schoolGenderLabel || ''),
        majorId: String(row.majorId || ''),
        majorTitle: String(row.majorTitle || ''),
        grade,
        gradeLabel:
          String(row.gradeLabel || '') ||
          (grade === '11' ? 'یازدهم' : grade === '12' ? 'دوازدهم' : 'همه'),
        periodType,
        periodTypeLabel:
          String(row.periodTypeLabel || '') ||
          (periodType === 'summer' ? 'تابستان' : periodType === 'during_year' ? 'ضمن سال' : 'همه'),
        locationScope,
        locationScopeLabel:
          String(row.locationScopeLabel || '') ||
          (locationScope === 'inside_school'
            ? 'داخل'
            : locationScope === 'outside_school'
              ? 'خارج'
              : 'همه'),
        students: Number(row.students) || 0,
        studentsSource: row.studentsSource === 'internship' ? 'internship' : 'roster',
        placed: Number(row.placed) || 0,
        permitted: Number(row.permitted) || 0,
        classified: Number(row.classified) || 0,
        gradesRecorded: Number(row.gradesRecorded) || 0,
      };
    }),
  };
}
