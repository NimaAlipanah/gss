/** سال تحصیلی جاری برای eligibility هنرجو در کارورزی (کلید meta در upro). */
export const DEFAULT_INTERNSHIP_ACADEMIC_YEAR = '1404';

/** پایه‌های مجاز هنرجو: یازدهم و دوازدهم فنی‌حرفه‌ای / کاردانش */
export const DEFAULT_INTERNSHIP_ELIGIBLE_STUDENT_GRADES = [11, 12] as const;

export function parseEligibleStudentGradesFromEnv(raw: string | undefined): number[] {
  const parsed = String(raw ?? '')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : [...DEFAULT_INTERNSHIP_ELIGIBLE_STUDENT_GRADES];
}

export function resolveInternshipAcademicYearFromEnv(raw: string | undefined): string {
  const year = String(raw ?? '').trim();
  return year || DEFAULT_INTERNSHIP_ACADEMIC_YEAR;
}

/** meta["1404"].grade — عدد یا رشته */
export function parseStudentGradeFromProfileMeta(meta: unknown, academicYearKey: string): number | null {
  if (meta == null || typeof meta !== 'object' || Array.isArray(meta)) return null;
  const yearBlock = (meta as Record<string, unknown>)[academicYearKey];
  if (yearBlock == null || typeof yearBlock !== 'object' || Array.isArray(yearBlock)) return null;
  const gradeRaw = (yearBlock as Record<string, unknown>).grade;
  if (typeof gradeRaw === 'number' && Number.isFinite(gradeRaw)) return gradeRaw;
  const grade = Number.parseInt(String(gradeRaw ?? '').trim(), 10);
  return Number.isFinite(grade) ? grade : null;
}

export function isInternshipEligibleStudentGrade(
  grade: number,
  eligibleGrades: readonly number[] = DEFAULT_INTERNSHIP_ELIGIBLE_STUDENT_GRADES,
): boolean {
  return eligibleGrades.includes(grade);
}

export function isInternshipEligibleStudentProfileMeta(
  meta: unknown,
  academicYearKey: string,
  eligibleGrades: readonly number[] = DEFAULT_INTERNSHIP_ELIGIBLE_STUDENT_GRADES,
): boolean {
  const grade = parseStudentGradeFromProfileMeta(meta, academicYearKey);
  return grade != null && isInternshipEligibleStudentGrade(grade, eligibleGrades);
}
