import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classStaffHrmSnapshotFromRoster,
  hrmIdentityFromMembershipMeta,
  resolveClassStaffPersonnelSource,
  resolveStaffOriginKind,
} from './classStaffOriginKind.js';

test('resolveStaffOriginKind — مهمان و دستی بر نوع مدرسه اولویت دارند', () => {
  assert.equal(
    resolveStaffOriginKind({
      isGuest: true,
      isManual: true,
      schoolOwnership: 'government',
      hasHrmEblagh: true,
      personnelSource: 'hrm_eblagh',
    }),
    'guest_teacher',
  );
  assert.equal(
    resolveStaffOriginKind({
      isManual: true,
      schoolOwnership: 'government',
      hasHrmEblagh: true,
      personnelSource: 'hrm_eblagh',
    }),
    'manual_roster',
  );
});

test('resolveStaffOriginKind — دولتی و غیردولتی با/بدون ابلاغ', () => {
  assert.equal(
    resolveStaffOriginKind({
      schoolOwnership: 'government',
      hasHrmEblagh: true,
      personnelSource: 'hrm_eblagh',
    }),
    'government_hrm',
  );
  assert.equal(
    resolveStaffOriginKind({
      schoolOwnership: 'non_government',
      hasHrmEblagh: true,
      personnelSource: 'hrm_eblagh',
    }),
    'nongov_hrm',
  );
  assert.equal(
    resolveStaffOriginKind({
      schoolOwnership: 'non_government',
      hasHrmEblagh: false,
      personnelSource: 'school_personnel_view',
    }),
    'nongov_view',
  );
  assert.equal(
    resolveStaffOriginKind({
      schoolOwnership: 'government',
      hasHrmEblagh: false,
      personnelSource: '',
    }),
    '',
  );
});

test('منبع پرسنل بدون شکستن نمایش‌نام', () => {
  assert.equal(
    resolveClassStaffPersonnelSource({ isGuest: true, source: '' }),
    'hrm_eblagh',
  );
  assert.equal(
    resolveClassStaffPersonnelSource({ source: 'school_personnel_view' }),
    'school_personnel_view',
  );
});

test('classStaffHrmSnapshotFromRoster — مهمان حتی در مدرسه دولتی مهمان می‌ماند', () => {
  const snap = classStaffHrmSnapshotFromRoster(
    {
      name: 'زهرا محمدی',
      firstName: 'زهرا',
      lastName: 'محمدی',
      employeeId: '74560679',
      orgPositionCode: 'P1',
      guestFlag: true,
      hasHrmEblagh: true,
      source: 'hrm_eblagh',
    },
    { guestFlag: true, schoolOwnership: 'government' },
  );
  assert.equal(snap.staffOriginKind, 'guest_teacher');
  assert.equal(snap.employeeId, '74560679');
  assert.equal(snap.firstName, 'زهرا');
  assert.equal(snap.lastName, 'محمدی');
  assert.equal(snap.hasHrmEblagh, true);
});

test('classStaffHrmSnapshotFromRoster — نام چندبخشی را از نمایش‌نام حدس نمی‌زند', () => {
  const snap = classStaffHrmSnapshotFromRoster(
    { name: 'محمد امین کریمی', employeeId: '1', source: 'hrm_eblagh', hasHrmEblagh: true },
    { guestFlag: false, schoolOwnership: 'government' },
  );
  assert.equal(snap.firstName, '');
  assert.equal(snap.lastName, '');
  const fromHrm = classStaffHrmSnapshotFromRoster(
    {
      name: 'محمد امین کریمی',
      firstName: 'محمد امین',
      lastName: 'کریمی',
      source: 'hrm_eblagh',
      hasHrmEblagh: true,
    },
    { guestFlag: false, schoolOwnership: 'government' },
  );
  assert.equal(fromHrm.firstName, 'محمد امین');
  assert.equal(fromHrm.lastName, 'کریمی');
});

test('classStaffHrmSnapshotFromRoster — افزودن دستی', () => {
  const snap = classStaffHrmSnapshotFromRoster(
    {
      name: 'حسن کاظمی',
      managerGrantActive: true,
      hrmBacked: true,
      employeeId: '111',
    },
    { guestFlag: false, schoolOwnership: 'government' },
  );
  assert.equal(snap.staffOriginKind, 'manual_roster');
  assert.equal(snap.personnelSource, 'hrm_eblagh');
});

test('classStaffHrmSnapshotFromRoster — غیردولتی بدون ابلاغ', () => {
  const snap = classStaffHrmSnapshotFromRoster(
    {
      name: 'مریم',
      source: 'school_personnel_view',
      hasHrmEblagh: false,
      hrmBacked: false,
      employeeId: 'view-1',
    },
    { guestFlag: false, schoolOwnership: 'non_government' },
  );
  assert.equal(snap.staffOriginKind, 'nongov_view');
  assert.equal(snap.hasHrmEblagh, false);
  assert.equal(snap.personnelSource, 'school_personnel_view');
});

test('hrmIdentityFromMembershipMeta — مهمان و اعطای مدیر', () => {
  const guest = hrmIdentityFromMembershipMeta({
    displayName: 'زهرا محمدی',
    hrm: { employeeId: '74560679', orgPositionCode: 'P1', firstName: 'زهرا', lastName: 'محمدی' },
  });
  assert.equal(guest.employeeId, '74560679');
  assert.equal(guest.orgPositionCode, 'P1');
  assert.equal(guest.firstName, 'زهرا');

  const grant = hrmIdentityFromMembershipMeta({
    person: { firstName: 'حسن', lastName: 'کاظمی', displayName: 'حسن کاظمی' },
    hrm: { appointments: [{ employeeId: '111', orgPositionCode: 'X' }] },
  });
  assert.equal(grant.employeeId, '111');
  assert.equal(grant.firstName, 'حسن');
  assert.equal(grant.lastName, 'کاظمی');

  const displayOnly = hrmIdentityFromMembershipMeta({
    displayName: 'امیر حسین نوری',
  });
  assert.equal(displayOnly.firstName, '');
  assert.equal(displayOnly.lastName, '');
});
