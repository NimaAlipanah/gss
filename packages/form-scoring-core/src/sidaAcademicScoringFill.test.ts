import { describe, expect, it } from 'vitest';
import type { FormScoringSpecExtension } from './types.js';
import {
  applyFormDataFieldInquiryToScoringRows,
  quantityFromSidaAcademicSnapshot,
  scoringSpecHasFormDataFieldCriteria,
} from './sidaAcademicScoringFill.js';

const academicSpec: FormScoringSpecExtension = {
  schemaVersion: 3,
  criteria: [
    {
      id: 'row_gpa',
      sectionId: 'academic',
      labelFa: 'معدل',
      pointsPerUnit: 40,
      maxUnits: 20,
      maxLinePoints: 800,
      inputUnit: 'GPA_TENTH',
      fillsFromInquiry: true,
      manualEntryAllowed: true,
      inquiryMatchMode: 'formDataField',
      inquirySource: 'sidaGpa',
      documentRequired: false,
    },
    {
      id: 'row_taraz',
      sectionId: 'academic',
      labelFa: 'عملکرد',
      pointsPerUnit: 1,
      maxUnits: 100,
      maxLinePoints: 100,
      inputUnit: 'CUSTOM',
      fillsFromInquiry: true,
      manualEntryAllowed: true,
      inquiryMatchMode: 'formDataField',
      inquirySource: 'sidaGuidanceScore',
      documentRequired: false,
    },
    {
      id: 'row_a',
      sectionId: 'academic',
      labelFa: 'الف',
      pointsPerUnit: 150,
      maxUnits: 1,
      maxLinePoints: 150,
      inputUnit: 'DISCRETE',
      fillsFromInquiry: true,
      manualEntryAllowed: true,
      inquiryMatchMode: 'formDataField',
      inquirySource: 'sidaGuidancePriorityA',
      documentRequired: false,
    },
    {
      id: 'row_b',
      sectionId: 'academic',
      labelFa: 'ب',
      pointsPerUnit: 50,
      maxUnits: 1,
      maxLinePoints: 50,
      inputUnit: 'DISCRETE',
      fillsFromInquiry: true,
      manualEntryAllowed: true,
      inquiryMatchMode: 'formDataField',
      inquirySource: 'sidaGuidancePriorityB',
      documentRequired: false,
    },
  ],
  capGroups: [],
};

describe('quantityFromSidaAcademicSnapshot', () => {
  it('maps gpa and taraz', () => {
    expect(
      quantityFromSidaAcademicSnapshot('sidaGpa', {
        gpa: 18.5,
        tarazScore: 90,
        majorPriorityCode: 1,
      }),
    ).toBe(18.5);
    expect(
      quantityFromSidaAcademicSnapshot('sidaGuidanceScore', {
        gpa: 18.5,
        tarazScore: 90,
        majorPriorityCode: 1,
      }),
    ).toBe(90);
  });

  it('maps priority A/B exclusively', () => {
    expect(
      quantityFromSidaAcademicSnapshot('sidaGuidancePriorityA', {
        gpa: 18,
        tarazScore: 10,
        majorPriorityCode: 1,
      }),
    ).toBe(1);
    expect(
      quantityFromSidaAcademicSnapshot('sidaGuidancePriorityB', {
        gpa: 18,
        tarazScore: 10,
        majorPriorityCode: 1,
      }),
    ).toBe(0);
    expect(
      quantityFromSidaAcademicSnapshot('sidaGuidancePriorityB', {
        gpa: 18,
        tarazScore: 10,
        majorPriorityCode: 2,
      }),
    ).toBe(1);
  });

  it('returns null when snapshot incomplete', () => {
    expect(
      quantityFromSidaAcademicSnapshot('sidaGpa', {
        gpa: null,
        tarazScore: 10,
        majorPriorityCode: 1,
      }),
    ).toBeNull();
    expect(
      quantityFromSidaAcademicSnapshot('sidaGuidancePriorityA', {
        gpa: 18,
        tarazScore: 10,
        majorPriorityCode: null,
      }),
    ).toBeNull();
  });
});

describe('applyFormDataFieldInquiryToScoringRows', () => {
  it('fills all four academic rows from snapshot', () => {
    const { rows, filledCriterionIds, missingCriterionIds } = applyFormDataFieldInquiryToScoringRows(
      academicSpec,
      { gpa: 19, tarazScore: 85, majorPriorityCode: 1 },
    );
    expect(missingCriterionIds).toEqual([]);
    expect(filledCriterionIds.sort()).toEqual(['row_a', 'row_b', 'row_gpa', 'row_taraz'].sort());
    expect(rows.row_gpa).toEqual({ quantity: 19, source: 'INQUIRY' });
    expect(rows.row_taraz).toEqual({ quantity: 85, source: 'INQUIRY' });
    expect(rows.row_a).toEqual({ quantity: 1, source: 'INQUIRY' });
    expect(rows.row_b).toEqual({ quantity: 0, source: 'INQUIRY' });
  });

  it('does not overwrite when gpa missing; still fills known fields', () => {
    const { rows, missingCriterionIds } = applyFormDataFieldInquiryToScoringRows(
      academicSpec,
      { gpa: null, tarazScore: 70, majorPriorityCode: 2 },
      { existingRows: { row_gpa: { quantity: 17, source: 'SELF' } } },
    );
    expect(missingCriterionIds).toContain('row_gpa');
    expect(rows.row_gpa).toBeUndefined();
    expect(rows.row_taraz?.quantity).toBe(70);
    expect(rows.row_b?.quantity).toBe(1);
    expect(rows.row_a?.quantity).toBe(0);
  });

  it('scoringSpecHasFormDataFieldCriteria detects mapping', () => {
    expect(scoringSpecHasFormDataFieldCriteria(academicSpec)).toBe(true);
    expect(
      scoringSpecHasFormDataFieldCriteria({
        schemaVersion: 3,
        criteria: [
          {
            id: 'x',
            sectionId: 's',
            labelFa: 'x',
            pointsPerUnit: 1,
            inputUnit: 'DISCRETE',
            fillsFromInquiry: true,
            inquiryFlagKey: 'isShdChild',
          },
        ],
        capGroups: [],
      }),
    ).toBe(false);
  });
});
