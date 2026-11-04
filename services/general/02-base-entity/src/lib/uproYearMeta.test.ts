import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildStudentEnrollmentEntry,
  flatBlockFromPrimaryEntry,
  isPreferredUproSchoolGradeCandidate,
  parseUproMetaYearKey,
  pickPrimaryEnrollmentEntry,
  parseTermNumberList,
  parseUproYearMetaBlock,
  schoolGradeFromPopMetaList,
  schoolGradeSelectionFromPopMetaList,
} from './uproYearMeta.js';

describe('uproYearMeta', () => {
  it('parseTermNumberList — multi-value array', () => {
    assert.deepEqual(parseTermNumberList([4, 5]), [4, 5]);
    assert.deepEqual(parseTermNumberList(1), [1]);
  });

  it('parseUproMetaYearKey — plain year and year-term', () => {
    assert.deepEqual(parseUproMetaYearKey('1403'), { year: 1403, term: null, rawKey: '1403' });
    assert.deepEqual(parseUproMetaYearKey('1404'), { year: 1404, term: null, rawKey: '1404' });
    assert.deepEqual(parseUproMetaYearKey('1404-1'), { year: 1404, term: 1, rawKey: '1404-1' });
    assert.equal(parseUproMetaYearKey('roles.student'), null);
    assert.equal(parseUproMetaYearKey('1404-1405'), null);
  });

  it('isPreferredUproSchoolGradeCandidate — year then year-term specificity', () => {
    const y1403 = parseUproMetaYearKey('1403')!;
    const y1404 = parseUproMetaYearKey('1404')!;
    const y1404t1 = parseUproMetaYearKey('1404-1')!;
    assert.equal(isPreferredUproSchoolGradeCandidate(y1404, y1403), true);
    assert.equal(isPreferredUproSchoolGradeCandidate(y1403, y1404), false);
    assert.equal(isPreferredUproSchoolGradeCandidate(y1404t1, y1404), true);
    assert.equal(isPreferredUproSchoolGradeCandidate(y1404, y1404t1), false);
  });

  it('schoolGradeFromPopMetaList — prefers 1404-1 scalar over older 1403 array', () => {
    const grade = schoolGradeFromPopMetaList([
      {
        '1402': { grade: [7] },
        '1403': { term: [1], grade: [8], major: [14], stage: [5] },
      },
      {
        '1404-1': {
          term: '1',
          grade: '9',
          major: '14',
          stage: '5',
          status: 1,
          classroom: '12337521',
          studentId: '26573601',
        },
      },
    ]);
    assert.equal(grade, 9);
  });

  it('schoolGradeFromPopMetaList — keeps legacy plain year with array grade', () => {
    assert.equal(schoolGradeFromPopMetaList([{ '1403': { grade: [8], major: [14] } }]), 8);
  });

  it('schoolGradeFromPopMetaList — plain 1404 still works alongside older years', () => {
    assert.equal(
      schoolGradeFromPopMetaList([
        { '1403': { grade: [8] } },
        { '1404': { grade: [9], term: [1] } },
      ]),
      9,
    );
  });

  it('schoolGradeFromPopMetaList — year-term beats plain same year', () => {
    assert.equal(
      schoolGradeFromPopMetaList([
        {
          '1404': { grade: [8] },
          '1404-1': { grade: '9', term: '1' },
        },
      ]),
      9,
    );
  });

  it('schoolGradeSelectionFromPopMetaList — returns winning year with grade', () => {
    const sel = schoolGradeSelectionFromPopMetaList([
      { '1404': { grade: [6] } },
      { '1405-1': { grade: '7', term: '1' } },
    ]);
    assert.deepEqual(sel, { grade: 7, year: 1405 });
  });

  it('parseUproYearMetaBlock — scalar grade string like new 1404-1 blocks', () => {
    const block = parseUproYearMetaBlock(
      {
        '1404-1': {
          term: '1',
          grade: '9',
          major: '14',
          stage: '5',
          status: 1,
        },
      },
      '1404-1',
    );
    assert.equal(block.grade, 9);
    assert.equal(block.major, '14');
    assert.equal(block.term, 1);
  });

  it('parseUproYearMetaBlock — keeps all terms from meta year block', () => {
    const block = parseUproYearMetaBlock(
      {
        '1404': {
          term: [4, 5],
          grade: [16],
          major: [15000],
          stage: [11],
          status: 1,
        },
      },
      '1404',
    );
    assert.deepEqual(block.terms, [4, 5]);
    assert.equal(block.term, 4);
    assert.equal(block.grade, 16);
  });

  it('buildStudentEnrollmentEntry — per-row snapshot', () => {
    const entry = buildStudentEnrollmentEntry(
      42,
      'IR2O2.example.school',
      {
        '1404': {
          term: [5],
          grade: [16],
          major: [15000],
          stage: [11],
          status: 1,
        },
      },
      '1404',
    );
    assert.ok(entry);
    assert.equal(entry.profileRowId, 42);
    assert.equal(entry.schoolOrgPath, 'IR2O2.example.school');
    assert.deepEqual(entry.terms, [5]);
    assert.equal(entry.major, '15000');
  });

  it('flatBlockFromPrimaryEntry — legacy flat fields from newest row only', () => {
    const term4 = buildStudentEnrollmentEntry(
      100,
      'IR2O2.school.a',
      {
        '1404': { term: [4], grade: [16], major: [16000], stage: [11], status: 1 },
      },
      '1404',
    );
    const term5 = buildStudentEnrollmentEntry(
      99,
      'IR2O2.school.b',
      {
        '1404': { term: [5], grade: [16], major: [15000], stage: [11], status: 1 },
      },
      '1404',
    );
    assert.ok(term4 && term5);

    const flat = flatBlockFromPrimaryEntry(term4);
    assert.deepEqual(flat.terms, [4]);
    assert.equal(flat.major, '16000');
    assert.notEqual(flat.major, term5.major);
  });

  it('pickPrimaryEnrollmentEntry — prefers matching school for flat legacy', () => {
    const term4 = buildStudentEnrollmentEntry(
      100,
      'IR2O2.school.a',
      { '1404': { term: [4], grade: [16], major: [16000], stage: [11], status: 1 } },
      '1404',
    );
    const term5 = buildStudentEnrollmentEntry(
      99,
      'IR2O2.school.b',
      { '1404': { term: [5], grade: [16], major: [15000], stage: [11], status: 1 } },
      '1404',
    );
    assert.ok(term4 && term5);

    const entries = [term4, term5];
    assert.equal(pickPrimaryEnrollmentEntry(entries, 'IR2O2.school.a').profileRowId, 100);
    assert.equal(pickPrimaryEnrollmentEntry(entries, 'IR2O2.school.b').profileRowId, 99);
    assert.equal(pickPrimaryEnrollmentEntry(entries, null).profileRowId, 100);
  });
});
