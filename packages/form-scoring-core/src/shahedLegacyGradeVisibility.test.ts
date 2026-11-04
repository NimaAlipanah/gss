import { describe, expect, it } from 'vitest';
import {
  applicableGradesFromLegacyShahedFlags,
  criterionAppliesToFlow,
  criterionAppliesToTargetGrade,
  hideWhenGradeInFromApplicableGrades,
  visibleWhenFromLegacyShahedFlags,
} from './shahedLegacyGradeVisibility.js';
import type { ScoringCriterionDef } from './types.js';

/** فلگ‌های بخش «وضعیت ایثارگری» — همهٔ ستون‌های پایه در UI تیک خورده، مدارس نمونه خیر */
const SECTION1_ACTIVE_ROW_FLAGS = {
  isTosifi: true,
  isMianPayehTosifi: true,
  isMotevasete: true,
  isMianPayehMotevaseteAval: true,
  isMotevaseteTwo: true,
  isMianPayehMotevaseteDovom: true,
  isNemoneh: false,
} as const;

describe('shahedLegacyGradeVisibility', () => {
  it('maps UI columns for section-1 inquiry rows to grades 1–12', () => {
    const grades = applicableGradesFromLegacyShahedFlags(SECTION1_ACTIVE_ROW_FLAGS);
    expect(grades).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(hideWhenGradeInFromApplicableGrades(grades)).toBeUndefined();
  });

  it('maps disabled row 10 (all flags false) to no grades', () => {
    expect(
      applicableGradesFromLegacyShahedFlags({
        isTosifi: false,
        isMianPayehTosifi: false,
        isMotevasete: false,
        isMianPayehMotevaseteAval: false,
        isMotevaseteTwo: false,
        isMianPayehMotevaseteDovom: false,
        isNemoneh: false,
      }),
    ).toEqual([]);
  });

  it('maps isTosifi only to grade 1', () => {
    expect(applicableGradesFromLegacyShahedFlags({ isTosifi: true })).toEqual([1]);
  });

  it('maps isMianPayehTosifi only to grades 2–6', () => {
    expect(applicableGradesFromLegacyShahedFlags({ isMianPayehTosifi: true })).toEqual([
      2, 3, 4, 5, 6,
    ]);
  });

  it('maps isMotevasete only to grade 7', () => {
    expect(applicableGradesFromLegacyShahedFlags({ isMotevasete: true })).toEqual([7]);
  });

  it('maps isMianPayehMotevaseteAval only to grades 8–9', () => {
    expect(applicableGradesFromLegacyShahedFlags({ isMianPayehMotevaseteAval: true })).toEqual([
      8, 9,
    ]);
  });

  it('maps isMotevaseteTwo + isMianPayehMotevaseteDovom to grades 10–12', () => {
    const grades = applicableGradesFromLegacyShahedFlags({
      isMotevaseteTwo: true,
      isMianPayehMotevaseteDovom: true,
    });
    expect(grades).toEqual([10, 11, 12]);
    const c: ScoringCriterionDef = {
      id: 'x',
      sectionId: 's',
      labelFa: 'معدل',
      pointsPerUnit: 40,
      inputUnit: 'GPA_TENTH',
      visibleWhen: visibleWhenFromLegacyShahedFlags({
        isMotevaseteTwo: true,
        isMianPayehMotevaseteDovom: true,
      }),
    };
    expect(criterionAppliesToTargetGrade(c, 1)).toBe(false);
    expect(criterionAppliesToTargetGrade(c, 9)).toBe(false);
    expect(criterionAppliesToTargetGrade(c, 10)).toBe(true);
    expect(criterionAppliesToFlow(c, 'pre_registration.grade_01')).toBe(false);
    expect(criterionAppliesToFlow(c, 'pre_registration.grade_10')).toBe(true);
  });

  it('excludes grade 1 when only middle-school bands are set', () => {
    const grades = applicableGradesFromLegacyShahedFlags({
      isTosifi: false,
      isMianPayehTosifi: true,
      isMotevasete: true,
      isMianPayehMotevaseteAval: true,
      isMotevaseteTwo: true,
      isMianPayehMotevaseteDovom: true,
      isNemoneh: false,
    });
    expect(grades.includes(1)).toBe(false);
    expect(grades).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});
