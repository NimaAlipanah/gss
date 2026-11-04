import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isInternshipRosterEligibleStudentProfile,
  isInternshipRosterStudentRow,
} from './schoolRoster.js';

test('isInternshipRosterStudentRow — keeps staff regardless of grade', () => {
  assert.equal(isInternshipRosterStudentRow({ role: 'manager', grade: 10 }), true);
  assert.equal(isInternshipRosterStudentRow({ role: 'supervisor', grade: null }), true);
});

test('isInternshipRosterStudentRow — only student grades 11 and 12', () => {
  assert.equal(isInternshipRosterStudentRow({ role: 'student', grade: 11 }), true);
  assert.equal(isInternshipRosterStudentRow({ role: 'student', grade: '12' }), true);
  assert.equal(isInternshipRosterStudentRow({ role: 'student', grade: 10 }), false);
  assert.equal(isInternshipRosterStudentRow({ role: 'student', grade: null }), false);
  assert.equal(isInternshipRosterStudentRow({ role: 'student', grade: '' }), false);
});

test('isInternshipRosterEligibleStudentProfile — active year + grade 11/12', () => {
  assert.equal(
    isInternshipRosterEligibleStudentProfile({
      meta: { '1404': { status: 1, grade: 11, major: '71310' } },
    }),
    true,
  );
  assert.equal(
    isInternshipRosterEligibleStudentProfile({
      meta: { '1404': { status: 1, grade: 10 } },
    }),
    false,
  );
  assert.equal(
    isInternshipRosterEligibleStudentProfile({
      meta: { '1404': { status: 0, grade: 12 } },
    }),
    false,
  );
});
