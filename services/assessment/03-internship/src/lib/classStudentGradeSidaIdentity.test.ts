import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentGradeSidaUpdate,
  studentsNeedingGradeSidaFill,
} from './classStudentGradeSidaIdentity.js';

test('studentsNeedingGradeSidaFill — فقط ردیف ناقص یا غایب', () => {
  const existing = new Map([
    ['a', { nationalId: '0123456789', sidaSchoolLocalId: '111' }],
    ['b', { nationalId: '0123456789', sidaSchoolLocalId: '' }],
    ['c', { nationalId: '', sidaSchoolLocalId: '111' }],
  ]);
  assert.deepEqual(studentsNeedingGradeSidaFill(['a', 'b', 'c', 'd'], existing).sort(), ['b', 'c', 'd']);
});

test('buildStudentGradeSidaUpdate — پر بودن را بازنویسی نمی‌کند و مهمان میزبان نمی‌گیرد', () => {
  assert.equal(
    buildStudentGradeSidaUpdate({
      studentUserId: 's1',
      existing: { nationalId: '0123456789', sidaSchoolLocalId: '111' },
      classSchoolLocalId: '111',
      isGuest: false,
      guestOriginSchoolLocalId: '',
      nationalCandidates: ['9999999999'],
    }),
    null,
  );
  const guest = buildStudentGradeSidaUpdate({
    studentUserId: 'g1',
    existing: { nationalId: '', sidaSchoolLocalId: '' },
    classSchoolLocalId: '111',
    isGuest: true,
    guestOriginSchoolLocalId: '222',
    nationalCandidates: ['9990006016'],
  });
  assert.equal(guest?.sidaSchoolLocalId, '222');
  assert.equal(guest?.nationalId, '9990006016');
  const guestNoOrigin = buildStudentGradeSidaUpdate({
    studentUserId: 'g2',
    classSchoolLocalId: '111',
    isGuest: true,
    guestOriginSchoolLocalId: '',
    nationalCandidates: [],
  });
  assert.equal(guestNoOrigin, null);
});

test('buildStudentGradeSidaUpdate — شناسه یکتای اتباع ۱۲رقمی ذخیره می‌شود', () => {
  const row = buildStudentGradeSidaUpdate({
    studentUserId: 'f1',
    existing: { nationalId: '', sidaSchoolLocalId: '' },
    classSchoolLocalId: '111',
    isGuest: false,
    guestOriginSchoolLocalId: '',
    nationalCandidates: ['123456789012'],
  });
  assert.equal(row?.nationalId, '123456789012');
  assert.equal(row?.sidaSchoolLocalId, '111');
});
