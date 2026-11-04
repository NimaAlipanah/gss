import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  guestOriginSchoolLocalIdFromMeta,
  nextSidaSchoolLocalId,
  pickStudentNationalId,
  sidaSchoolLocalIdForStudent,
} from './schoolLocalIdSnapshot.js';

test('sidaSchoolLocalIdForStudent — مهمان کد مبدأ، بدون مبدأ خالی، عادی کد کلاس', () => {
  assert.equal(
    sidaSchoolLocalIdForStudent({
      classSchoolLocalId: '111',
      guestOriginSchoolLocalId: '222',
      isGuest: true,
    }),
    '222',
  );
  assert.equal(
    sidaSchoolLocalIdForStudent({
      classSchoolLocalId: '111',
      guestOriginSchoolLocalId: '',
      isGuest: true,
    }),
    '',
  );
  assert.equal(
    sidaSchoolLocalIdForStudent({
      classSchoolLocalId: '111',
      guestOriginSchoolLocalId: null,
      isGuest: true,
    }),
    '',
  );
  assert.equal(
    sidaSchoolLocalIdForStudent({
      classSchoolLocalId: '111',
      guestOriginSchoolLocalId: '',
    }),
    '111',
  );
  assert.equal(
    sidaSchoolLocalIdForStudent({
      classSchoolLocalId: '111',
      guestOriginSchoolLocalId: null,
    }),
    '111',
  );
});

test('nextSidaSchoolLocalId — مقدار پر را با میزبان عوض نمی‌کند', () => {
  assert.equal(
    nextSidaSchoolLocalId({ existing: '', next: '111', hostSchoolLocalId: '111' }),
    '111',
  );
  assert.equal(
    nextSidaSchoolLocalId({ existing: '333', next: '111', hostSchoolLocalId: '111' }),
    '333',
  );
  assert.equal(
    nextSidaSchoolLocalId({ existing: '111', next: '333', hostSchoolLocalId: '111' }),
    '333',
  );
  assert.equal(
    nextSidaSchoolLocalId({ existing: '333', next: '', hostSchoolLocalId: '111' }),
    '333',
  );
});

test('guestOriginSchoolLocalIdFromMeta — کلیدهای ذخیره شده در عضویت مهمان', () => {
  assert.equal(
    guestOriginSchoolLocalIdFromMeta({ originSchoolLocalId: '46529408' }),
    '46529408',
  );
  assert.equal(guestOriginSchoolLocalIdFromMeta({ origin_school_local_id: '9' }), '9');
  assert.equal(guestOriginSchoolLocalIdFromMeta({}), '');
});

test('pickStudentNationalId — ده رقم و ارقام فارسی', () => {
  assert.equal(pickStudentNationalId('', '۰۰۱۲۳۴۵۶۷۸'), '0012345678');
  assert.equal(pickStudentNationalId('9990006016', 'other'), '9990006016');
  assert.equal(pickStudentNationalId('123'), '');
});

test('pickStudentNationalId — شناسه یکتای اتباع ۸ تا ۱۲ رقم', () => {
  assert.equal(pickStudentNationalId('123456789012'), '123456789012');
  assert.equal(pickStudentNationalId('9990006016', '12345678901'), '12345678901');
  assert.equal(pickStudentNationalId('12345678'), '12345678');
});

test('مایگریشن و اسکیما — ستون‌های local id سه فرایند، بدون DROP', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const migration = readFileSync(
    join(
      dir,
      '../../../../../databases/assessment/03-internship/migration/internship.school-local-ids-three-processes.20261005010900.sql',
    ),
    'utf8',
  );
  const schema = readFileSync(
    join(dir, '../../../../../databases/assessment/03-internship/internship.schema.sql'),
    'utf8',
  );
  const bootstrap = readFileSync(join(dir, '../db/index.ts'), 'utf8');
  for (const src of [migration, bootstrap]) {
    assert.match(src, /operational_classes[\s\S]*school_local_id/);
    assert.match(src, /guest_teacher_memberships[\s\S]*origin_school_local_id/);
    assert.match(src, /guest_teacher_memberships[\s\S]*host_school_local_id/);
    assert.match(src, /course_staff_assignment_profiles[\s\S]*main_unit_local_id/);
    assert.match(src, /course_staff_approved_snapshots[\s\S]*school_local_id/);
    assert.match(src, /class_student_grades[\s\S]*sida_school_local_id/);
    assert.match(src, /class_grade_finalized_snapshots[\s\S]*school_local_id/);
  }
  assert.doesNotMatch(migration, /DROP COLUMN/);
  assert.match(schema, /operational_classes[\s\S]*school_local_id/);
  assert.match(schema, /sida_school_local_id/);
  assert.match(schema, /student_national_id/);
  assert.doesNotMatch(migration, /DROP TABLE/);
});
