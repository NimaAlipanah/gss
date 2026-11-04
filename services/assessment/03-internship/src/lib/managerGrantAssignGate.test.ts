import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifiableHrmCadreKinds,
  evaluateManagerGrantChoice,
  evaluateManagerGrantEligibility,
  evaluateManagerGrantRemoval,
  buildManagerGrantRemovalImpact,
  listManagerGrantPositions,
  managerGrantPositionLabel,
  resolveManualAddCadreKinds,
} from './managerGrantAssignGate.js';
import { buildEndedManagerGrantMeta, buildManagerGrantMeta } from './managerGrantMeta.js';
import {
  MANAGER_GRANT_ACK_TEXT_FA,
  MANAGER_GRANT_WARNING_VERSION,
  managerGrantAcceptanceStatementFa,
} from './managerGrantCopy.js';
import {
  DEFAULT_MANAGER_CADRE_GRANT,
  isManagerCadreGrantOpen,
  normalizeManagerCadreGrantParams,
} from './internshipRuntimePolicies.js';

const openGate = {
  nationalId: '0099900041',
  personId: 'person-1',
  hostSchoolOrgPath: 'IR2O2O8OhO3w',
  inHrm: true,
  alreadyOnHostCadre: false,
  activeGuest: false,
  alreadyGrantedOnHost: false,
  activeClassSlots: 0,
};

test('manual add allows an HRM person who is missing from this school roster', () => {
  assert.equal(evaluateManagerGrantEligibility(openGate).ok, true);
});

test('manual add blocks anyone who is not in HRM, even if they are idle', () => {
  const missing = evaluateManagerGrantEligibility({ ...openGate, inHrm: false });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'not_in_hrm');
});

test('manual add blocks identity and roster problems before occupancy', () => {
  const nationalId = evaluateManagerGrantEligibility({ ...openGate, nationalId: '123' });
  assert.equal(nationalId.ok, false);
  if (!nationalId.ok) assert.equal(nationalId.reason, 'invalid_national_id');

  const person = evaluateManagerGrantEligibility({ ...openGate, personId: '' });
  assert.equal(person.ok, false);
  if (!person.ok) assert.equal(person.reason, 'person_not_found');

  const host = evaluateManagerGrantEligibility({ ...openGate, hostSchoolOrgPath: '' });
  assert.equal(host.ok, false);
  if (!host.ok) assert.equal(host.reason, 'host_path_required');

  const cadre = evaluateManagerGrantEligibility({ ...openGate, alreadyOnHostCadre: true });
  assert.equal(cadre.ok, false);
  if (!cadre.ok) assert.equal(cadre.reason, 'already_on_host_cadre');
});

test('manual add blocks guest membership and a class; hours elsewhere or a grant at another school do not', () => {
  const guest = evaluateManagerGrantEligibility({ ...openGate, activeGuest: true });
  assert.equal(guest.ok, false);
  if (!guest.ok) assert.equal(guest.reason, 'active_guest');

  const grantedHere = evaluateManagerGrantEligibility({ ...openGate, alreadyGrantedOnHost: true });
  assert.equal(grantedHere.ok, false);
  if (!grantedHere.ok) assert.equal(grantedHere.reason, 'already_granted');

  const klass = evaluateManagerGrantEligibility({ ...openGate, activeClassSlots: 1 });
  assert.equal(klass.ok, false);
  if (!klass.ok) assert.equal(klass.reason, 'active_class_slot');

  const hoursElsewhere = evaluateManagerGrantEligibility(openGate);
  assert.equal(hoursElsewhere.ok, true);
});

