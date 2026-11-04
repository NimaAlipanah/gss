import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isInternshipEligibleStudentProfileMeta,
  parseEligibleStudentGradesFromEnv,
  parseStudentGradeFromProfileMeta,
  resolveInternshipAcademicYearFromEnv,
} from './internshipStudentEligibility.js';

describe('internshipStudentEligibility', () => {
  it('parses grade from meta year block', () => {
    const meta = { '1404': { grade: 11, status: 1 } };
    assert.equal(parseStudentGradeFromProfileMeta(meta, '1404'), 11);
    assert.equal(parseStudentGradeFromProfileMeta(meta, '1403'), null);
    assert.equal(parseStudentGradeFromProfileMeta({ '1404': { grade: '12' } }, '1404'), 12);
  });

  it('accepts only grades 11 and 12 by default', () => {
    assert.equal(isInternshipEligibleStudentProfileMeta({ '1404': { grade: 11 } }, '1404'), true);
    assert.equal(isInternshipEligibleStudentProfileMeta({ '1404': { grade: 12 } }, '1404'), true);
    assert.equal(isInternshipEligibleStudentProfileMeta({ '1404': { grade: 10 } }, '1404'), false);
    assert.equal(isInternshipEligibleStudentProfileMeta({}, '1404'), false);
  });

  it('reads env defaults', () => {
    assert.equal(resolveInternshipAcademicYearFromEnv(undefined), '1404');
    assert.deepEqual(parseEligibleStudentGradesFromEnv('11,12'), [11, 12]);
    assert.deepEqual(parseEligibleStudentGradesFromEnv(''), [11, 12]);
  });
});
