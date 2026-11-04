import { describe, expect, it } from 'vitest';
import {
  isDistrictOrganPath,
  isExcludedDistrictName,
  isProvinceOrganPath,
  isSchoolOrganPath,
} from './organ.actions.js';

describe('organ path hierarchy — O + [0-9a-z]+ at every level', () => {
  it('accepts district with multi-digit id after O', () => {
    expect(isDistrictOrganPath('IR2O2OcO12', 'IR2O2Oc', 'سبزوار')).toBe(true);
    expect(isDistrictOrganPath('IR2O2O8O2325', 'IR2O2O8', 'اقلید')).toBe(true);
    expect(isDistrictOrganPath('IR2O2O8O9', 'IR2O2O8', 'منطقه')).toBe(true);
  });

  it('rejects suffix without leading O or with uppercase after O', () => {
    expect(isDistrictOrganPath('IR2O2OeKBqKBi', 'IR2O2Oe', 'نامعتبر')).toBe(false);
    expect(isDistrictOrganPath('IR2O2O8O9A', 'IR2O2O8', 'حرف بزرگ')).toBe(false);
  });

  it('rejects school-level path as district', () => {
    expect(isDistrictOrganPath('IR2O2O8O9Oa', 'IR2O2O8', 'مدرسه')).toBe(false);
  });

  it('accepts school with long id after O (digits / lowercase only)', () => {
    expect(isSchoolOrganPath('IR2O2O8O9Oa', 'IR2O2O8O9')).toBe(true);
    expect(isSchoolOrganPath('IR2O2O8O9O10801211', 'IR2O2O8O9')).toBe(true);
    expect(isSchoolOrganPath('IR2O2OcO12O99120201', 'IR2O2OcO12')).toBe(true);
  });

  it('rejects school suffix with uppercase', () => {
    expect(isSchoolOrganPath('IR2O2O8O9OM1', 'IR2O2O8O9')).toBe(false);
  });

  it('province under HQ — same suffix rule', () => {
    expect(isProvinceOrganPath('IR2O2O8')).toBe(true);
    expect(isProvinceOrganPath('IR2O2Oc')).toBe(true);
    expect(isProvinceOrganPath('IR2O2OeKBqKBi')).toBe(false);
  });

  it('excludes district names with blocked keywords', () => {
    expect(isExcludedDistrictName('منطقه استثنایی')).toBe(true);
    expect(isDistrictOrganPath('IR2O2O8O9', 'IR2O2O8', 'منطقه استثنایی')).toBe(false);
  });
});
