import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEndedManagerGrantMeta, buildManagerGrantMeta, readRosterHistory } from './managerGrantMeta.js';

const created = buildManagerGrantMeta({
  capturedAt: '2026-09-29T10:00:00.000Z',
  person: {
    randId: 'person-1',
    nationalId: '0012345678',
    firstName: 'رضا',
    lastName: 'نیکوفر',
    fatherName: '',
    displayName: 'رضا نیکوفر',
    birthDate: '',
  },
  host: {
    schoolOrgPath: 'IR2O2O8OhO3w',
    schoolName: 'شهیدباهنر1',
    regionPath: 'IR2O2O8Oh',
    regionName: 'منطقه ۲',
    provincePath: 'IR2O2O8',
    provinceName: 'تهران',
    organRandId: 'org-1',
    localId: '12502310',
    annexKind: 'independent',
    cadreOrgPath: 'IR2O2O8OhO3w',
    mainUnitCode: '12502310',
  },
  actor: {
    userId: 'manager-1',
    activeRole: 'school-manager@IR2O2O8OhO3w',
    branch: 'apps.internship.roles.school-manager',
    orgPath: 'IR2O2O8OhO3w',
  },
  choice: {
    cadreKind: 'educational',
    educationalRole: 'supervisor',
    positionCode: 'ART_TEACHER',
    positionLabel: 'هنرآموز',
    academicYear: '1404',
  },
  policy: { enabled: true, allowEducational: true, allowAdministrative: true },
  eligibility: {
    inBaseEntity: true,
    inHrm: true,
    onHostHrmCadre: false,
    onHostRoster: false,
    onHostUproCadre: false,
    guestMembershipActive: false,
    grantAlreadyActive: false,
    classifiedAsArtTeacherElsewhere: false,
    busy: false,
    busyReasons: [],
  },
  hrm: {
    lookedUp: true,
    academicYearScope: '1404',
    appointmentCount: 1,
    truncated: false,
    appointments: [],
    classifiableKinds: ['educational'],
    emptyReason: '',
  },
  upro: {
    onEducationalCadre: false,
    onAdministrativeCadre: false,
    internshipRoleBranches: [],
    noteFa: '',
  },
  occupancy: {
    activeClassSlotCount: 0,
    activeAdminHours: 0,
    activeGuestHostPath: '',
    activeGrantId: '',
  },
  trace: {
    requestId: 'req-1',
    httpMethod: 'POST',
    httpPath: '/api/v1/internship/manager-grants/assign',
  },
});

test('manual roster meta keeps who, where, and the action for later reports', () => {
  const history = readRosterHistory(created);
  assert.equal(created.schemaVersion, 4);
  assert.equal(history.length, 1);
  assert.equal(history[0]?.action, 'created');
  assert.equal(history[0]?.actor.userId, 'manager-1');
  assert.equal(history[0]?.place.schoolOrgPath, 'IR2O2O8OhO3w');
  assert.equal(history[0]?.subject.positionLabel, 'هنرآموز');
  assert.equal(history[0]?.list.visibleAfterAction, true);
  assert.equal(history[0]?.request.requestId, 'req-1');
  const reporting = created.reporting as { removal: { removedAt: null; preservesMembershipRow: boolean } };
  assert.equal(reporting.removal.removedAt, null);
  assert.equal(reporting.removal.preservesMembershipRow, true);
});

test('ending or rejecting removal appends history and does not drop the create record', () => {
  const ended = buildEndedManagerGrantMeta(created, {
    endedAt: '2026-09-29T12:00:00.000Z',
    endedByUserId: 'manager-2',
    activeClassSlotCount: 0,
    activeAdminHours: 0,
    outcome: 'ended',
    actorActiveRole: 'school-manager',
    actorBranch: 'apps.internship.roles.school-manager',
    actorOrgPath: 'IR2O2O8OhO3w',
    requestId: 'req-2',
    httpMethod: 'POST',
    httpPath: '/api/v1/internship/manager-grants/end',
  });
  const history = readRosterHistory(ended);
  assert.equal(history.length, 2);
  assert.equal(history[0]?.action, 'created');
  assert.equal(history[1]?.action, 'ended');
  assert.equal(history[1]?.actor.userId, 'manager-2');
  assert.equal(history[1]?.list.visibleAfterAction, false);
  assert.equal(history[1]?.nextStatus, 'ended');
  const reporting = ended.reporting as { removal: { removedAt: string; removedByUserId: string } };
  assert.equal(reporting.removal.removedAt, '2026-09-29T12:00:00.000Z');
  assert.equal(reporting.removal.removedByUserId, 'manager-2');

  const blocked = buildEndedManagerGrantMeta(created, {
    endedAt: '2026-09-29T13:00:00.000Z',
    endedByUserId: 'manager-2',
    activeClassSlotCount: 1,
    activeAdminHours: 0,
    outcome: 'end_rejected',
  });
  const blockedHistory = readRosterHistory(blocked);
  assert.equal(blockedHistory.length, 2);
  assert.equal(blockedHistory[1]?.action, 'end_rejected');
  assert.equal(blockedHistory[1]?.nextStatus, 'active');
  assert.equal(blockedHistory[1]?.list.visibleAfterAction, true);
});

test('older audit log still becomes history when the history field is missing', () => {
  const history = readRosterHistory({
    auditLog: [{ at: '2026-09-01T00:00:00.000Z', action: 'created', byUserId: 'm1', textFa: 'اضافه شد' }],
    person: { randId: 'p1', nationalId: '001', displayName: 'علی' },
    host: { schoolOrgPath: 'IR2O2O8OhO3w', schoolName: 'باهنر' },
    choice: { cadreKind: 'administrative', positionCode: 'STAFF', positionLabel: 'عامل اداری', academicYear: '1404' },
  });
  assert.equal(history.length, 1);
  assert.equal(history[0]?.actor.userId, 'm1');
  assert.equal(history[0]?.list.surface, 'administrative');
});
