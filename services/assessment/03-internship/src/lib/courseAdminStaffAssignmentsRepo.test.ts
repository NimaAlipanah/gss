import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION,
  normalizeAllocatedHours,
  toApprovedAdminHourExportItem,
} from './courseAdminStaffAssignmentsRepo.js';

test('normalizeAllocatedHours — حداکثر ۲ رقم اعشار', () => {
  assert.equal(normalizeAllocatedHours(12.345), 12.35);
  assert.equal(normalizeAllocatedHours('18.999'), 19);
  assert.equal(normalizeAllocatedHours(0.1 + 0.2), 0.3);
  assert.equal(normalizeAllocatedHours('bad'), 0);
});

test('خروجی ساعت تأییدشده — پرونده قفل + خط فعال بدون JSON اسنپ‌شات', () => {
  const item = toApprovedAdminHourExportItem({
    profile_id: 'prof-1',
    course_permission_id: '__school_admin_staff__:1404-1405',
    school_org_path: '/1/2/3/',
    academic_year: '1404-1405',
    workflow_status: 'region_approved',
    region_decided_at: new Date('2026-07-01T10:00:00.000Z'),
    personnel_id: 'person-rand-1',
    personnel_position: 'ADMINISTRATIVE',
    employee_id: '26249548',
    allocated_hours: '12.5',
  });

  assert.deepEqual(item, {
    schemaVersion: APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION,
    profileId: 'prof-1',
    coursePermissionId: '__school_admin_staff__:1404-1405',
    schoolOrgPath: '/1/2/3/',
    academicYear: '1404-1405',
    personnelId: 'person-rand-1',
    personnelPosition: 'ADMINISTRATIVE',
    employeeId: '26249548',
    allocatedHours: 12.5,
    approvedAt: '2026-07-01T10:00:00.000Z',
    workflowStatus: 'region_approved',
    hasHrmEblagh: true,
    personnelSource: 'hrm_eblagh',
  });
});

test('خروجی ساعت تأییدشده — alias قفل HRM پذیرفته می‌شود', () => {
  assert.equal(
    toApprovedAdminHourExportItem({
      profile_id: 'p',
      course_permission_id: 'c',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'submitted_to_hrm',
      region_decided_at: null,
      personnel_id: 'x',
      personnel_position: '',
      allocated_hours: 4,
    })?.workflowStatus,
    'submitted_to_hrm',
  );

  assert.equal(
    toApprovedAdminHourExportItem({
      profile_id: 'p',
      course_permission_id: 'c',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'hrm_approved_locked',
      region_decided_at: '2026-01-01T00:00:00.000Z',
      personnel_id: 'x',
      personnel_position: 'عامل اداری',
      allocated_hours: 8,
    })?.approvedAt,
    '2026-01-01T00:00:00.000Z',
  );
});

test('خروجی ساعت تأییدشده — وضعیت غیرقفل و ساعت نامعتبر رد می‌شود', () => {
  assert.equal(
    toApprovedAdminHourExportItem({
      profile_id: 'p',
      course_permission_id: 'c',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'submitted_to_region',
      region_decided_at: null,
      personnel_id: 'x',
      personnel_position: 'ADMINISTRATIVE',
      allocated_hours: 10,
    }),
    null,
  );

  assert.equal(
    toApprovedAdminHourExportItem({
      profile_id: 'p',
      course_permission_id: 'c',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'region_approved',
      region_decided_at: null,
      personnel_id: 'x',
      personnel_position: 'ADMINISTRATIVE',
      allocated_hours: 0,
    }),
    null,
  );
});
