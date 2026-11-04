import { describe, expect, it } from 'vitest';
import {
  SHAHED_FINALIZE_SELF_DECLARATION_REQUIRED_FA,
  validateShahedFinalizeAttachmentRules,
  validateShahedFinalizeRulesWithSpec,
  validateShahedFinalizeSelfDeclarationRules,
} from './shahedFinalizeValidation.js';
import type { FormScoringSpecExtension } from './types.js';

const HQ_SHAHEED_GRANDCHILD_70_LABEL =
  'نـوه شهیـد، جانبـاز70درصد و بالاتر(هر مورد 900امتیاز/حداکثر 1800امتیاز)';

function successHouseholdBundle() {
  return {
    subjects: [
      { role: 'student', outcome: 'SUCCESS' },
      { role: 'father', outcome: 'SUCCESS' },
      { role: 'mother', outcome: 'SUCCESS' },
    ],
  };
}

describe('validateShahedFinalizeAttachmentRules', () => {
  it('does not require documents when only inquiry-filled grandchild row is positive', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 3,
      documentPolicy: { requireDocumentWhenQuantityPositive: true },
      criteria: [
        {
          id: 'shahed.criterion.9',
          sectionId: 'shahed.section.1',
          labelFa: HQ_SHAHEED_GRANDCHILD_70_LABEL,
          pointsPerUnit: 900,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: false,
          manualEntryAllowed: true,
        },
      ],
      capGroups: [],
    };
    const formData = {
      calculatedGradeLabel: 'پایه اول',
      registrationTrack: 'SHAHED',
      shahedInquiryStatus: 'SUCCESS',
      shahedInquiryBundle: successHouseholdBundle(),
      formScoring: {
        specSchemaVersion: 3,
        rows: {
          'shahed.criterion.9': { quantity: 1, source: 'INQUIRY' },
        },
      },
      shahedDocuments: [],
    };
    expect(validateShahedFinalizeAttachmentRules(spec, formData)).toBeNull();
    expect(validateShahedFinalizeRulesWithSpec(spec, formData)).toBeNull();
  });

  it('requires document when manual row is positive without attachment', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 3,
      documentPolicy: { requireDocumentWhenQuantityPositive: true },
      criteria: [
        {
          id: 'shahed.criterion.15',
          sectionId: 'shahed.section.2',
          labelFa: 'مدرک دستی',
          pointsPerUnit: 100,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          manualEntryAllowed: true,
          fillsFromInquiry: false,
        },
      ],
      capGroups: [],
    };
    const formData = {
      registrationTrack: 'SHAHED',
      formScoring: {
        specSchemaVersion: 3,
        rows: {
          'shahed.criterion.15': { quantity: 1, source: 'SELF' },
        },
      },
      shahedDocuments: [],
    };
    expect(validateShahedFinalizeAttachmentRules(spec, formData)).toBeTruthy();
  });
});

describe('validateShahedFinalizeSelfDeclarationRules', () => {
  const manualSpec: FormScoringSpecExtension = {
    schemaVersion: 3,
    documentPolicy: { requireDocumentWhenQuantityPositive: false },
    criteria: [
      {
        id: 'shahed.criterion.manual',
        sectionId: 'shahed.section.2',
        labelFa: 'ردیف دستی',
        pointsPerUnit: 150,
        maxUnits: 2,
        inputUnit: 'DISCRETE',
        manualEntryAllowed: true,
        fillsFromInquiry: true,
      },
    ],
    capGroups: [],
  };

  it('does not require self-declaration for inquiry-sourced rows even without SUCCESS status', () => {
    const formData = {
      registrationTrack: 'SHAHED',
      shahedInquiryStatus: 'UNKNOWN',
      formScoring: {
        rows: {
          'shahed.criterion.manual': { quantity: 1, source: 'INQUIRY' },
        },
      },
    };
    expect(validateShahedFinalizeSelfDeclarationRules(manualSpec, formData)).toBeNull();
  });

  it('requires self-declaration for SELF rows when inquiry incomplete', () => {
    const formData = {
      registrationTrack: 'SHAHED',
      shahedInquiryStatus: 'SUCCESS',
      // incomplete household — UI may still show findings
      shahedInquiryBundle: {
        subjects: [
          { role: 'student', outcome: 'SUCCESS' },
          { role: 'father', outcome: 'SUCCESS', summaryKind: 'findings' },
        ],
      },
      formScoring: {
        rows: {
          'shahed.criterion.manual': { quantity: 1, source: 'SELF' },
        },
      },
    };
    expect(validateShahedFinalizeSelfDeclarationRules(manualSpec, formData)).toBe(
      SHAHED_FINALIZE_SELF_DECLARATION_REQUIRED_FA,
    );
  });

  it('skips self-declaration when household inquiry succeeded', () => {
    const formData = {
      registrationTrack: 'SHAHED',
      shahedInquiryStatus: 'SUCCESS',
      shahedInquiryBundle: successHouseholdBundle(),
      formScoring: {
        rows: {
          'shahed.criterion.manual': { quantity: 1, source: 'SELF' },
        },
      },
    };
    expect(validateShahedFinalizeSelfDeclarationRules(manualSpec, formData)).toBeNull();
  });
});
