import { getMeduSidaConfig, resolveSidaUpstreamPath } from './config.js';
import { meduSidaFetchError, SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA } from './fetchErrors.js';
import { cacheGetOrSet, sidaSchoolCapacityCacheKey } from '../../lib/redisHttpCache/index.js';
import { ttlSidaSchoolCapacitySeconds } from '../../lib/redisHttpCache/ttl.js';

const SIDA_CAPACITY_PATH = '/services/sida/api/school/GetSchoolCapacityByIdAndRegion';
const SIDA_CAPACITY_AUTO_RETRY_ATTEMPTS = 3;
const SIDA_CAPACITY_AUTO_RETRY_DELAY_MS = 400;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface SidaCapacityListItem {
  majorId: number;
  gradeTypeId: number;
  capacity: number;
}

export interface SidaSchoolCapacityRow {
  timeYearTypeId?: number;
  timeDoreTypeId?: number;
  timeDoreTypeTitle?: string;
  regionId?: number;
  schoolId?: number;
  schoolTitle?: string;
  stageTypeId?: number;
  stageTypeTitle?: string;
  capacityList?: SidaCapacityListItem[];
}

export interface SidaSchoolCapacityResponse {
  data?: SidaSchoolCapacityRow[];
  message?: string | null;
  resultCode?: number;
}

export type MajorsByGrade = Record<string, Array<{ majorId: string; capacity: number }>>;

/** فقط پایه‌های مجاز کارورزی/کارآموزی هنرستان */
export const INTERNSHIP_PERMIT_GRADE_KEYS = ['11', '12'] as const;

export function isInternshipPermitGradeKey(gradeKey: string): boolean {
  return (INTERNSHIP_PERMIT_GRADE_KEYS as readonly string[]).includes(String(gradeKey).trim());
}

export function filterMajorsByGradeToPermitGrades(majorsByGrade: MajorsByGrade): MajorsByGrade {
  const out: MajorsByGrade = {};
  for (const key of INTERNSHIP_PERMIT_GRADE_KEYS) {
    if (majorsByGrade[key]?.length) out[key] = majorsByGrade[key]!;
  }
  return out;
}

export function isMajorsByGradeEmpty(majorsByGrade: MajorsByGrade | null | undefined): boolean {
  if (!majorsByGrade || typeof majorsByGrade !== 'object') return true;
  return !Object.keys(majorsByGrade).some((k) => (majorsByGrade[k]?.length ?? 0) > 0);
}

export type SchoolCapacitySource = 'sida' | 'sida_dev_fallback';

/** وقتی سیدا پاسخ می‌دهد ولی پایه ۱۱/۱۲ در majorsByGrade نیست. */
export const SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA =
  'در سیدا برای پایه یازدهم و دوازدهم رشته‌ای دریافت نشد.';

export { SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA } from './fetchErrors.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** شناسه سیدا: ضمن‌سال = 1، تابستان = 2 (GetSchoolCapacityByIdAndRegion). */
export const SIDA_TIME_DORE_DURING_YEAR = 1;
export const SIDA_TIME_DORE_SUMMER = 2;
export const SIDA_PERMIT_TIME_DORE_TYPE_IDS = [
  SIDA_TIME_DORE_DURING_YEAR,
  SIDA_TIME_DORE_SUMMER,
] as const;

export type SidaPermitTimeDoreTypeId = (typeof SIDA_PERMIT_TIME_DORE_TYPE_IDS)[number];

/** ضمن‌سال → 1، تابستان → 2. برای ظرفیت مجوز زمان‌بندی دیگر فیلتر نیست؛ هر دو union می‌شوند. */
export function periodTypeToTimeDoreTypeId(periodType?: string): number {
  return str(periodType).toLowerCase() === 'summer'
    ? SIDA_TIME_DORE_SUMMER
    : SIDA_TIME_DORE_DURING_YEAR;
}

export function unionCapacityRows(rowSets: SidaSchoolCapacityRow[][]): SidaSchoolCapacityRow[] {
  const out: SidaSchoolCapacityRow[] = [];
  for (const rows of rowSets) {
    if (Array.isArray(rows) && rows.length) out.push(...rows);
  }
  return out;
}