test('manual add choice requires acceptance and a post that matches the chosen kind', () => {
  const forgedAck = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: 'ART_TEACHER',
    responsibilityAcknowledged: 'true',
  });
  assert.equal(forgedAck.ok, false);
  if (!forgedAck.ok) assert.equal(forgedAck.reason, 'acknowledgment_required');

  const noPost = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: '',
    responsibilityAcknowledged: true,
  });
  assert.equal(noPost.ok, false);
  if (!noPost.ok) assert.equal(noPost.reason, 'position_required');

  const forgedKind = evaluateManagerGrantChoice({
    cadreKind: 'principal',
    positionCode: 'ART_TEACHER',
    responsibilityAcknowledged: true,
  });
  assert.equal(forgedKind.ok, false);
  if (!forgedKind.ok) assert.equal(forgedKind.reason, 'invalid_cadre_kind');

  const mismatch = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: 'JANITOR',
    responsibilityAcknowledged: true,
  });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, 'position_kind_mismatch');

  const principal = evaluateManagerGrantChoice({
    cadreKind: 'administrative',
    positionCode: 'MANAGER',
    responsibilityAcknowledged: true,
  });
  assert.equal(principal.ok, false);
  if (!principal.ok) assert.equal(principal.reason, 'position_required');
  assert.equal(listManagerGrantPositions(['administrative']).some((item) => item.code === 'MANAGER'), false);

  const artTeacher = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: 'art_teacher',
    responsibilityAcknowledged: true,
  });
  assert.equal(artTeacher.ok, true);
  if (artTeacher.ok) {
    assert.equal(artTeacher.educationalRole, 'supervisor');
    assert.equal(artTeacher.positionCode, 'ART_TEACHER');
    assert.equal(artTeacher.positionLabel, 'هنرآموز');
  }

  const workshop = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: 'MASTER_CRAFTSMAN',
    responsibilityAcknowledged: true,
  });
  assert.equal(workshop.ok, true);
  if (workshop.ok) {
    assert.equal(workshop.educationalRole, 'workshop_expert');
    assert.equal(workshop.positionLabel, 'استادکار');
  }

  const janitor = evaluateManagerGrantChoice({
    cadreKind: 'administrative',
    positionCode: 'JANITOR',
    responsibilityAcknowledged: true,
  });
  assert.equal(janitor.ok, true);
  if (janitor.ok) {
    assert.equal(janitor.educationalRole, null);
    assert.equal(janitor.positionCode, 'JANITOR');
    assert.equal(janitor.positionLabel, 'خدمتگزار');
  }

  const retired = evaluateManagerGrantChoice({
    cadreKind: 'administrative',
    positionCode: 'DEPUTY',
    responsibilityAcknowledged: true,
  });
  assert.equal(retired.ok, false);
  if (!retired.ok) assert.equal(retired.reason, 'position_required');

  const vocationalManager = evaluateManagerGrantChoice({
    cadreKind: 'administrative',
    positionCode: 'manager_technical_school',
    responsibilityAcknowledged: true,
  });
  assert.equal(vocationalManager.ok, true);
  if (vocationalManager.ok) {
    assert.equal(vocationalManager.positionCode, 'MANAGER_TECHNICAL_SCHOOL');
    assert.equal(vocationalManager.positionLabel, 'مدیر هنرستان فنی');
  }

  const managerAsEducational = evaluateManagerGrantChoice({
    cadreKind: 'educational',
    positionCode: 'MANAGER_TECHNICAL_SCHOOL',
    responsibilityAcknowledged: true,
  });
  assert.equal(managerAsEducational.ok, false);
  if (!managerAsEducational.ok) assert.equal(managerAsEducational.reason, 'position_kind_mismatch');
});

