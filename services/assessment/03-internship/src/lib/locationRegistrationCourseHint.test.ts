import { describe, expect, it } from 'vitest';
import { applyLocationCourseHintToFormData } from './locationRegistrationCourseHint.js';

describe('locationRegistrationCourseHint', () => {
  it('fills missing course hint fields without overwriting existing values', () => {
    const out = applyLocationCourseHintToFormData(
      { periodType: 'summer', grade: '11', major: '16000' },
      { periodType: 'during_year', locationScope: 'outside_school', studentGender: 'male' },
    );
    expect(out.periodType).toBe('summer');
    expect(out.locationScope).toBe('outside_school');
    expect(out.permitCohortGenderHint).toBe('male');
    expect(out.studentGender).toBeUndefined();
  });

  it('applies all hints when form_data is empty', () => {
    const out = applyLocationCourseHintToFormData(
      { grade: '12', major: '17000' },
      { periodType: 'during_year', locationScope: 'inside_school', studentGender: 'female' },
    );
    expect(out.periodType).toBe('during_year');
    expect(out.locationScope).toBe('inside_school');
    expect(out.permitCohortGenderHint).toBe('female');
    expect(out.studentGender).toBeUndefined();
  });
});
