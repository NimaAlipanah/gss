import assert from 'node:assert/strict';
import test from 'node:test';
import {
  academicYearsMatch,
  INDIVIDUAL_HOUR_CAP,
  isSchoolAdminStaffScope,
  normalizeAcademicYearKey,
  parseSchoolAdminStaffAcademicYear,
  schoolAdminStaffCourseKey,
  SCHOOL_ADMIN_STAFF_COURSE_KEY,
  SCHOOL_ADMIN_STAFF_KEY_PREFIX,
} from './courseStaffHourCap.js';

test('ثابت سقف ساعت — کلید قدیمی و سقف فردی', () => {
  assert.equal(SCHOOL_ADMIN_STAFF_COURSE_KEY, '__school_admin_staff__');
  assert.equal(INDIVIDUAL_HOUR_CAP, 146);
});

test('پروفایل تخصیص آموزشگاه بر اساس سال تحصیلی محدود می‌شود', () => {
  assert.equal(schoolAdminStaffCourseKey('1404-1405'), `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}1404-1405`);
  assert.equal(schoolAdminStaffCourseKey('۱۴۰۴–۱۴۰۵'), `${SCHOOL_ADMIN_STAFF_KEY_PREFIX}1404-1405`);
  assert.equal(parseSchoolAdminStaffAcademicYear('__school_admin_staff__:1404-1405'), '1404-1405');
  assert.equal(parseSchoolAdminStaffAcademicYear(SCHOOL_ADMIN_STAFF_COURSE_KEY), null);
  assert.equal(isSchoolAdminStaffScope('__school_admin_staff__:1404-1405'), true);
  assert.equal(isSchoolAdminStaffScope(SCHOOL_ADMIN_STAFF_COURSE_KEY), true);
  assert.equal(isSchoolAdminStaffScope('some-uuid'), false);
});

test('تطبیق سال تحصیلی با خط تیره و ارقام فارسی', () => {
  assert.equal(normalizeAcademicYearKey('۱۴۰۴–۱۴۰۵'), '1404-1405');
  assert.equal(academicYearsMatch('1404-1405', '۱۴۰۴–۱۴۰۵'), true);
  assert.equal(academicYearsMatch('1404-1405', '1403-1404'), false);
});

test('نمونه فرمول سقف بر اساس تعداد هنرجو', () => {
  assert.equal(Math.round(200 * 1.15 * 100) / 100, 230);
  assert.equal(Math.round(100 * 0.9 * 100) / 100, 90);
  assert.equal(Math.round((100 * 0.9 + 100 * 1.15) * 100) / 100, 205);
});