/** سال تحصیلی نمایشی 1404-1405 → شناسه سیدا 1404 */
export function academicYearLabelToTimeYearTypeId(academicYear: string): number {
  const raw = str(academicYear);
  const m = raw.match(/^(\d{4})/);
  if (m) return Number(m[1]);
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 1300 ? n : 1404;
}

export function groupCapacityByGrade(rows: SidaSchoolCapacityRow[]): MajorsByGrade {
  const out: MajorsByGrade = {};
  for (const row of rows) {
    const list = Array.isArray(row.capacityList) ? row.capacityList : [];
    for (const item of list) {
      const gradeKey = String(item.gradeTypeId ?? '').trim();
      const majorId = String(item.majorId ?? '').trim();
      if (!gradeKey || !majorId || !isInternshipPermitGradeKey(gradeKey)) continue;
      if (!out[gradeKey]) out[gradeKey] = [];
      const exists = out[gradeKey]!.some((x) => x.majorId === majorId);
      if (!exists) {
        out[gradeKey]!.push({
          majorId,
          capacity: Number(item.capacity) || 0,
        });
      }
    }
  }
  for (const g of Object.keys(out)) {
    out[g]!.sort((a, b) => a.majorId.localeCompare(b.majorId, 'fa'));
  }
  return out;
}

/** نمونهٔ واقعی سیدا برای dev/mock — فقط majorIdهای capacityList در پایه‌های ۱۱/۱۲ */
export const DEV_SIDA_SCHOOL_CAPACITY_SAMPLE: SidaSchoolCapacityRow = {
  timeYearTypeId: 1404,
  timeDoreTypeId: 1,
  timeDoreTypeTitle: 'ضمن سال',
  regionId: 1102,
  schoolId: 12502310,
  schoolTitle: 'شهیدباهنر1',
  stageTypeId: 12,
  stageTypeTitle: 'متوسطه دوم - هنرستان فنی',
  capacityList: [
    { majorId: 21210, gradeTypeId: 12, capacity: 40 },
    { majorId: 35121, gradeTypeId: 10, capacity: 36 },
    { majorId: 35141, gradeTypeId: 10, capacity: 36 },
    { majorId: 35161, gradeTypeId: 10, capacity: 36 },
    { majorId: 35221, gradeTypeId: 10, capacity: 40 },
    { majorId: 68810, gradeTypeId: 12, capacity: 80 },
    { majorId: 71310, gradeTypeId: 11, capacity: 40 },
    { majorId: 71310, gradeTypeId: 12, capacity: 40 },
    { majorId: 71320, gradeTypeId: 12, capacity: 40 },
    { majorId: 71320, gradeTypeId: 11, capacity: 40 },
    { majorId: 71510, gradeTypeId: 11, capacity: 40 },
    { majorId: 71510, gradeTypeId: 12, capacity: 40 },
    { majorId: 71610, gradeTypeId: 12, capacity: 40 },
    { majorId: 71610, gradeTypeId: 11, capacity: 80 },
  ],
};

export function buildDevSidaSchoolCapacityFallback(schoolId?: number): {
  rows: SidaSchoolCapacityRow[];
  majorsByGrade: MajorsByGrade;
  source: 'sida_dev_fallback';
} {
  const row: SidaSchoolCapacityRow = {
    ...DEV_SIDA_SCHOOL_CAPACITY_SAMPLE,
    schoolId: schoolId ?? DEV_SIDA_SCHOOL_CAPACITY_SAMPLE.schoolId,
  };
  const rows = [row];
  return {
    rows,
    majorsByGrade: filterMajorsByGradeToPermitGrades(groupCapacityByGrade(rows)),
    source: 'sida_dev_fallback',
  };
}

export async function fetchSchoolCapacityFromSidaUncached(opts: {
  schoolId: number;
  timeYearTypeId: number;
  timeDoreTypeId: number;
}): Promise<{ rows: SidaSchoolCapacityRow[]; majorsByGrade: MajorsByGrade }> {
  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= SIDA_CAPACITY_AUTO_RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await fetchSchoolCapacityFromSidaOnce(opts);
    } catch (e) {
      lastError = meduSidaFetchError(e);
      if (attempt < SIDA_CAPACITY_AUTO_RETRY_ATTEMPTS) {
        await sleepMs(SIDA_CAPACITY_AUTO_RETRY_DELAY_MS);
      }
    }
  }
  throw lastError ?? new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
}

