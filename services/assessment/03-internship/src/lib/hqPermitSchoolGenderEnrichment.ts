/**
 * استنتاج باکت‌های جنسیت گزارش مجوز از نوع مدرسه (base-entity / sida2.gendertype_id).
 * form_data مجوز فیلد جنسیت ندارد؛ به‌جای UNKNOWN کامل از organ استفاده می‌کنیم.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchHqInternshipSchoolPathCounts,
  type HqInternshipAnalyticsCohortFilter,
} from './hqInternshipAnalyticsAggregate.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  resolveSchoolStudentGenderByPaths,
  type SchoolStudentGenderCode,
} from './schoolOrganGender.js';

export type PermitSchoolGenderBuckets = {
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
  /** مدارس هم‌خوان با فیلتر جنسیت (برای محدود کردن cohort) */
  matchingSchoolPaths: string[] | null;
  resolvedSchoolCount: number;
  totalSchoolCount: number;
};

function emptyBuckets(matchingSchoolPaths: string[] | null = null): PermitSchoolGenderBuckets {
  return {
    genderMale: 0,
    genderFemale: 0,
    genderBoth: 0,
    genderUnknown: 0,
    matchingSchoolPaths,
    resolvedSchoolCount: 0,
    totalSchoolCount: 0,
  };
}

/**
 * شمارش مدارس cohort → lookup organ → جمع باکت‌های جنسیت.
 * اگر studentGender ست باشد، matchingSchoolPaths فقط مدارس همان نوع را برمی‌گرداند.
 */
export async function resolvePermitGenderFromSchoolOrgans(
  req: AuthenticatedRequest,
  cohort: Omit<HqInternshipAnalyticsCohortFilter, 'studentGender' | 'schoolOrgPaths'>,
  studentGender: 'male' | 'female' | 'both' | null,
): Promise<PermitSchoolGenderBuckets> {
  const schoolCounts = await fetchHqInternshipSchoolPathCounts(cohort);
  if (!schoolCounts.length) return emptyBuckets(studentGender ? [] : null);

  const paths = schoolCounts.map((r) => r.schoolPath);
  const genderByPath = await resolveSchoolStudentGenderByPaths(req, paths);

  let genderMale = 0;
  let genderFemale = 0;
  let genderBoth = 0;
  let genderUnknown = 0;
  let resolvedSchoolCount = 0;
  const matching: string[] = [];

  for (const row of schoolCounts) {
    const path = normalizeOrgPath(row.schoolPath) || row.schoolPath;
    const gender: SchoolStudentGenderCode | undefined =
      genderByPath[path] ?? genderByPath[row.schoolPath];
    const n = row.n;
    if (!gender) {
      if (!studentGender) genderUnknown += n;
      continue;
    }
    resolvedSchoolCount += 1;
    if (studentGender && gender !== studentGender) continue;

    matching.push(row.schoolPath);
    if (gender === 'male') genderMale += n;
    else if (gender === 'female') genderFemale += n;
    else genderBoth += n;
  }

  return {
    genderMale,
    genderFemale,
    genderBoth,
    genderUnknown,
    matchingSchoolPaths: studentGender ? matching : null,
    resolvedSchoolCount,
    totalSchoolCount: schoolCounts.length,
  };
}