test('manual add administrative posts are exactly the HRM signification titles', () => {
  assert.deepEqual(
    listManagerGrantPositions(['administrative']).map((item) => item.labelFa),
    [
      'انباردار بخش هنرستان',
      'خدمتگزار',
      'سرایداروخدمتگزار',
      'سرپرست بخش',
      'مدیر پایگاه سوادآموزی',
      'مدیر مدرسه استثنائی',
      'مدیر هنرستان فنی',
      'مدیر هنرستان کارودانش',
      'مشاور',
      'معاون آموزشی مدرسه',
      'معاون آموزشی و پژوهشی',
      'معاون اجرایی مدارس',
      'معاون امورعمومی مدارس',
      'معاون پرورشی و تربیت بدنی مدرسه',
      'معاون فنی و مهارتی',
    ],
  );
  const codes = listManagerGrantPositions(['administrative', 'educational']).map((item) => item.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(managerGrantPositionLabel('counselor'), 'مشاور');
  assert.equal(managerGrantPositionLabel('DEPUTY'), null);
});

test('manual add lets the manager choose either open kind; HRM text is only recorded', () => {
  assert.deepEqual(
    resolveManualAddCadreKinds({ allowEducational: true, allowAdministrative: true }),
    ['educational', 'administrative'],
  );
  assert.deepEqual(
    resolveManualAddCadreKinds({ allowEducational: true, allowAdministrative: false }),
    ['educational'],
  );
  assert.deepEqual(classifiableHrmCadreKinds(['administrative', 'none']), ['administrative']);
});

test('manual add meta keeps the HRM snapshot and the hour-cap trail', () => {
  const meta = buildManagerGrantMeta({
    capturedAt: '2026-09-29T08:00:00.000Z',
    person: {
      randId: 'person-1',
      nationalId: '0099900041',
      firstName: 'علی',
      lastName: 'رضایی',
      fatherName: 'حسین',
      displayName: 'علی رضایی',
      birthDate: '',
    },
    host: {
      schoolOrgPath: 'IR2O2O8OhO3w',
      schoolName: 'هنرستان نمونه',
      regionPath: 'IR2O2O8Oh',
      regionName: 'منطقه',
      provincePath: 'IR2O2O8',
      provinceName: 'تهران',
      organRandId: 'org-1',
      localId: '123',
      annexKind: 'independent',
      cadreOrgPath: 'IR2O2O8OhO3w',
      mainUnitCode: '123',
    },
    actor: {
      userId: 'manager-1',
      activeRole: 'apps.internship.roles.school-manager@IR2O2O8OhO3w',
      branch: 'apps.internship.roles.school-manager',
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
      classifiedAsArtTeacherElsewhere: true,
      busy: false,
      busyReasons: [],
    },
    hrm: {
      lookedUp: true,
      academicYearScope: '1404',
      appointmentCount: 1,
      truncated: false,
      appointments: [
        {
          employeeId: '9988',
          orgPositionDesc: 'هنرآموز',
          orgPositionCode: '1',
          orPath: '',
          orMainPath: '',
          orgUnitCode: '',
          significationHours: '24',
          isMainOrgUnit: true,
          isAttachment: false,
          classification: 'educational',
          schoolOrgPath: '',
        },
      ],
      classifiableKinds: ['educational'],
      emptyReason: '',
    },
    upro: {
      onEducationalCadre: false,
      onAdministrativeCadre: false,
      internshipRoleBranches: [],
      noteFa: 'در خروجی کادر همین هنرستان دیده نشد.',
    },
    occupancy: {
      activeClassSlotCount: 0,
      activeAdminHours: 0,
      activeGuestHostPath: '',
      activeGrantId: '',
    },
  });

  assert.equal(meta.schemaVersion, 4);
  assert.equal(meta.purpose, 'manual_roster_visibility');
  const consequences = meta.consequences as {
    wageRegistered: boolean;
    wageRegisteredByThisAction: boolean;
    hrmBacked: boolean;
    payrollSource: string;
    iamRoleCreated: boolean;
    hourCapEnforcedOnAssignment: boolean;
  };
  assert.equal(consequences.hrmBacked, true);
  assert.equal(consequences.wageRegisteredByThisAction, false);
  assert.equal(consequences.payrollSource, 'existing_hrm_appointment');
  assert.equal(consequences.iamRoleCreated, false);
  assert.equal(consequences.hourCapEnforcedOnAssignment, true);
  const ack = meta.acknowledgment as {
    textVersion: string;
    textFa: string;
    confirmed: boolean;
    consequencesAccepted: boolean;
    acceptanceStatementFa: string;
    acceptedPositionCode: string;
  };
  assert.equal(ack.confirmed, true);
  assert.equal(ack.consequencesAccepted, true);
  assert.equal(ack.textVersion, MANAGER_GRANT_WARNING_VERSION);
  assert.equal(ack.textFa, MANAGER_GRANT_ACK_TEXT_FA);
  assert.equal(ack.acceptanceStatementFa, managerGrantAcceptanceStatementFa('هنرآموز'));
  assert.equal(ack.acceptedPositionCode, 'ART_TEACHER');
  const hrm = meta.hrm as { appointmentCount: number; appointments: Array<{ employeeId: string; schoolOrgPath: string }> };
  assert.equal(hrm.appointmentCount, 1);
  assert.equal(hrm.appointments[0]?.employeeId, '9988');
  assert.equal(hrm.appointments[0]?.schoolOrgPath, '');
  const hourLimit = meta.hourLimit as { enforcedOnLaterAssignment: boolean; activeAdminHours: number };
  assert.equal(hourLimit.enforcedOnLaterAssignment, true);
  assert.equal(hourLimit.activeAdminHours, 0);
  const actor = meta.actor as { userId: string };
  assert.equal(actor.userId, 'manager-1');
  const audit = meta.auditLog as Array<{ action: string; byUserId: string; positionCode: string }>;
  assert.equal(audit.length, 1);
  assert.equal(audit[0]?.action, 'created');
  assert.equal(audit[0]?.byUserId, 'manager-1');
  assert.equal(audit[0]?.positionCode, 'ART_TEACHER');
});

test('manual add removal keeps history and blocks a person who has a class or hours', () => {
  const free = evaluateManagerGrantRemoval({ activeClassSlots: 0, activeAdminHours: 0 });
  assert.equal(free.ok, true);

  const klass = evaluateManagerGrantRemoval({ activeClassSlots: 1, activeAdminHours: 0 });
  assert.equal(klass.ok, false);
  if (!klass.ok) assert.equal(klass.reason, 'active_class_slot');

  const hours = evaluateManagerGrantRemoval({ activeClassSlots: 0, activeAdminHours: 4 });
  assert.equal(hours.ok, false);
  if (!hours.ok) assert.equal(hours.reason, 'hours_need_edit');

  const pending = evaluateManagerGrantRemoval({
    activeClassSlots: 0,
    activeAdminHours: 4,
    hourWorkflowStatus: 'submitted_to_region',
    regionDecision: null,
  });
  assert.equal(pending.ok, false);
  if (!pending.ok) assert.equal(pending.reason, 'hours_pending_or_approved');

  const approved = evaluateManagerGrantRemoval({
    activeClassSlots: 0,
    activeAdminHours: 2,
    hourWorkflowStatus: 'region_approved',
  });
  assert.equal(approved.ok, false);
  if (!approved.ok) assert.equal(approved.reason, 'hours_pending_or_approved');

  const impactHours = buildManagerGrantRemovalImpact({
    classNames: [],
    hours: 4,
    hourWorkflowStatus: 'admin_draft',
  });
  assert.equal(impactHours.canRemove, false);
  assert.equal(impactHours.nextRoute, 'admin-staff-assignment');
  assert.match(impactHours.logsKeptFa, /پاک نمی‌شود/);

  const impactClass = buildManagerGrantRemovalImpact({ classNames: ['کلاس ب'], hours: 0 });
  assert.equal(impactClass.nextRoute, 'class-classification');
});

test('ending a manual add keeps the original snapshot and appends an audit row', () => {
  const ended = buildEndedManagerGrantMeta(
    {
      schemaVersion: 2,
      person: { nationalId: '0099900041' },
      acknowledgment: { confirmed: true },
      auditLog: [{ action: 'created' }],
    },
    {
      endedAt: '2026-09-29T09:00:00.000Z',
      endedByUserId: 'manager-1',
      activeClassSlotCount: 0,
      activeAdminHours: 0,
      outcome: 'ended',
    },
  );
  const person = ended.person as { nationalId: string };
  assert.equal(person.nationalId, '0099900041');
  const ack = ended.acknowledgment as { confirmed: boolean };
  assert.equal(ack.confirmed, true);
  const lifecycle = ended.lifecycle as { endReason: string; endedByUserId: string };
  assert.equal(lifecycle.endReason, 'manager_removed_from_roster');
  assert.equal(lifecycle.endedByUserId, 'manager-1');
  const audit = ended.auditLog as Array<{ action: string }>;
  assert.equal(audit.length, 2);
  assert.equal(audit[0]?.action, 'created');
  assert.equal(audit[1]?.action, 'ended');

  const rejected = buildEndedManagerGrantMeta(
    { schemaVersion: 2, person: { nationalId: '0099900041' } },
    {
      endedAt: '2026-09-29T09:05:00.000Z',
      endedByUserId: 'manager-1',
      activeClassSlotCount: 1,
      activeAdminHours: 0,
      outcome: 'end_rejected',
    },
  );
  assert.equal((rejected.person as { nationalId: string }).nationalId, '0099900041');
  assert.equal(rejected.lifecycle, undefined);
  const rejectedAudit = rejected.auditLog as Array<{ action: string; activeClassSlotCount: number }>;
  assert.equal(rejectedAudit[0]?.action, 'end_rejected');
  assert.equal(rejectedAudit[0]?.activeClassSlotCount, 1);
});

test('manual add stays closed until runtime settings enable a role', () => {
  const defaults = normalizeManagerCadreGrantParams({});
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.removalEnabled, false);
  assert.equal(normalizeManagerCadreGrantParams({ removalEnabled: true }).removalEnabled, true);
  assert.equal(isManagerCadreGrantOpen(defaults), false);
  assert.deepEqual(defaults, DEFAULT_MANAGER_CADRE_GRANT);

  const educationalOnly = normalizeManagerCadreGrantParams({
    enabled: true,
    allowEducational: true,
    allowAdministrative: false,
  });
  assert.equal(isManagerCadreGrantOpen(educationalOnly), true);
  assert.equal(educationalOnly.allowAdministrative, false);

  const neither = normalizeManagerCadreGrantParams({
    enabled: true,
    allowEducational: false,
    allowAdministrative: false,
  });
  assert.equal(isManagerCadreGrantOpen(neither), false);
});