async function fetchSchoolCapacityFromSidaOnce(opts: {
  schoolId: number;
  timeYearTypeId: number;
  timeDoreTypeId: number;
}): Promise<{ rows: SidaSchoolCapacityRow[]; majorsByGrade: MajorsByGrade }> {
  const cfg = getMeduSidaConfig();
  const path = resolveSidaUpstreamPath(SIDA_CAPACITY_PATH, cfg.baseUrl);
  const url = `${cfg.baseUrl}${path}`;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), cfg.requestTimeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: '*/*',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
      },
      body: JSON.stringify({
        TimeYearTypeId: opts.timeYearTypeId,
        TimeDoreTypeId: opts.timeDoreTypeId,
        SchoolId: opts.schoolId,
      }),
      signal: ac.signal,
    });
    const text = await res.text();
    let json: SidaSchoolCapacityResponse = {};
    if (text) {
      try {
        json = JSON.parse(text) as SidaSchoolCapacityResponse;
      } catch {
        throw new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
      }
    }
    if (!res.ok) {
      throw new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
    }
    if (json.resultCode != null && json.resultCode !== 0) {
      throw new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
    }
    const rows = Array.isArray(json.data) ? json.data : [];
    return { rows, majorsByGrade: filterMajorsByGradeToPermitGrades(groupCapacityByGrade(rows)) };
  } catch (e) {
    throw meduSidaFetchError(e);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSchoolCapacityFromSida(opts: {
  schoolId: number;
  timeYearTypeId: number;
  timeDoreTypeId: number;
}): Promise<{ rows: SidaSchoolCapacityRow[]; majorsByGrade: MajorsByGrade }> {
  const key = sidaSchoolCapacityCacheKey({
    schoolId: opts.schoolId,
    timeYearTypeId: opts.timeYearTypeId,
    timeDoreTypeId: opts.timeDoreTypeId,
  });
  const { value } = await cacheGetOrSet(key, ttlSidaSchoolCapacitySeconds(), () =>
    fetchSchoolCapacityFromSidaUncached(opts),
  );
  return value;
}

export async function resolveSchoolCapacityForPeriod(opts: {
  schoolId: number;
  timeYearTypeId: number;
}): Promise<{
  rows: SidaSchoolCapacityRow[];
  majorsByGrade: MajorsByGrade;
  timeDoreTypeId: SidaPermitTimeDoreTypeId;
  timeDoreTypeIds: SidaPermitTimeDoreTypeId[];
  capacitySource: SchoolCapacitySource;
}> {
  const timeDoreTypeIds: SidaPermitTimeDoreTypeId[] = [...SIDA_PERMIT_TIME_DORE_TYPE_IDS];
  const settled = await Promise.allSettled(
    timeDoreTypeIds.map((timeDoreTypeId) =>
      fetchSchoolCapacityFromSida({
        schoolId: opts.schoolId,
        timeYearTypeId: opts.timeYearTypeId,
        timeDoreTypeId,
      }),
    ),
  );
  const ok = settled
    .filter((s): s is PromiseFulfilledResult<{ rows: SidaSchoolCapacityRow[]; majorsByGrade: MajorsByGrade }> =>
      s.status === 'fulfilled',
    )
    .map((s) => s.value);
  if (!ok.length) {
    const firstReject = settled.find((s) => s.status === 'rejected') as PromiseRejectedResult | undefined;
    throw firstReject?.reason instanceof Error
      ? firstReject.reason
      : new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
  }
  const rows = unionCapacityRows(ok.map((r) => r.rows));
  return {
    rows,
    majorsByGrade: filterMajorsByGradeToPermitGrades(groupCapacityByGrade(rows)),
    timeDoreTypeId: timeDoreTypeIds[0]!,
    timeDoreTypeIds,
    capacitySource: 'sida',
  };
}
