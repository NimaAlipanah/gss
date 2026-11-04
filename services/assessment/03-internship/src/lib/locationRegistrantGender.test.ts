import { describe, expect, it } from 'vitest';
import {
  applyRegistrantGenderToFormData,
  enrichLocationFormDataWithRegistrantGender,
  normalizeRegistrantGenderCode,
  normalizeTotalschoolSextypeId,
  nationalIdFromFormData,
  shouldSkipRegistrantGenderBackfill,
} from './locationRegistrantGender.js';

describe('locationRegistrantGender', () => {
  it('normalizes totalschool sextype_id', () => {
    expect(normalizeTotalschoolSextypeId('1')).toBe('male');
    expect(normalizeTotalschoolSextypeId('2')).toBe('female');
    expect(normalizeTotalschoolSextypeId('')).toBeNull();
  });

  it('normalizes gender text codes', () => {
    expect(normalizeRegistrantGenderCode('M')).toBe('male');
    expect(normalizeRegistrantGenderCode('FEMALE')).toBe('female');
    expect(normalizeRegistrantGenderCode('دختر')).toBe('female');
    expect(normalizeRegistrantGenderCode('')).toBeNull();
  });

  it('reads national id digits from form_data', () => {
    expect(nationalIdFromFormData({ natCode: '۰۰۱۲۳۴۵۶۷۸' })).toBe('0012345678');
  });

  it('writes authoritative registrant gender and clears inferred studentGender', () => {
    const out = applyRegistrantGenderToFormData(
      { studentGender: 'female', schoolGenderInferred: true, grade: '11' },
      'male',
      'totalschool',
    );
    expect(out.registrantGender).toBe('male');
    expect(out.gender).toBe('male');
    expect(out.registrantGenderSource).toBe('totalschool');
    expect(out.studentGender).toBeUndefined();
    expect(out.grade).toBe('11');
  });

  it('strips misplaced studentGender when school was inferred', () => {
    const out = applyRegistrantGenderToFormData(
      { studentGender: 'female', schoolGenderInferred: true, grade: '11' },
      'male',
      'totalschool',
    );
    expect(out.studentGender).toBeUndefined();
    expect(out.registrantGender).toBe('male');
  });

  it('strips studentGender when cohort both was stored on location form', () => {
    const out = applyRegistrantGenderToFormData(
      { studentGender: 'both', grade: '11' },
      'female',
      'totalschool',
    );
    expect(out.studentGender).toBeUndefined();
    expect(out.registrantGender).toBe('female');
  });

  it('skips enrich when national id is missing', async () => {
    const fd = { grade: '12' };
    const out = await enrichLocationFormDataWithRegistrantGender(fd);
    expect(out).toEqual(fd);
  });

  it('skips backfill when registrantGender already authoritative', () => {
    expect(
      shouldSkipRegistrantGenderBackfill({
        registrantGender: 'female',
        registrantGenderSource: 'totalschool_backfill',
      }),
    ).toBe(true);
    expect(shouldSkipRegistrantGenderBackfill({ registrantGender: 'male' })).toBe(true);
    expect(shouldSkipRegistrantGenderBackfill({ grade: '11' })).toBe(false);
    expect(
      shouldSkipRegistrantGenderBackfill(
        { registrantGender: 'female', registrantGenderSource: 'base_entity_backfill' },
        true,
      ),
    ).toBe(false);
  });
});
