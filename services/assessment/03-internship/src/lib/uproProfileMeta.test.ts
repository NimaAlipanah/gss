import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isInternshipPermitGradeKey } from '../integrations/meduSida/schoolCapacity.js';
import {
  isInternshipRosterEligibleUproMeta,
  isInternshipYearMetaStatusActive,
  parseStudentProfileMeta,
} from './uproProfileMeta.js';

describe('parseStudentProfileMeta', () => {
  it('reads grade and major from year block arrays', () => {
    const parsed = parseStudentProfileMeta(
      {
        '1404': { grade: [11], major: [15000], stage: [11] },
      },
      '1404',
    );
    assert.equal(parsed.grade, 11);
    assert.equal(parsed.majorCode, '15000');
    assert.equal(parsed.stage, 11);
  });

  it('reads scalar legacy meta at root', () => {
    const parsed = parseStudentProfileMeta({ grade: 12, major: '16000' }, '1404');
    assert.equal(parsed.grade, 12);
    assert.equal(parsed.majorCode, '16000');
  });

  it('returns empty when year block missing', () => {
    const parsed = parseStudentProfileMeta({ '1403': { grade: [10] } }, '1404');
    assert.equal(parsed.grade, null);
    assert.equal(parsed.majorCode, '');
  });
});

describe('internship year meta status + roster eligibility', () => {
  it('requires meta[year].status = 1', () => {
    assert.equal(isInternshipYearMetaStatusActive({ '1404': { status: 1, grade: 11 } }, '1404'), true);
    assert.equal(isInternshipYearMetaStatusActive({ '1404': { status: '1', grade: 11 } }, '1404'), true);
    assert.equal(isInternshipYearMetaStatusActive({ '1404': { status: 0, grade: 11 } }, '1404'), false);
    assert.equal(isInternshipYearMetaStatusActive({ '1404': { grade: 11 } }, '1404'), false);
    assert.equal(isInternshipYearMetaStatusActive({ '1403': { status: 1, grade: 11 } }, '1404'), false);
  });

  it('eligible only when active year + grade 11/12', () => {
    const ok = (meta: Record<string, unknown>) =>
      isInternshipRosterEligibleUproMeta(meta, '1404', isInternshipPermitGradeKey);

    assert.equal(ok({ '1404': { status: 1, grade: 11 } }), true);
    assert.equal(ok({ '1404': { status: 1, grade: [12] } }), true);
    assert.equal(ok({ '1404': { status: 1, grade: 10 } }), false);
    assert.equal(ok({ '1404': { status: 0, grade: 11 } }), false);
    assert.equal(ok({ '1404': { grade: 11 } }), false);
  });
});
