import { describe, expect, it } from 'vitest';
import {
  alignInquiryTierBasisWithLabel,
  applyHouseholdInquiryToScoringRows,
  inferPercentTierFromLabelFa,
} from './shahedInquiryCriterion.js';

const HQ_SHAHEED_GRANDCHILD_70_LABEL =
  'نـوه شهیـد، جانبـاز70درصد و بالاتر(هر مورد 900امتیاز/حداکثر 1800امتیاز)';
import type { FormScoringSpecExtension } from './types.js';

const spec: FormScoringSpecExtension = {
  schemaVersion: 2,
  criteria: [
    {
      id: 'c_shahid_child',
      sectionId: 's1',
      labelFa: 'فرزند شهید',
      pointsPerUnit: 5000,
      maxUnits: 1,
      inputUnit: 'DISCRETE',
      fillsFromInquiry: true,
      manualEntryAllowed: false,
      inquiryFlagKey: 'isShdChild',
      inquirySubjectRole: 'student',
    },
    {
      id: 'c_grandchild',
      sectionId: 's1',
      labelFa: 'نوه شهید',
      pointsPerUnit: 2000,
      maxUnits: 1,
      inputUnit: 'DISCRETE',
      fillsFromInquiry: true,
      manualEntryAllowed: false,
      inquiryFlagKey: 'isShdChild',
      inquirySubjectRole: 'auto',
    },
  ],
  capGroups: [],
};

