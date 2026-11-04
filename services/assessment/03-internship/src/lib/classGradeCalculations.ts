export type GradeLevel = 1 | 2 | 3;

export type StudentGradeInput = {
  supervisorTech?: number | null;
  supervisorReport?: number | null;
  supervisorAttendance?: number | null;
  workshopTech?: number | null;
  workshopAttendance?: number | null;
  competencyAttained?: boolean | null;
};

export type ComputedStudentGrade = {
  supervisorScore: number;
  workshopScore: number;
  continuousScore: number;
  finalScore: number;
  passStatus: 'pass' | 'fail';
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * رند به بالای نمرهٔ کل ثبت‌شده تا ربع نمره (۰٫۲۵).
 *
 * بخش اعشاری → نمره ثبت‌شده:
 * - کمتر از ۰٫۲۵ → ۰٫۲۵
 * - ۰٫۲۶ تا ۰٫۴۹ → ۰٫۵۰
 * - ۰٫۵۱ تا ۰٫۷۴ → ۰٫۷۵
 * - ۰٫۷۶ تا ۰٫۹۹ → عدد صحیح بعدی
 *
 * عدد صحیح و ربع‌های دقیق (۰٫۲۵ / ۰٫۵۰ / ۰٫۷۵) تغییر نمی‌کنند.
 * معیارهای ۱/۲/۳ و نمرهٔ جزئی مربی/کارگاه را تغییر نمی‌دهد.
 */
export function roundTotalScoreUp(score: number): number {
  if (!Number.isFinite(score)) return 0;
  const clamped = clamp(score, 0, 20);
  const cents = Math.round(clamped * 100);
  const whole = Math.floor(cents / 100);
  const frac = cents - whole * 100;
  if (frac === 0) return whole;
  if (frac <= 25) return clamp(whole + 0.25, 0, 20);
  if (frac <= 50) return clamp(whole + 0.5, 0, 20);
  if (frac <= 75) return clamp(whole + 0.75, 0, 20);
  return clamp(whole + 1, 0, 20);
}

export function normalizeGradeLevel(value: unknown): GradeLevel | null {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const t = Math.trunc(n);
  if (t < 1 || t > 3) return null;
  return t as GradeLevel;
}

/** (tech + report + attendance) × 5 / 3 — max 15 */
export function calcSupervisorScore(
  tech: number | null | undefined,
  report: number | null | undefined,
  attendance: number | null | undefined,
): number {
  const t = normalizeGradeLevel(tech);
  const r = normalizeGradeLevel(report);
  const a = normalizeGradeLevel(attendance);
  if (t == null || r == null || a == null) return 0;
  return round2(clamp(((t + r + a) * 5) / 3, 0, 15));
}

/** (tech + attendance) × 5 / 6 — max 5 */
export function calcWorkshopScore(
  tech: number | null | undefined,
  attendance: number | null | undefined,
): number {
  const t = normalizeGradeLevel(tech);
  const a = normalizeGradeLevel(attendance);
  if (t == null || a == null) return 0;
  return round2(clamp(((t + a) * 5) / 6, 0, 5));
}

export const GRADE_PASS_MIN_CONTINUOUS = 12;

export function resolveCompetencyAttained(value: boolean | null | undefined): boolean {
  return value !== false;
}

export function computeStudentGrade(input: StudentGradeInput): ComputedStudentGrade {
  const supervisorScore = calcSupervisorScore(
    input.supervisorTech,
    input.supervisorReport,
    input.supervisorAttendance,
  );
  const workshopScore = calcWorkshopScore(input.workshopTech, input.workshopAttendance);
  const rawContinuousScore = round2(clamp(supervisorScore + workshopScore, 0, 20));
  const continuousScore = roundTotalScoreUp(rawContinuousScore);
  const competencyAttained = resolveCompetencyAttained(input.competencyAttained);
  const finalScore = input.competencyAttained === false ? 0 : continuousScore;
  const passStatus =
    competencyAttained && continuousScore >= GRADE_PASS_MIN_CONTINUOUS
      ? ('pass' as const)
      : ('fail' as const);
  return { supervisorScore, workshopScore, continuousScore, finalScore, passStatus };
}

export function hasSupervisorCriteriaComplete(row: StudentGradeInput): boolean {
  return (
    normalizeGradeLevel(row.supervisorTech) != null &&
    normalizeGradeLevel(row.supervisorReport) != null &&
    normalizeGradeLevel(row.supervisorAttendance) != null
  );
}

export function hasWorkshopCriteriaComplete(row: StudentGradeInput): boolean {
  return (
    normalizeGradeLevel(row.workshopTech) != null &&
    normalizeGradeLevel(row.workshopAttendance) != null
  );
}

export function hasFullEvaluationComplete(row: StudentGradeInput): boolean {
  // عدم احراز شایستگی = مردود با نمره نهایی ۰؛ معیارهای مربی/کارگاه لازم نیست.
  if (row.competencyAttained === false) return true;
  return hasSupervisorCriteriaComplete(row) && hasWorkshopCriteriaComplete(row);
}
