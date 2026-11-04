/**
 * استنتاج باکت‌های نوع مدرسه از base-entity (sida2.gendertype_id).
 * کلاس‌بندی: واحد = کلاس؛ ثبت نمره: واحد = پروفایل نمره.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchHqClassificationSchoolPathCounts,
  type HqClassificationAnalyticsFilters,
} from './hqClassificationAnalytics.js';
import {
  fetchHqGradeCertificateSchoolPathCounts,
  type HqGradeCertificateAnalyticsFilters,
} from './hqGradeCertificateAnalytics.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  resolveSchoolStudentGenderByPaths,
  type SchoolStudentGenderCode,
} from './schoolOrganGender.js';

export type ClassificationSchoolGenderBuckets = {
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
  matchingSchoolPaths: string[] | null;
  resolvedSchoolCount: number;
  totalSchoolCount: number;
};

function emptyBuckets(matchingSchoolPaths: string[] | null = null): ClassificationSchoolGenderBuckets {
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

async function resolveGenderBucketsFromSchoolCounts(
  req: AuthenticatedRequest,
  schoolCounts: Array<{ schoolPath: string; n: number }>,
  studentGender: 'male' | 'female' | 'both' | null,
): Promise<ClassificationSchoolGenderBuckets> {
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

export async function resolveClassificationGenderFromSchoolOrgans(
  req: AuthenticatedRequest,
  cohort: Omit<HqClassificationAnalyticsFilters, 'studentGender' | 'schoolOrgPaths'>,
  studentGender: 'male' | 'female' | 'both' | null,
): Promise<ClassificationSchoolGenderBuckets> {
  const schoolCounts = await fetchHqClassificationSchoolPathCounts(cohort);
  return resolveGenderBucketsFromSchoolCounts(req, schoolCounts, studentGender);
}

export async function resolveGradeCertificateGenderFromSchoolOrgans(
  req: AuthenticatedRequest,
  cohort: Omit<HqGradeCertificateAnalyticsFilters, 'studentGender' | 'schoolOrgPaths'>,
  studentGender: 'male' | 'female' | 'both' | null,
): Promise<ClassificationSchoolGenderBuckets> {
  const schoolCounts = await fetchHqGradeCertificateSchoolPathCounts(cohort);
  return resolveGenderBucketsFromSchoolCounts(req, schoolCounts, studentGender);
}
