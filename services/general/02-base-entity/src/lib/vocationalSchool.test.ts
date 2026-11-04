import { describe, expect, it } from 'vitest';
import {
  isVocationalSchoolFromSida2,
  isVocationalStagetypeId,
  parseVocationalOnlyQuery,
  parseStagetypeIdFromSida2,
  VOCATIONAL_STAGETYPE_IDS,
} from './vocationalSchool.js';

describe('vocational school (sida2.stagetype_id)', () => {
  it('recognizes فنی‌حرفه‌ای and کاردانش stagetype ids', () => {
    expect(VOCATIONAL_STAGETYPE_IDS).toEqual([12, 15, 37]);
    expect(isVocationalStagetypeId(12)).toBe(true);
    expect(isVocationalStagetypeId(15)).toBe(true);
    expect(isVocationalStagetypeId(37)).toBe(true);
    expect(isVocationalStagetypeId(3)).toBe(false);
    expect(isVocationalStagetypeId(11)).toBe(false);
  });

  it('parses stagetype_id from sida2 json', () => {
    expect(parseStagetypeIdFromSida2({ stagetype_id: 12 })).toBe(12);
    expect(parseStagetypeIdFromSida2({ stagetype_id: '15' })).toBe(15);
    expect(isVocationalSchoolFromSida2({ stagetype_id: 12 })).toBe(true);
    expect(isVocationalSchoolFromSida2({ stagetype_id: 37 })).toBe(true);
    expect(isVocationalSchoolFromSida2({ stagetype_id: 3 })).toBe(false);
  });

  it('parses vocational_only query flags', () => {
    expect(parseVocationalOnlyQuery({ vocational_only: '1' })).toBe(true);
    expect(parseVocationalOnlyQuery({ vocationalOnly: 'true' })).toBe(true);
    expect(parseVocationalOnlyQuery({ school_kind: 'vocational' })).toBe(true);
    expect(parseVocationalOnlyQuery({ vocational_only: '0' })).toBe(false);
    expect(parseVocationalOnlyQuery({})).toBe(false);
  });
});
