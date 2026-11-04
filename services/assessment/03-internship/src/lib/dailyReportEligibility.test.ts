import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isReportDateInPermitWindow,
  isReportDateNotAfterToday,
  normalizeShamsiDate,
  resolveSelectableEndDate,
} from './dailyReportEligibility.js';

test('normalizeShamsiDate — pads month/day and accepts fa digits', () => {
  assert.equal(normalizeShamsiDate('1404/1/2'), '1404/01/02');
  assert.equal(normalizeShamsiDate('۱۴۰۴/۰۱/۱۵'), '1404/01/15');
  assert.equal(normalizeShamsiDate('1404-01-15'), '1404/01/15');
  assert.equal(normalizeShamsiDate('bad'), null);
});

test('isReportDateInPermitWindow — inclusive bounds', () => {
  assert.equal(isReportDateInPermitWindow('1404/01/10', '1404/01/01', '1404/01/31'), true);
  assert.equal(isReportDateInPermitWindow('1404/01/01', '1404/01/01', '1404/01/31'), true);
  assert.equal(isReportDateInPermitWindow('1404/01/31', '1404/01/01', '1404/01/31'), true);
  assert.equal(isReportDateInPermitWindow('1403/12/29', '1404/01/01', '1404/01/31'), false);
  assert.equal(isReportDateInPermitWindow('1404/02/01', '1404/01/01', '1404/01/31'), false);
});

test('resolveSelectableEndDate — min(permitEnd, today)', () => {
  assert.equal(resolveSelectableEndDate('1404/12/29', '1404/05/10'), '1404/05/10');
  assert.equal(resolveSelectableEndDate('1404/04/01', '1404/05/10'), '1404/04/01');
  assert.equal(resolveSelectableEndDate('1404/05/10', '1404/05/10'), '1404/05/10');
});

test('isReportDateNotAfterToday — blocks future', () => {
  assert.equal(isReportDateNotAfterToday('1404/05/10', '1404/05/10'), true);
  assert.equal(isReportDateNotAfterToday('1404/05/09', '1404/05/10'), true);
  assert.equal(isReportDateNotAfterToday('1404/05/11', '1404/05/10'), false);
});
