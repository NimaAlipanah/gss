import { internshipApiFetch } from './internshipApiFetch';

export interface SchoolMajorRow {
  majorId: string;
  capacity: number;
}

export interface SchoolCapacityData {
  schoolId: string;
  orgPath: string;
  timeYearTypeId: number;
  timeDoreTypeId: number;
  periodType: string;
  academicYear: string;
  majorsByGrade: Record<string, SchoolMajorRow[]>;
  majorLabels?: Record<string, string>;
  schoolTitle?: string | null;
  stageTypeTitle?: string | null;
  timeDoreTypeTitle?: string | null;
  capacitySource?: 'sida' | 'sida_dev_fallback';
}

export const SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA = 'خطا در ارتباط با سرویس مدرسه';
export const SIDA_SCHOOL_MAJORS_EMPTY_FOR_GRADES_11_12_FA =
  'در سیدا برای پایه یازدهم و دوازدهم رشته‌ای دریافت نشد.';

const SCHOOL_CAPACITY_TTL_MS = 120_000;
const schoolCapacityCache = new Map<string, { at: number; data: SchoolCapacityData }>();
const schoolCapacityInflight = new Map<string, Promise<SchoolCapacityData>>();

function schoolCapacityCacheKey(opts: {
  academicYear?: string;
  schoolScope?: string;
}): string {
  const scope = String(opts.schoolScope ?? '').trim() || '*';
  return `${scope}|union|${opts.academicYear ?? ''}`;
}

export function clearSchoolCapacityCache(): void {
  schoolCapacityCache.clear();
  schoolCapacityInflight.clear();
}

export async function fetchSchoolCapacity(opts: {
  periodType?: string;
  academicYear?: string;
  schoolScope?: string;
  forceRefresh?: boolean;
}): Promise<SchoolCapacityData> {
  const key = schoolCapacityCacheKey(opts);
  if (!opts.forceRefresh) {
    const hit = schoolCapacityCache.get(key);
    if (hit && Date.now() - hit.at < SCHOOL_CAPACITY_TTL_MS) return hit.data;
  } else {
    schoolCapacityCache.delete(key);
  }

  const inflight = schoolCapacityInflight.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    const qs = new URLSearchParams();
    if (opts.periodType) qs.set('periodType', opts.periodType);
    if (opts.academicYear) qs.set('academicYear', opts.academicYear);
    const res = await internshipApiFetch(`/school-capacity?${qs}`);
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: SchoolCapacityData;
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(SIDA_SCHOOL_SERVICE_CONNECTION_ERROR_FA);
    }
    const data = body.data as SchoolCapacityData;
    schoolCapacityCache.set(key, { at: Date.now(), data });
    return data;
  })().finally(() => {
    schoolCapacityInflight.delete(key);
  });

  schoolCapacityInflight.set(key, promise);
  return promise;
}
