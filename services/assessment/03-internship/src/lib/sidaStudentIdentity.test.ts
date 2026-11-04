import test from 'node:test';
import assert from 'node:assert/strict';
import {
  certificatePlaceFromSida,
  formatSidaJalaliBirthDate,
  mapSidaEducationIdentityRow,
} from './sidaStudentIdentity.js';

test('formatSidaJalaliBirthDate reads compact jalali birth date', () => {
  assert.equal(formatSidaJalaliBirthDate(13920925), '1392/09/25');
  assert.equal(formatSidaJalaliBirthDate('13880301'), '1388/03/01');
  assert.equal(formatSidaJalaliBirthDate(''), '');
});

test('certificate place prefers birth place then issue place', () => {
  assert.equal(certificatePlaceFromSida('زابل', 'زهک'), 'زابل');
  assert.equal(certificatePlaceFromSida('', 'زهک'), 'زهک');
});

test('mapSidaEducationIdentityRow keeps birth date, place, and real school id', () => {
  const row = mapSidaEducationIdentityRow({
    birthDate: 13920925,
    birthPlace: 'زابل',
    issuePlace: 'زهک',
    schoolId: 95116836,
    studentId: 272356688,
    schoolGrade: 12,
  });
  assert.ok(row);
  assert.equal(row?.birthDateJalali, '1392/09/25');
  assert.equal(row?.birthYear, '1392');
  assert.equal(row?.certificatePlace, 'زابل');
  assert.equal(row?.schoolId, '95116836');
  assert.equal(row?.studentId, '272356688');
});

test('mapSidaEducationIdentityRow drops mock sida school id used for photos', () => {
  const row = mapSidaEducationIdentityRow({
    birthDate: 13900101,
    birthPlace: 'تهران',
    schoolId: 95064410,
  });
  assert.equal(row?.schoolId, '');
  assert.equal(row?.birthPlace, 'تهران');
});
