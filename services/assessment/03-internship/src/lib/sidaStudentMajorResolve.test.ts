import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  academicYearKeyFromClass,
  pickStudentMajorCode,
} from './sidaStudentMajorResolve.js';

test('pickStudentMajorCode — اولین کد عددی؛ عنوان رشته کد نیست', () => {
  assert.equal(pickStudentMajorCode(undefined, '', 'شبکه و نرم‌افزار', '71310', '68810'), '71310');
  assert.equal(pickStudentMajorCode('', null), '');
});

test('academicYearKeyFromClass — سال شروع از برچسب سال تحصیلی', () => {
  assert.equal(academicYearKeyFromClass('1404-1405'), '1404');
  assert.equal(academicYearKeyFromClass('۱۴۰۴-۱۴۰۵'), '1404');
});

test('ارسال نمره جزئیات UPRO را می‌خواهد تا major برگردد', () => {
  const src = readFileSync(new URL('./sidaStudentMajorResolve.ts', import.meta.url), 'utf8');
  assert.match(src, /includeDetails:\s*true/);
});
