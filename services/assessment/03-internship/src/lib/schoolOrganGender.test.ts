import { describe, expect, it } from 'vitest';
import {
  applySchoolGenderToFormData,
  schoolStudentGenderFromGendertypeId,
  schoolStudentGenderFromOrganDetails,
} from './schoolOrganGender.js';

describe('schoolOrganGender', () => {
  it('maps sida2 gendertype_id to student gender codes', () => {
    expect(schoolStudentGenderFromGendertypeId(1)).toBe('male');
    expect(schoolStudentGenderFromGendertypeId(2)).toBe('female');
    expect(schoolStudentGenderFromGendertypeId(3)).toBe('both');
    expect(schoolStudentGenderFromGendertypeId(9)).toBeNull();
  });

  it('reads gendertype_id from organ details', () => {
    expect(
      schoolStudentGenderFromOrganDetails({
        sida2: { gendertype_id: 1, name: 'هنرستان نمونه' },
      }),
    ).toBe('male');
  });

  it('does not overwrite existing school type gender metadata', () => {
    const out = applySchoolGenderToFormData({ schoolTypeGender: 'female' }, 'male');
    expect(out.schoolTypeGender).toBe('female');
    expect(out.schoolGenderInferred).toBeUndefined();
  });

  it('stores school type gender separately from registrant gender', () => {
    const out = applySchoolGenderToFormData({ grade: '11' }, 'male');
    expect(out.schoolTypeGender).toBe('male');
    expect(out.studentGender).toBeUndefined();
    expect(out.schoolGenderInferred).toBe(true);
  });
});
