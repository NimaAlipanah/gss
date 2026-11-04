import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { schoolStudentGenderFromGendertypeId } from './schoolOrganGender.js';

describe('permit school gender mapping', () => {
  it('maps sida2 gendertype_id to male/female/both', () => {
    assert.equal(schoolStudentGenderFromGendertypeId(1), 'male');
    assert.equal(schoolStudentGenderFromGendertypeId(2), 'female');
    assert.equal(schoolStudentGenderFromGendertypeId(3), 'both');
    assert.equal(schoolStudentGenderFromGendertypeId(0), null);
  });
});