describe('applyHouseholdInquiryToScoringRows', () => {
  it('fills student isShdChild from student subject', () => {
    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isShdChild: true },
        },
        { role: 'father', outcome: 'SKIPPED', skipped: true },
        { role: 'mother', outcome: 'SKIPPED', skipped: true },
      ],
    });
    expect(rows.c_shahid_child?.quantity).toBe(1);
    expect(rows.c_shahid_child?.source).toBe('INQUIRY');
  });

  it('auto picks parent isShdChild for grandchild row', () => {
    const { rows, resolvedSubjects } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'empty_success',
          flags: { isShdChild: false },
        },
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isShdChild: true },
        },
        { role: 'mother', outcome: 'SKIPPED', skipped: true },
      ],
    });
    expect(resolvedSubjects.c_grandchild).toBe('father');
    expect(rows.c_grandchild?.quantity).toBe(1);
  });

  it('matches janbaaz child percent tiers exclusively', () => {
    const tiered: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'jbz_u25',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا 25',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'jbz_25_49',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 25 تا 49',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 25,
          inquiryPercentMax: 50,
        },
        {
          id: 'jbz_50_69',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 50 تا 69',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 50,
          inquiryPercentMax: 70,
        },
      ],
      capGroups: [],
    };

    const bundle = {
      subjects: [
        {
          role: 'student' as const,
          outcome: 'SUCCESS',
          summaryKind: 'findings' as const,
          flags: { isJbzChild: true, jbzPercent: 40 },
        },
      ],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(tiered, bundle);
    expect(rows.jbz_u25?.quantity ?? 0).toBe(0);
    expect(rows.jbz_25_49?.quantity).toBe(1);
    expect(rows.jbz_50_69?.quantity ?? 0).toBe(0);
  });

  it('matches janbaaz grandchild percent tiers from parent inquiry', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
        {
          id: 'g_50_69',
          sectionId: 's1',
          labelFa: 'نوه جانباز 50 تا 69',
          pointsPerUnit: 200,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 50,
          inquiryPercentMax: 70,
        },
      ],
      capGroups: [],
    };

    const { rows, resolvedSubjects } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'empty_success',
          flags: {},
        },
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 55 },
        },
      ],
    });
    expect(resolvedSubjects.g_50_69).toBe('father');
    expect(rows.g_u49?.quantity ?? 0).toBe(0);
    expect(rows.g_50_69?.quantity).toBe(1);
  });

  it('matches shahid or janbaaz 70+ grandchild via parent shahid flag', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_high',
          sectionId: 's1',
          labelFa: 'نوه شهید جانباز 70+',
          pointsPerUnit: 900,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'shahidOrJanbaazGrandchild',
          inquiryPercentMin: 70,
        },
      ],
      capGroups: [],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isShdChild: true },
        },
      ],
    });
    expect(rows.g_high?.quantity).toBe(1);
  });

  it('HQ label نوه شهید 70+ aligns to shahidOrJanbaazGrandchild and counts both parents', () => {
    const raw = {
      id: 'shahed.criterion.9',
      sectionId: 'shahed.section.1',
      labelFa: HQ_SHAHEED_GRANDCHILD_70_LABEL,
      pointsPerUnit: 900,
      maxUnits: 2,
      inputUnit: 'DISCRETE' as const,
      fillsFromInquiry: false,
      manualEntryAllowed: true,
    };
    const aligned = alignInquiryTierBasisWithLabel(raw);
    expect(aligned.inquiryTierBasis).toBe('shahidOrJanbaazGrandchild');
    expect(aligned.fillsFromInquiry).toBe(true);
    expect(aligned.inquiryPercentMin).toBe(70);

    const { rows } = applyHouseholdInquiryToScoringRows(
      { schemaVersion: 2, criteria: [aligned], capGroups: [] },
      {
        subjects: [
          {
            role: 'father',
            outcome: 'SUCCESS',
            summaryKind: 'findings',
            flags: { isShdChild: true },
          },
          {
            role: 'mother',
            outcome: 'SUCCESS',
            summaryKind: 'findings',
            flags: { isShdChild: true },
          },
        ],
      },
      { subjectOverrides: { 'shahed.criterion.9': 'father' } },
    );
    expect(rows['shahed.criterion.9']?.quantity).toBe(2);
  });

  it('janbaaz grandchild counts each parent in tier up to maxUnits', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
        {
          id: 'g_50_69',
          sectionId: 's1',
          labelFa: 'نوه جانباز 50-69',
          pointsPerUnit: 200,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 50,
          inquiryPercentMax: 70,
        },
      ],
      capGroups: [],
    };

    const { rows: splitTiers } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 30 },
        },
        {
          role: 'mother',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 55 },
        },
      ],
    });
    expect(splitTiers.g_u49?.quantity).toBe(1);
    expect(splitTiers.g_50_69?.quantity).toBe(1);

    const { rows: bothU49 } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 30 },
        },
        {
          role: 'mother',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 40 },
        },
      ],
    });
    expect(bothU49.g_u49?.quantity).toBe(2);
    expect(bothU49.g_50_69?.quantity ?? 0).toBe(0);
  });

  it('counts both parents for english percent strings (40% and 15%)', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: '40%' },
        },
        {
          role: 'mother',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: '15' },
        },
      ],
    });

    expect(rows.g_u49?.quantity).toBe(2);
  });

  it('janbaaz grandchild counts both parents when subject override pins one parent', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
          inquirySubjectRole: 'auto',
        },
      ],
      capGroups: [],
    };

    const subjects = [
      {
        role: 'father' as const,
        outcome: 'SUCCESS' as const,
        summaryKind: 'findings' as const,
        flags: { isJbzChild: true, parentJbzPercent: '40%' },
      },
      {
        role: 'mother' as const,
        outcome: 'SUCCESS' as const,
        summaryKind: 'findings' as const,
        flags: { isJbzChild: true, parentJbzPercent: '15' },
      },
    ];

    const { rows } = applyHouseholdInquiryToScoringRows(
      spec,
      { subjects },
      { subjectOverrides: { g_u49: 'father' } },
    );
    expect(rows.g_u49?.quantity).toBe(2);
  });

  it('azadeh grandchild counts both parents up to maxUnits', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_az',
          sectionId: 's1',
          labelFa: 'نوه آزاده',
          pointsPerUnit: 200,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'azadehGrandchild',
          inquiryPercentMin: 0,
        },
      ],
      capGroups: [],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        { role: 'father', outcome: 'SUCCESS', summaryKind: 'findings', flags: { isAzdChild: true } },
        { role: 'mother', outcome: 'SUCCESS', summaryKind: 'findings', flags: { isAzdChild: true } },
      ],
    });
    expect(rows.g_az?.quantity).toBe(2);
  });

  it('azadeh grandchild matches if either parent is azadeh child', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'g_az',
          sectionId: 's1',
          labelFa: 'نوه آزاده',
          pointsPerUnit: 200,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'azadehGrandchild',
          inquiryPercentMin: 0,
        },
      ],
      capGroups: [],
    };

    const { rows, resolvedSubjects } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        { role: 'father', outcome: 'SUCCESS', summaryKind: 'findings', flags: { isAzdChild: true } },
        { role: 'mother', outcome: 'SUCCESS', summaryKind: 'empty_success', flags: {} },
      ],
    });
    expect(rows.g_az?.quantity).toBe(1);
    expect(resolvedSubjects.g_az).toBe('father');
  });

  it('infers child (student) basis for «فرزند جانباز تا 25» label', () => {
    const t = inferPercentTierFromLabelFa('فرزند جانباز تا 25  درصد(2000 امتیاز)');
    expect(t?.basis).toBe('janbaazChild');
    expect(t?.min).toBe(0);
    expect(t?.max).toBe(25);
  });

  it('does not match u25 child tier from parentJbzPercent on student flags alone', () => {
    const tiered: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'jbz_u25_child',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا 25',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'jbz_u25_grand',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 25 درصد',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
      ],
      capGroups: [],
    };

    const bundle = {
      subjects: [
        {
          role: 'student' as const,
          outcome: 'SUCCESS',
          summaryKind: 'findings' as const,
          flags: { isJbzChild: false, jbzPercent: 0, parentJbzPercent: 5 },
        },
        {
          role: 'mother' as const,
          outcome: 'SUCCESS',
          summaryKind: 'findings' as const,
          flags: { isJbzChild: true, jbzPercent: 5 },
        },
      ],
    };

    const { rows, resolvedSubjects } = applyHouseholdInquiryToScoringRows(tiered, bundle);
    expect(rows.jbz_u25_child?.quantity ?? 0).toBe(0);
    expect(rows.jbz_u25_grand?.quantity).toBe(1);
    expect(resolvedSubjects.jbz_u25_grand).toBe('mother');
  });

  it('does not award نوه when father is himself veteran (فرزند جانباز only)', () => {
    /** سناریوی علی سان غلامی: پدر جانباز ۱۵٪ — نباید ۲ مورد نوه بدهد */
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'child_u25',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا ۲۵ درصد (۲۰۰۰ امتیاز)',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'grand_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا ۴۹ درصد (هر مورد ۱۵۰ امتیاز) حداکثر ۲ مورد',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: 15, jbzPercent: 0 },
        },
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbz: true, jbzPercent: 15, isJbzChild: false },
        },
        {
          role: 'mother',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: {
            isJbz: false,
            isJbzChild: false,
            jbzPercent: 0,
            spouseJbzPercent: 15,
          },
        },
      ],
    });

    expect(rows.child_u25?.quantity).toBe(1);
    expect(rows.grand_u49?.quantity ?? 0).toBe(0);
  });

  it('uses parentJbzPercent for فرزند جانباز tiers (35% → 25-49 not u25)', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'child_u25',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا 25',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'child_25_49',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 25 تا 49',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 25,
          inquiryPercentMax: 50,
        },
        {
          id: 'child_50_69',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 50 تا 69',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 50,
          inquiryPercentMax: 70,
        },
        {
          id: 'grand_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };

    const fatherVeteran = {
      role: 'father' as const,
      outcome: 'SUCCESS' as const,
      summaryKind: 'findings' as const,
      flags: { isJbz: true, jbzPercent: 35, isJbzChild: false },
    };
    const motherSpouse = {
      role: 'mother' as const,
      outcome: 'SUCCESS' as const,
      summaryKind: 'findings' as const,
      flags: { spouseJbzPercent: 35, isJbzChild: false, isJbz: false },
    };

    const at35 = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: 35, jbzPercent: 0 },
        },
        fatherVeteran,
        motherSpouse,
      ],
    });
    expect(at35.rows.child_u25?.quantity ?? 0).toBe(0);
    expect(at35.rows.child_25_49?.quantity).toBe(1);
    expect(at35.rows.child_50_69?.quantity ?? 0).toBe(0);
    expect(at35.rows.grand_u49?.quantity ?? 0).toBe(0);

    const at30 = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: 30, jbzPercent: 0 },
        },
        { ...fatherVeteran, flags: { isJbz: true, jbzPercent: 30, isJbzChild: false } },
        motherSpouse,
      ],
    });
    expect(at30.rows.child_25_49?.quantity).toBe(1);
    expect(at30.rows.child_u25?.quantity ?? 0).toBe(0);
    expect(at30.rows.grand_u49?.quantity ?? 0).toBe(0);

    const at55 = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: 55, jbzPercent: 0 },
        },
        { ...fatherVeteran, flags: { isJbz: true, jbzPercent: 55, isJbzChild: false } },
        motherSpouse,
      ],
    });
    expect(at55.rows.child_50_69?.quantity).toBe(1);
    expect(at55.rows.child_25_49?.quantity ?? 0).toBe(0);
    expect(at55.rows.child_u25?.quantity ?? 0).toBe(0);
    expect(at55.rows.grand_u49?.quantity ?? 0).toBe(0);

    const at15 = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, parentJbzPercent: 15, jbzPercent: 0 },
        },
        { ...fatherVeteran, flags: { isJbz: true, jbzPercent: 15, isJbzChild: false } },
        { ...motherSpouse, flags: { spouseJbzPercent: 15, isJbzChild: false, isJbz: false } },
      ],
    });
    expect(at15.rows.child_u25?.quantity).toBe(1);
    expect(at15.rows.child_25_49?.quantity ?? 0).toBe(0);
    expect(at15.rows.grand_u49?.quantity ?? 0).toBe(0);
  });

  it('azadeh + janbaaz 35% does not fake grandchild and picks 5000 child tier', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'azd_child',
          sectionId: 's1',
          labelFa: 'فرزند آزاده',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryFlagKey: 'isAzdChild',
          inquirySubjectRole: 'student',
        },
        {
          id: 'child_u25',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا 25',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'child_25_49',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 25 تا 49',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 25,
          inquiryPercentMax: 50,
        },
        {
          id: 'grand_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: {
            isAzdChild: true,
            isJbzChild: true,
            parentJbzPercent: 35,
            jbzPercent: 0,
          },
        },
        {
          role: 'father',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbz: true, jbzPercent: 35, isJbzChild: false },
        },
        {
          role: 'mother',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { spouseJbzPercent: 35, isJbzChild: false },
        },
      ],
    });

    expect(rows.azd_child?.quantity).toBe(1);
    expect(rows.child_25_49?.quantity).toBe(1);
    expect(rows.child_u25?.quantity ?? 0).toBe(0);
    expect(rows.grand_u49?.quantity ?? 0).toBe(0);
  });

  it('student who is only isJbz (not isJbzChild) does not fill فرزند جانباز percent tiers', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'child_25_49',
          sectionId: 's1',
          labelFa: 'فرزند جانباز 25 تا 49',
          pointsPerUnit: 5000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 25,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };
    const { rows } = applyHouseholdInquiryToScoringRows(spec, {
      subjects: [
        {
          role: 'student',
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbz: true, jbzPercent: 40, isJbzChild: false },
        },
      ],
    });
    expect(rows.child_25_49?.quantity ?? 0).toBe(0);
  });

  it('re-applies inquiry by zeroing rows that no longer match', () => {
    const spec: FormScoringSpecExtension = {
      schemaVersion: 2,
      criteria: [
        {
          id: 'child_u25',
          sectionId: 's1',
          labelFa: 'فرزند جانباز تا 25',
          pointsPerUnit: 2000,
          maxUnits: 1,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazChild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 25,
        },
        {
          id: 'grand_u49',
          sectionId: 's1',
          labelFa: 'نوه جانباز تا 49',
          pointsPerUnit: 150,
          maxUnits: 2,
          inputUnit: 'DISCRETE',
          fillsFromInquiry: true,
          manualEntryAllowed: false,
          inquiryMatchMode: 'percentTier',
          inquiryTierBasis: 'janbaazGrandchild',
          inquiryPercentMin: 0,
          inquiryPercentMax: 50,
        },
      ],
      capGroups: [],
    };

    const bundle = {
      subjects: [
        {
          role: 'student' as const,
          outcome: 'SUCCESS',
          summaryKind: 'empty_success',
          flags: {},
        },
        {
          role: 'mother' as const,
          outcome: 'SUCCESS',
          summaryKind: 'findings',
          flags: { isJbzChild: true, jbzPercent: 5 },
        },
      ],
    };

    const staleRows = {
      child_u25: { quantity: 1, source: 'INQUIRY' as const },
      grand_u49: { quantity: 0, source: 'INQUIRY' as const },
    };

    const { rows } = applyHouseholdInquiryToScoringRows(spec, bundle, { existingRows: staleRows });
    expect(rows.child_u25?.quantity).toBe(0);
    expect(rows.grand_u49?.quantity).toBe(1);
  });

  it('alignInquiryTierBasisWithLabel enables grandchild inquiry from label', () => {
    const aligned = alignInquiryTierBasisWithLabel({
      id: 'shahed.criterion.13',
      sectionId: 's1',
      labelFa: 'نـوه جانباز تا 49 درصد(هر مورد 150 امتیاز)حداکثر 2مورد',
      pointsPerUnit: 1,
      inputUnit: 'DISCRETE',
      fillsFromInquiry: false,
      manualEntryAllowed: true,
    });
    expect(aligned.fillsFromInquiry).toBe(true);
    expect(aligned.inquiryTierBasis).toBe('janbaazGrandchild');
    expect(aligned.pointsPerUnit).toBe(150);
    expect(aligned.maxUnits).toBe(2);
    expect(aligned.maxLinePoints).toBe(300);
  });
});
