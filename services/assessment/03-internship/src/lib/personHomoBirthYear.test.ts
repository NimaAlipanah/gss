import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBirthYearFromDateString,
  resolveBirthYearFromPersonHomo,
} from './personHomoBirthYear.js';

test('extractBirthYearFromDateString — Birthdate_shamsi compact', () => {
  assert.equal(extractBirthYearFromDateString('13690308'), '1369');
});

test('extractBirthYearFromDateString — jalali slash', () => {
  assert.equal(extractBirthYearFromDateString('1385/06/15'), '1385');
});

test('extractBirthYearFromDateString — gregorian iso', () => {
  assert.equal(extractBirthYearFromDateString('2006-09-06'), '1385');
});

test('extractBirthYearFromDateString — year only', () => {
  assert.equal(extractBirthYearFromDateString('1385'), '1385');
});

test('resolveBirthYearFromPersonHomo — prefers Birthdate_shamsi in birthMeta', () => {
  assert.equal(
    resolveBirthYearFromPersonHomo('2006-09-06', { Birthdate_shamsi: '13850615' }),
    '1385',
  );
});
