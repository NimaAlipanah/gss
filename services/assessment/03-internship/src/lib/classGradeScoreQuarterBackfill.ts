/**
 * Backfill نمرهٔ کل کارورزی به شبکهٔ ربعی سیدا (۰ / ۰٫۲۵ / ۰٫۵۰ / ۰٫۷۵).
 * فقط continuous/final/pass — معیارها و نمرهٔ جزئی مربی/کارگاه دست نخورده می‌مانند.
 */
import {
  GRADE_PASS_MIN_CONTINUOUS,
  computeStudentGrade,
  hasSupervisorCriteriaComplete,
  hasWorkshopCriteriaComplete,
  resolveCompetencyAttained,
  roundTotalScoreUp,
  type StudentGradeInput,
} from './classGradeCalculations.js';

export type GradeScoreQuarterRow = StudentGradeInput & {
  id: string;
  continuousScore: number | null;
  finalScore: number | null;
  passStatus: string | null;
};

export type GradeScoreQuarterTotals = {
  continuousScore: number;
  finalScore: number;
  passStatus: 'pass' | 'fail';
};

export type GradeScoreQuarterPlan = {
  gradeId: string;
  source: 'recompute' | 'round_stored';
  before: {
    continuousScore: number | null;
    finalScore: number | null;
    passStatus: string | null;
  };
  after: GradeScoreQuarterTotals;
  passFlippedToPass: boolean;
};

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** نمره روی شبکهٔ ربعی سیدا؟ (عدد صحیح یا ۰٫۲۵ / ۰٫۵۰ / ۰٫۷۵) */
export function isSidaQuarterScore(score: number): boolean {
  if (!Number.isFinite(score)) return false;
  const cents = Math.round(score * 100);
  const frac = ((cents % 100) + 100) % 100;
  return frac === 0 || frac === 25 || frac === 50 || frac === 75;
}

export function scoreNeedsQuarterBackfill(score: number | null | undefined): boolean {
  if (score == null) return false;
  return !isSidaQuarterScore(Number(score));
}

function totalsFromContinuous(
  continuousRaw: number,
  competencyAttained: boolean | null | undefined,
): GradeScoreQuarterTotals {
  const continuousScore = roundTotalScoreUp(continuousRaw);
  const competencyOk = resolveCompetencyAttained(competencyAttained);
  const finalScore = competencyAttained === false ? 0 : continuousScore;
  const passStatus =
    competencyOk && continuousScore >= GRADE_PASS_MIN_CONTINUOUS ? 'pass' : 'fail';
  return { continuousScore, finalScore, passStatus };
}

export function resolveGradeScoreQuarterTotals(row: GradeScoreQuarterRow): GradeScoreQuarterTotals | null {
  const input: StudentGradeInput = {
    supervisorTech: row.supervisorTech,
    supervisorReport: row.supervisorReport,
    supervisorAttendance: row.supervisorAttendance,
    workshopTech: row.workshopTech,
    workshopAttendance: row.workshopAttendance,
    competencyAttained: row.competencyAttained,
  };

  // عدم احراز: final=0؛ continuous ذخیره‌شده را رند کن (معیار خالی را ۰ فرض نکن)
  if (row.competencyAttained === false) {
    const continuous = numOrNull(row.continuousScore);
    if (continuous != null) return totalsFromContinuous(continuous, false);
    return { continuousScore: 0, finalScore: 0, passStatus: 'fail' };
  }

  if (hasSupervisorCriteriaComplete(input) && hasWorkshopCriteriaComplete(input)) {
    const computed = computeStudentGrade(input);
    return {
      continuousScore: computed.continuousScore,
      finalScore: computed.finalScore,
      passStatus: computed.passStatus,
    };
  }

  const continuous = numOrNull(row.continuousScore);
  if (continuous == null) return null;
  return totalsFromContinuous(continuous, row.competencyAttained);
}

function totalsDiffer(
  before: { continuousScore: number | null; finalScore: number | null; passStatus: string | null },
  after: GradeScoreQuarterTotals,
): boolean {
  const cBefore = numOrNull(before.continuousScore);
  const fBefore = numOrNull(before.finalScore);
  if (cBefore == null || Math.abs(cBefore - after.continuousScore) > 1e-9) return true;
  if (fBefore == null || Math.abs(fBefore - after.finalScore) > 1e-9) return true;
  if (String(before.passStatus || '') !== after.passStatus) return true;
  return false;
}

/** آیا ردیف برای backfill ربعی کاندید است؟ */
export function gradeRowNeedsScoreQuarterBackfill(row: GradeScoreQuarterRow): boolean {
  if (
    scoreNeedsQuarterBackfill(row.continuousScore) ||
    scoreNeedsQuarterBackfill(row.finalScore)
  ) {
    return true;
  }
  if (row.competencyAttained === false) {
    const final = numOrNull(row.finalScore);
    if (final != null && Math.abs(final) > 1e-9) return true;
  }
  // نمره ربعی است ولی با معیارهای کامل هم‌خوان نیست / pass اشتباه است
  if (!(hasSupervisorCriteriaComplete(row) && hasWorkshopCriteriaComplete(row))) {
    return false;
  }
  if (row.competencyAttained === false) return false;
  const planned = resolveGradeScoreQuarterTotals(row);
  if (!planned) return false;
  return totalsDiffer(
    {
      continuousScore: row.continuousScore,
      finalScore: row.finalScore,
      passStatus: row.passStatus,
    },
    planned,
  );
}

export function planGradeScoreQuarterFix(row: GradeScoreQuarterRow): GradeScoreQuarterPlan | null {
  if (!gradeRowNeedsScoreQuarterBackfill(row)) return null;

  const criteriaComplete =
    row.competencyAttained !== false &&
    hasSupervisorCriteriaComplete(row) &&
    hasWorkshopCriteriaComplete(row);
  const after = resolveGradeScoreQuarterTotals(row);
  if (!after) return null;

  const before = {
    continuousScore: numOrNull(row.continuousScore),
    finalScore: numOrNull(row.finalScore),
    passStatus: row.passStatus,
  };
  if (!totalsDiffer(before, after)) return null;

  const passFlippedToPass =
    String(before.passStatus || '') !== 'pass' && after.passStatus === 'pass';

  return {
    gradeId: row.id,
    source: criteriaComplete ? 'recompute' : 'round_stored',
    before,
    after,
    passFlippedToPass,
  };
}
