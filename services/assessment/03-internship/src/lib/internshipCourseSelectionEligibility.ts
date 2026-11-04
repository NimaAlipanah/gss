/**
 * واجدشرایطی انتخاب واحد کارآموزی — فقط برای gate کلاس‌بندی (نه roster کلی).
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { academicYearLabelToTimeYearTypeId } from '../integrations/meduSida/schoolCapacity.js';
import { getInternshipCourseCatalogByMajorIds } from './internshipCourseCatalogRepo.js';
import {
  fetchSavabeghCourseScores,
  type SavabeghCourseScoreDto,
} from './savabeghCourseScoresClient.js';
import { normalizeNationalIdDigits } from './supervisorPersonnelInquiry.js';

export const INTERNSHIP_COURSE_PASSING_SCORE_MIN = 12;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function resolvePreviousAcademicYearId(academicYearLabel: string): number {
  const current = academicYearLabelToTimeYearTypeId(academicYearLabel);
  return current > 1300 ? current - 1 : current;
}

export function isGrade12Student(grade: unknown): boolean {
  return str(grade) === '12';
}

/** نمره قبولی کارآموزی سال قبل — score ≥ 12 و غیبت غیرموجه نیست */
export function hasPassingInternshipCourseScore(
  scores: readonly SavabeghCourseScoreDto[],
  courseCode: string,
  majorCode?: string,
): boolean {
  const code = str(courseCode);
  const major = majorCode != null ? str(majorCode) : '';
  if (!code) return false;

  return scores.some((row) => {
    if (str(row.courseCode) !== code) return false;
    if (major && row.majorCode && str(row.majorCode) !== major) return false;
    if (row.absence === 0) return false;
    const score = row.score ?? row.scoreProcess ?? null;
    return score != null && Number.isFinite(score) && score >= INTERNSHIP_COURSE_PASSING_SCORE_MIN;
  });
}

async function mapWithConcurrency<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>,
): Promise<void> {
  if (!items.length) return;
  const limit = Math.max(1, concurrency);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const i = index;
      index += 1;
      await fn(items[i]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

export type InternshipCourseSelectionStudentInput = {
  id: string;
  grade: string | number | null;
  majorCode: string;
  nationalCode: string;
};

/**
 * هنرجویان پایه ۱۲ که سال قبل درس کارآموزی را با نمره ≥ ۱۲ گذرانده‌اند.
 * فقط برای کلاس‌بندی — در roster «همه هنرجویان» فیلتر نمی‌شوند.
 */
export async function resolvePriorInternshipCourseSelectionBlockedByStudentId(
  req: AuthenticatedRequest,
  students: InternshipCourseSelectionStudentInput[],
  academicYear: string,
  options?: { concurrency?: number },
): Promise<Map<string, boolean>> {
  const blocked = new Map<string, boolean>();
  const prevYear = String(resolvePreviousAcademicYearId(academicYear));

  const grade12Students = students.filter((s) => isGrade12Student(s.grade));
  if (!grade12Students.length) return blocked;

  const majorIds = grade12Students.map((s) => str(s.majorCode)).filter(Boolean);
  const catalog = await getInternshipCourseCatalogByMajorIds(majorIds);

  const inquiryTargets = grade12Students.filter((s) => {
    const sid = str(s.id);
    const major = str(s.majorCode);
    const nat = normalizeNationalIdDigits(s.nationalCode);
    return sid && major && catalog.has(major) && /^\d{10}$/.test(nat);
  });

  const byNationalCode = new Map<string, InternshipCourseSelectionStudentInput[]>();
  for (const student of inquiryTargets) {
    const nat = normalizeNationalIdDigits(student.nationalCode);
    const bucket = byNationalCode.get(nat);
    if (bucket) bucket.push(student);
    else byNationalCode.set(nat, [student]);
  }

  await mapWithConcurrency(
    [...byNationalCode.entries()],
    options?.concurrency ?? 16,
    async ([nat, studentsForNat]) => {
      const scores = await fetchSavabeghCourseScores(req, nat, { timeYear: prevYear });
      for (const student of studentsForNat) {
        const sid = str(student.id);
        const major = str(student.majorCode);
        const courseId = catalog.get(major)?.sidaCourseId;
        if (!courseId) continue;
        if (hasPassingInternshipCourseScore(scores, courseId, major)) {
          blocked.set(sid, true);
        }
      }
    },
  );

  return blocked;
}
