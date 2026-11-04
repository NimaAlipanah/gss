import type { FormScoringSpecExtension, ScoringCriterionDef } from './types.js';

/** پایه‌های تحصیلی ۱ تا ۱۲ در سامانهٔ قدیمی شاهد */
export const SHAHED_LEGACY_GRADE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export type LegacyShahedGradeFlags = {
  isTosifi?: boolean;
  isMianPayehTosifi?: boolean;
  isMotevasete?: boolean;
  isMianPayehMotevaseteAval?: boolean;
  isMotevaseteTwo?: boolean;
  isMianPayehMotevaseteDovom?: boolean;
  isNemoneh?: boolean;
};

/**
 * نگاشت فلگ‌های API قدیمی به پایه — هم‌تراز با ستون‌های جدول بک‌آفیس:
 *
 * | فلگ JSON | ستون UI |
 * |----------|---------|
 * | isTosifi | پایه اول |
 * | isMianPayehTosifi | پایه ۲،۳،۴،۵،۶ |
 * | isMotevasete | پایه هفتم |
 * | isMianPayehMotevaseteAval | پایه ۸،۹ |
 * | isMotevaseteTwo | پایه دهم |
 * | isMianPayehMotevaseteDovom | پایه ۱۱،۱۲ |
 * | isNemoneh | مدارس نمونه (ستون جدا — نه پایهٔ تحصیلی) |
 */
export function applicableGradesFromLegacyShahedFlags(flags: LegacyShahedGradeFlags): number[] {
  const grades = new Set<number>();

  if (flags.isTosifi) grades.add(1);
  if (flags.isMianPayehTosifi) {
    for (let g = 2; g <= 6; g++) grades.add(g);
  }
  if (flags.isMotevasete) grades.add(7);
  if (flags.isMianPayehMotevaseteAval) {
    grades.add(8);
    grades.add(9);
  }
  if (flags.isMotevaseteTwo) grades.add(10);
  if (flags.isMianPayehMotevaseteDovom) {
    grades.add(11);
    grades.add(12);
  }

  const hasGradeBand =
    flags.isTosifi ||
    flags.isMianPayehTosifi ||
    flags.isMotevasete ||
    flags.isMianPayehMotevaseteAval ||
    flags.isMotevaseteTwo ||
    flags.isMianPayehMotevaseteDovom;

  /** فقط isNemoneh — معیارهای ساحت/نمونه (بدون ستون پایه در UI عادی) */
  if (flags.isNemoneh && !hasGradeBand) {
    for (let g = 5; g <= 12; g++) grades.add(g);
  }

  return [...grades].sort((a, b) => a - b);
}

/** hideWhenGradeIn برای ذخیره در معیار — پایه‌هایی که ردیف برای آن‌ها نیست */
export function hideWhenGradeInFromApplicableGrades(applicable: number[]): number[] | undefined {
  if (applicable.length === 0) {
    return [...SHAHED_LEGACY_GRADE_LEVELS];
  }
  const hide = SHAHED_LEGACY_GRADE_LEVELS.filter((g) => !applicable.includes(g));
  return hide.length > 0 ? hide : undefined;
}

export function visibleWhenFromLegacyShahedFlags(
  flags: LegacyShahedGradeFlags,
): ScoringCriterionDef['visibleWhen'] {
  const applicable = applicableGradesFromLegacyShahedFlags(flags);
  const hide = hideWhenGradeInFromApplicableGrades(applicable);
  return hide ? { hideWhenGradeIn: hide } : undefined;
}

export function visibleGradesForCriterion(c: ScoringCriterionDef): number[] {
  const hide = c.visibleWhen?.hideWhenGradeIn;
  if (!hide?.length) return [...SHAHED_LEGACY_GRADE_LEVELS];
  return SHAHED_LEGACY_GRADE_LEVELS.filter((g) => !hide.includes(g));
}

export function criterionAppliesToTargetGrade(
  c: ScoringCriterionDef,
  targetGrade: number | null | undefined,
): boolean {
  if (targetGrade == null || !Number.isFinite(Number(targetGrade))) return true;
  const g = Math.trunc(Number(targetGrade));
  if (g < 1 || g > 12) return true;
  return visibleGradesForCriterion(c).includes(g);
}

/**
 * پایه‌های مقصد ثبت‌نام برای هر فلو HQ — برای فیلتر هنگام import اختصاصی فلو.
 */
export const PREREG_FLOW_TARGET_GRADES: Record<string, readonly number[]> = {
  'pre_registration.grade_01': [1],
  'pre_registration.grade_07': [7],
  'pre_registration.grade_10': [10],
  'pre_registration.mid_grade': [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
};

export function criterionAppliesToFlow(c: ScoringCriterionDef, flowKey: string): boolean {
  const targets = PREREG_FLOW_TARGET_GRADES[flowKey];
  if (!targets?.length) return true;
  const visible = visibleGradesForCriterion(c);
  return targets.some((t) => visible.includes(t));
}

export function filterFormScoringSpecForFlow(
  spec: FormScoringSpecExtension,
  flowKey: string,
): FormScoringSpecExtension {
  return {
    ...spec,
    criteria: spec.criteria.filter((c) => criterionAppliesToFlow(c, flowKey)),
  };
}

export function filterFormScoringSpecForTargetGrade(
  spec: FormScoringSpecExtension,
  targetGrade: number | null | undefined,
): FormScoringSpecExtension {
  if (targetGrade == null) return spec;
  return {
    ...spec,
    criteria: spec.criteria.filter((c) => criterionAppliesToTargetGrade(c, targetGrade)),
  };
}
