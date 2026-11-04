import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeStudentExperienceSchoolPaths } from './studentWorkplaceExperienceEntry.js';

describe('mergeStudentExperienceSchoolPaths', () => {
  const origin = 'IR2O2O8O101O2020';
  const host = 'IR2O2O8O101O3030';

  it('regular student: only the session school', () => {
    assert.deepEqual(mergeStudentExperienceSchoolPaths(origin, null), [origin]);
  });

  it('guest student: session school plus host school', () => {
    assert.deepEqual(mergeStudentExperienceSchoolPaths(origin, host), [origin, host]);
  });

  it('dedupes and normalizes', () => {
    assert.deepEqual(mergeStudentExperienceSchoolPaths(` ${origin} `, origin), [origin]);
  });

  it('no session and no guest host: nothing allowed', () => {
    assert.deepEqual(mergeStudentExperienceSchoolPaths('', ''), []);
  });
});
