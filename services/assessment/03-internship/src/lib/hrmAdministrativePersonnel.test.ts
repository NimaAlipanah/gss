import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAdministrativeStaffAssignmentEligible,
  isEligibleAdminSignificationHours,
  isForbiddenAdminPosition,
  labelForAdminPositionCode,
  mapHrmPositionToCode,
  resolveAdminPositionLabel,
} from './hrmAdministrativePersonnel.js';

test('mapHrmPositionToCode — manager and deputies', () => {
  assert.equal(mapHrmPositionToCode('مدیر آموزشگاه', ''), 'MANAGER');
  assert.equal(mapHrmPositionToCode('معاون فنی', ''), 'DEPUTY_TECHNICAL');
  assert.equal(mapHrmPositionToCode('معاون آموزشی', ''), 'DEPUTY_EDUCATIONAL');
  assert.equal(mapHrmPositionToCode('معاون اجرایی', ''), 'DEPUTY_EXECUTIVE');
});

test('mapHrmPositionToCode — head and janitor', () => {
  assert.equal(mapHrmPositionToCode('سرپرست بخش', ''), 'DEPARTMENT_HEAD');
  assert.equal(mapHrmPositionToCode('خدمتگزار', ''), 'JANITOR');
});

test('resolveAdminPositionLabel — Persian HRM desc', () => {
  assert.equal(
    resolveAdminPositionLabel({ positionCode: 'MANAGER', hrmDesc: 'مدیر آموزشگاه' }),
    'مدیر آموزشگاه',
  );
  assert.equal(
    resolveAdminPositionLabel({ positionCode: 'MANAGER', hrmDesc: 'MANAGER', uproPosition: 'مدیر' }),
    'مشخص نشده',
  );
  assert.equal(labelForAdminPositionCode('DEPUTY_TECHNICAL'), 'معاون فنی');
});

test('isForbiddenAdminPosition — rejects educational titles', () => {
  assert.equal(isForbiddenAdminPosition('هنرآموز'), true);
  assert.equal(isForbiddenAdminPosition('استادکار'), true);
  assert.equal(isForbiddenAdminPosition('دبیر'), true);
  assert.equal(isForbiddenAdminPosition('دبیر رسمی'), true);
  assert.equal(isForbiddenAdminPosition('دبیردرس تربیت بدنی'), true);
  assert.equal(isForbiddenAdminPosition('معاون فنی'), false);
});

test('isEligibleAdminSignificationHours — standard and warehouse keeper', () => {
  assert.equal(isEligibleAdminSignificationHours('36', 'معاون فنی'), true);
  assert.equal(isEligibleAdminSignificationHours('40', 'مدیر'), true);
  assert.equal(isEligibleAdminSignificationHours('44', 'عامل اداری'), true);
  assert.equal(isEligibleAdminSignificationHours('24', 'مدیر'), false);
  assert.equal(isEligibleAdminSignificationHours('18', 'معاون آموزشی'), false);
  assert.equal(isEligibleAdminSignificationHours('24', 'انباردار'), true);
  assert.equal(isEligibleAdminSignificationHours('30', 'انباردار آموزشگاه'), true);
  assert.equal(isEligibleAdminSignificationHours('45', 'انباردار'), false);
});

test('isAdministrativeStaffAssignmentEligible — full gate', () => {
  const base = {
    isAdministrative: true,
    hrmOrgPositionDesc: 'معاون آموزشی',
    hrmSignificationHours: '40',
    employeeId: '12345',
    nationalId: '0012345678',
    source: 'hrm_eblagh' as const,
  };
  assert.equal(isAdministrativeStaffAssignmentEligible(base), true);
  assert.equal(isAdministrativeStaffAssignmentEligible({ ...base, employeeId: '' }), false);
  assert.equal(isAdministrativeStaffAssignmentEligible({ ...base, hrmSignificationHours: '18' }), true);
  assert.equal(isAdministrativeStaffAssignmentEligible({ ...base, hrmSignificationHours: '' }), true);
  assert.equal(isAdministrativeStaffAssignmentEligible({ ...base, hrmOrgPositionDesc: 'هنرآموز' }), false);
  assert.equal(isAdministrativeStaffAssignmentEligible({ ...base, hrmOrgPositionDesc: 'دبیر' }), false);
  assert.equal(
    isAdministrativeStaffAssignmentEligible({ ...base, hrmOrgPositionDesc: 'دبیردرس تربیت بدنی' }),
    false,
  );
  assert.equal(
    isAdministrativeStaffAssignmentEligible({ ...base, source: 'upro_cadre' }),
    false,
  );
  assert.equal(
    isAdministrativeStaffAssignmentEligible({
      ...base,
      source: 'school_personnel_view',
      hrmOrgPositionDesc: 'معلم متوسطه دوم',
      employeeId: '10408936',
      nationalId: '0099900017',
    }),
    true,
  );
  assert.equal(
    isAdministrativeStaffAssignmentEligible({
      ...base,
      source: 'school_personnel_view',
      hrmOrgPositionDesc: 'هنرآموز',
    }),
    false,
  );
  assert.equal(
    isAdministrativeStaffAssignmentEligible({
      ...base,
      source: 'school_personnel_view',
      nationalId: '',
    }),
    false,
  );
});
