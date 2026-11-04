import assert from 'node:assert/strict';
import test from 'node:test';
import { orgPathWithinScope, profileOrPathMatchesSchool } from './orgPath.js';

const SCHOOL_95000962 = 'IR2O2OrO4O3s';
const SCHOOL_40965249 = 'IR2O2OrO4Oxa';

test('single-role manager / simple school path still matches', () => {
  assert.equal(profileOrPathMatchesSchool([SCHOOL_95000962], SCHOOL_95000962), true);
  assert.equal(profileOrPathMatchesSchool([SCHOOL_40965249], SCHOOL_40965249), true);
});

test('empty or missing or_path stays fail-open (previous behavior)', () => {
  assert.equal(profileOrPathMatchesSchool(null, SCHOOL_95000962), true);
  assert.equal(profileOrPathMatchesSchool(undefined, SCHOOL_95000962), true);
  assert.equal(profileOrPathMatchesSchool([], SCHOOL_95000962), true);
});

test('production dual-school manager: O3s + EC1 belongs to 95000962 only', () => {
  const managerO3s = ['IR2O2OrO4O3s', 'IR2O2OrO4O3sEC1'];
  assert.equal(profileOrPathMatchesSchool(managerO3s, SCHOOL_95000962), true);
  assert.equal(profileOrPathMatchesSchool(managerO3s, SCHOOL_40965249), false);
});

test('production dual-school manager: Oxa stays on 40965249 only', () => {
  const managerOxa = ['IR2O2OrO4Oxa'];
  assert.equal(profileOrPathMatchesSchool(managerOxa, SCHOOL_40965249), true);
  assert.equal(profileOrPathMatchesSchool(managerOxa, SCHOOL_95000962), false);
});

test('student classroom suffix EC1 matches the same school, not the other', () => {
  const student = ['IR2O2OrO4O3sEC1'];
  assert.equal(profileOrPathMatchesSchool(student, SCHOOL_95000962), true);
  assert.equal(profileOrPathMatchesSchool(student, SCHOOL_40965249), false);
});

test('does not leak a different school that shares the region prefix', () => {
  assert.equal(profileOrPathMatchesSchool(['IR2O2OrO4', 'IR2O2OrO4Oxa'], SCHOOL_95000962), false);
  assert.equal(profileOrPathMatchesSchool(['IR2O2OrO4O3s'], SCHOOL_40965249), false);
});

test('does not treat a new organ segment (O…) as the same school', () => {
  assert.equal(profileOrPathMatchesSchool(['IR2O2OrO4O3sO1'], SCHOOL_95000962), false);
});

test('orgPathWithinScope respects segment boundaries (O1 ≠ O12)', () => {
  assert.equal(orgPathWithinScope('IR2O2O12', 'IR2O2O1'), false);
  assert.equal(orgPathWithinScope('IR2O2O12O3', 'IR2O2O1'), false);
  assert.equal(orgPathWithinScope('IR2O2O1O3', 'IR2O2O1'), true);
  assert.equal(orgPathWithinScope('IR2O2O1', 'IR2O2O1'), true);
  assert.equal(orgPathWithinScope('IR2O2O8OhOs1', 'IR2O2O8Oh'), true);
  assert.equal(orgPathWithinScope('IR2O2O8Oha', 'IR2O2O8Oh'), false);
});
