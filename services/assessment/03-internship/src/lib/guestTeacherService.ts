import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganByLocalId,
  fetchOrganNamesByPathsMap,
  fetchPersonByNationalCode,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { countActiveClassificationStaffSlots, listActiveClassificationClassNamesForPersonnel } from './classStaffAssignmentsRepo.js';
import { isClassificationStaffSlotTaken } from './classificationEligibilityRules.js';
import {
  evaluateGuestTeacherAssignGate,
  guestTeacherAssignBlockMessage,
  type GuestTeacherAssignBlockReason,
} from './guestTeacherAssignGate.js';
import {
  endGuestTeacherMembership,
  findActiveGuestTeacherMembership,
  findGuestTeacherMembershipById,
  findGuestTeacherMembershipByIdForUpdate,
  insertGuestTeacherMembership,
  listActiveGuestTeachersForHost,
  withGuestTeacherTransaction,
  type GuestTeacherEducationalRole,
  type GuestTeacherMembershipRow,
} from './guestTeacherMembershipsRepo.js';
import {
  buildGuestTeacherRemovalImpact,
  GUEST_TEACHER_CONSEQUENCES_ACK_REQUIRED_FA,
  type GuestTeacherRemovalImpact,
} from './guestTeacherRemovalImpact.js';
import {
  isGuestEndConsequencesAcknowledged,
  parseGuestMembershipId,
  sanitizeGuestEndReason,
  stripGuestClientBypassFields,
} from './guestStudentMembershipAccess.js';
import { GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA, loadGuestTeacherAddParams } from './guestTeacherPolicy.js';
import {
  buildHrRosterEventRequestContext,
  insertHrRosterEvent,
  recordHrRosterEventBestEffort,
  type HrRosterEventInput,
} from './hrRosterEventsRepo.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import { readOrganPathKey } from './schoolCadreAnnexResolve.js';
import { resolveSchoolLocalIdByPath } from './schoolLocalIdSnapshot.js';
import { classifySchoolCadreMember, listEducationalCadreAsRoster } from './schoolCadreRoster.js';
import { hrmIdentityFromMembershipMeta } from './classStaffOriginKind.js';
import { activeSchoolOrgPath, type LegacyRosterUser } from './schoolRoster.js';
import { normalizeNationalIdDigits } from './supervisorPersonnelInquiry.js';
import { resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type HrmAppointment = {
  prRandId?: string | null;
  nationalId?: string | null;
  employeeId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  orgPositionDesc?: string | null;
  orgPositionCode?: string | null;
  orPath?: string | null;
  orMainPath?: string | null;
  orgUnitCode?: string | null;
  isMainOrgUnit?: boolean;
  isAttachment?: boolean;
};

type ResolvedAppointment = {
  personnelId: string;
  displayName: string;
  nationalId: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  orgPositionCode: string;
  role: GuestTeacherEducationalRole;
  positionLabel: string;
  schoolOrgPath: string;
  originLocalId: string;
  prefer: boolean;
};

export type GuestTeacherInquiryDto = {
  id: string;
  name: string;
  nationalId: string;
  role: GuestTeacherEducationalRole;
  positionLabel: string;
  major: string;
  school: string;
  province: string;
  region: string;
  originSchoolOrgPath: string;
  slotFree: boolean;
  canAssign: boolean;
  blockReason: GuestTeacherAssignBlockReason | null;
  message: string;
};

export type GuestTeacherAssignResult =
  | { ok: true; membership: GuestTeacherMembershipRow; alreadyAssigned: boolean }
  | { ok: false; status: number; code: GuestTeacherAssignBlockReason | 'forbidden'; message: string };

function positionLabel(role: GuestTeacherEducationalRole): string {
  return role === 'workshop_expert' ? 'استادکار' : 'هنرآموز';
}

async function resolveOrganLabelBundle(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
): Promise<{ school: string; province: string; region: string }> {
  const path = normalizeOrgPath(schoolOrgPath);
  const provincePath = provincePathFromOrgPath(path) || '';
  const regionPath = regionPathFromOrgPath(path) || '';
  const names = await fetchOrganNamesByPathsMap(req, [path, regionPath, provincePath].filter(Boolean));
  return {
    school: str(names[path]),
    province: provincePath ? str(names[provincePath]) : '',
    region: regionPath ? str(names[regionPath]) : '',
  };
}

async function resolveAppointmentSchoolPath(
  req: AuthenticatedRequest,
  item: HrmAppointment,
): Promise<string> {
  const direct = normalizeOrgPath(item.orPath);
  if (isSchoolOrgPath(direct)) return direct;
  const main = normalizeOrgPath(item.orMainPath);
  if (isSchoolOrgPath(main)) return main;
  const localId = str(item.orgUnitCode);
  if (!localId) return '';
  const organ = await fetchOrganByLocalId(req, localId);
  const fromOrgan = normalizeOrgPath(readOrganPathKey(organ));
  return isSchoolOrgPath(fromOrgan) ? fromOrgan : '';
}

async function resolveEducationalAppointments(
  req: AuthenticatedRequest,
  nationalId: string,
  personIdHint: string,
  displayNameHint: string,
): Promise<
  | { ok: true; appointments: ResolvedAppointment[] }
  | { ok: false; status: number; code: GuestTeacherAssignBlockReason; message: string }
> {
  let items: HrmAppointment[] = [];
  try {
    const res = await getBaseEntityInternalClient().lookupHrmEblaghMoalemNemone({
      nationalId,
      includeMainSchool: false,
    });
    items = (res.items || []) as HrmAppointment[];
  } catch (err) {
    console.error('[guest-teacher] HRM lookup failed:', err);
    return {
      ok: false,
      status: 503,
      code: 'not_art_teacher',
      message: 'استعلام ابلاغ هنرآموز موقتاً در دسترس نیست.',
    };
  }

  const educational = items.filter((item) => {
    const classified = classifySchoolCadreMember({
      hrmDesc: str(item.orgPositionDesc),
      hrmCode: str(item.orgPositionCode),
      uproBranches: [],
    });
    return classified.isEducational && classified.educationalRole;
  });
  if (!educational.length) {
    return {
      ok: false,
      status: 400,
      code: 'not_art_teacher',
      message: guestTeacherAssignBlockMessage('not_art_teacher'),
    };
  }

  const appointments: ResolvedAppointment[] = [];
  for (const item of educational) {
    const classified = classifySchoolCadreMember({
      hrmDesc: str(item.orgPositionDesc),
      hrmCode: str(item.orgPositionCode),
      uproBranches: [],
    });
    const role = classified.educationalRole === 'workshop_expert' ? 'workshop_expert' : 'supervisor';
    const schoolOrgPath = await resolveAppointmentSchoolPath(req, item);
    const personnelId = str(item.prRandId) || personIdHint;
    const name = `${str(item.firstName)} ${str(item.lastName)}`.trim() || displayNameHint;
    if (!schoolOrgPath || !personnelId) continue;
    appointments.push({
      personnelId,
      displayName: name || personnelId,
      nationalId: str(item.nationalId) || nationalId,
      employeeId: str(item.employeeId),
      firstName: str(item.firstName),
      lastName: str(item.lastName),
      orgPositionCode: str(item.orgPositionCode),
      role,
      positionLabel: positionLabel(role),
      schoolOrgPath,
      originLocalId: str(item.orgUnitCode),
      prefer: Boolean(item.isMainOrgUnit) && !item.isAttachment,
    });
  }

  if (!appointments.length) {
    return {
      ok: false,
      status: 400,
      code: 'origin_school_unknown',
      message: guestTeacherAssignBlockMessage('origin_school_unknown'),
    };
  }
  return { ok: true, appointments };
}

function pickAppointment(appointments: ResolvedAppointment[], hostPath: string): ResolvedAppointment {
  const others = appointments.filter((row) => normalizeOrgPath(row.schoolOrgPath) !== hostPath);
  const pool = others.length ? others : appointments;
  return pool.find((row) => row.prefer) || pool[0]!;
}

async function buildGateContext(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<
  | {
      ok: true;
      nationalId: string;
      personId: string;
      displayName: string;
      role: GuestTeacherEducationalRole;
      positionLabel: string;
      originPath: string;
      originLabels: { school: string; province: string; region: string };
      originLocalId: string;
      hostPath: string;
      hostLabels: { school: string; province: string; region: string };
      hostLocalId: string;
      employeeId: string;
      firstName: string;
      lastName: string;
      orgPositionCode: string;
      slotFree: boolean;
      gate: ReturnType<typeof evaluateGuestTeacherAssignGate>;
    }
  | { ok: false; status: number; code: GuestTeacherAssignBlockReason; message: string }
> {
  const nationalId = normalizeNationalIdDigits(nationalIdInput);
  if (!/^\d{10}$/.test(nationalId)) {
    return {
      ok: false,
      status: 400,
      code: 'invalid_national_id',
      message: guestTeacherAssignBlockMessage('invalid_national_id'),
    };
  }

  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath) {
    return {
      ok: false,
      status: 400,
      code: 'host_path_required',
      message: guestTeacherAssignBlockMessage('host_path_required'),
    };
  }

  const person = await fetchPersonByNationalCode(req, nationalId);
  const personIdHint = str(person?.randId);
  const displayNameHint = str(person?.displayName);

  const resolved = await resolveEducationalAppointments(req, nationalId, personIdHint, displayNameHint);
  if (!resolved.ok) return resolved;

  const chosen = pickAppointment(resolved.appointments, hostPath);
  const personId = chosen.personnelId || personIdHint;
  if (!personId) {
    return {
      ok: false,
      status: 404,
      code: 'person_not_found',
      message: guestTeacherAssignBlockMessage('person_not_found'),
    };
  }

  const [activeGuest, slotCount, cadre, territoryPolicy, originLabels, hostLabels] = await Promise.all([
    findActiveGuestTeacherMembership(personId),
    countActiveClassificationStaffSlots(personId),
    listEducationalCadreAsRoster(req),
    loadGuestTeacherAddParams(),
    resolveOrganLabelBundle(req, chosen.schoolOrgPath),
    resolveOrganLabelBundle(req, hostPath),
  ]);

  const alreadyOnHostCadre = cadre.some((row) => str(row.id) === personId);
  const slotFree = !isClassificationStaffSlotTaken(slotCount);
  const gate = evaluateGuestTeacherAssignGate({
    nationalId,
    personId,
    originSchoolOrgPath: chosen.schoolOrgPath,
    hostSchoolOrgPath: hostPath,
    alreadyOnHostCadre,
    activeGuestHostPath: activeGuest ? activeGuest.host_school_org_path : null,
    hasActiveClass: !slotFree,
    territoryPolicy: {
      geographicScope: territoryPolicy.geographicScope,
      originExport: territoryPolicy.originExport,
      hostImport: territoryPolicy.hostImport,
    },
  });

  const originLocalId =
    str(chosen.originLocalId) || (await resolveSchoolLocalIdByPath(req, chosen.schoolOrgPath));
  const hostLocalId = await resolveSchoolLocalIdByPath(req, hostPath);
  return {
    ok: true,
    nationalId,
    personId,
    displayName: chosen.displayName || displayNameHint || personId,
    role: chosen.role,
    positionLabel: chosen.positionLabel,
    originPath: normalizeOrgPath(chosen.schoolOrgPath),
    originLabels,
    originLocalId,
    hostPath,
    hostLabels,
    hostLocalId,
    employeeId: chosen.employeeId,
    firstName: chosen.firstName,
    lastName: chosen.lastName,
    orgPositionCode: chosen.orgPositionCode,
    slotFree,
    gate,
  };
}

function eventSchoolFromSession(req: AuthenticatedRequest): HrRosterEventInput['school'] {
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  return {
    orgPath: hostPath,
    regionPath: regionPathFromOrgPath(hostPath) || '',
    provincePath: provincePathFromOrgPath(hostPath) || '',
  };
}

function eventSchoolFromContext(ctx: {
  hostPath: string;
  hostLabels: { school: string; province: string; region: string };
}): HrRosterEventInput['school'] {
  return {
    orgPath: ctx.hostPath,
    name: ctx.hostLabels.school,
    regionPath: regionPathFromOrgPath(ctx.hostPath) || '',
    regionName: ctx.hostLabels.region,
    provincePath: provincePathFromOrgPath(ctx.hostPath) || '',
    provinceName: ctx.hostLabels.province,
  };
}

function guestCreatedHistory(input: {
  capturedAt: string;
  actorUserId: string;
  actorActiveRole: string;
  actorBranch: string;
  actorOrgPath: string;
  requestId: string;
  httpMethod: string;
  httpPath: string;
  personId: string;
  nationalId: string;
  displayName: string;
  role: GuestTeacherEducationalRole;
  positionLabel: string;
  academicYear: string;
  hostPath: string;
  hostLabels: { school: string; province: string; region: string };
  originPath: string;
  originLabels: { school: string; province: string; region: string };
  slotFree: boolean;
}) {
  return {
    seq: 1,
    at: input.capturedAt,
    action: 'created',
    outcome: 'success',
    reasonCode: 'created',
    messageFa: 'هنرآموز مهمان با موفقیت به هنرستان میزبان اضافه شد.',
    previousStatus: 'none',
    nextStatus: 'active',
    actor: {
      userId: input.actorUserId,
      activeRole: input.actorActiveRole,
      branch: input.actorBranch,
      orgPath: input.actorOrgPath,
    },
    place: {
      schoolOrgPath: input.hostPath,
      schoolName: input.hostLabels.school,
      regionPath: regionPathFromOrgPath(input.hostPath) || '',
      regionName: input.hostLabels.region,
      provincePath: provincePathFromOrgPath(input.hostPath) || '',
      provinceName: input.hostLabels.province,
    },
    origin: {
      schoolOrgPath: input.originPath,
      schoolName: input.originLabels.school,
      provinceName: input.originLabels.province,
      regionName: input.originLabels.region,
    },
    subject: {
      personnelId: input.personId,
      nationalId: input.nationalId,
      displayName: input.displayName,
      cadreKind: 'educational',
      educationalRole: input.role,
      positionLabel: input.positionLabel,
      academicYear: input.academicYear,
    },
    occupancy: { slotFree: input.slotFree },
    request: {
      requestId: input.requestId,
      httpMethod: input.httpMethod,
      httpPath: input.httpPath,
    },
  };
}

export async function recordGuestTeacherPolicyClosed(
  req: AuthenticatedRequest,
  kind: 'inquiry' | 'assign',
  nationalId?: unknown,
): Promise<void> {
  await recordHrRosterEventBestEffort(buildHrRosterEventRequestContext(req), {
    domain: 'guest_teacher',
    eventType: kind === 'assign' ? 'guest_teacher.create_rejected' : 'guest_teacher.inquiry',
    outcome: 'rejected',
    reasonCode: 'policy_disabled',
    messageFa: GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA,
    subject: { nationalId: normalizeNationalIdDigits(nationalId) },
    school: eventSchoolFromSession(req),
    academicYear: resolveInternshipAcademicYearKey(),
    payload: { policyEnabled: false },
  });
}

export async function inquireGuestTeacherByNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<{ status: number; data?: GuestTeacherInquiryDto; message?: string }> {
  const eventCtx = buildHrRosterEventRequestContext(req);
  const ctx = await buildGateContext(req, nationalIdInput);
  if (!ctx.ok) {
    await recordHrRosterEventBestEffort(eventCtx, {
      domain: 'guest_teacher',
      eventType: 'guest_teacher.inquiry',
      outcome: 'rejected',
      reasonCode: ctx.code,
      messageFa: ctx.message,
      subject: { nationalId: normalizeNationalIdDigits(nationalIdInput) },
      school: eventSchoolFromSession(req),
      academicYear: resolveInternshipAcademicYearKey(),
    });
    return { status: ctx.status, message: ctx.message };
  }

  const data: GuestTeacherInquiryDto = {
    id: ctx.personId,
    name: ctx.displayName,
    nationalId: ctx.nationalId,
    role: ctx.role,
    positionLabel: ctx.positionLabel,
    major: '',
    school: ctx.originLabels.school || '—',
    province: ctx.originLabels.province || '—',
    region: ctx.originLabels.region || '—',
    originSchoolOrgPath: ctx.originPath,
    slotFree: ctx.slotFree,
    canAssign: ctx.gate.ok,
    blockReason: ctx.gate.ok ? null : ctx.gate.reason,
    message: ctx.gate.ok
      ? 'هنرآموز یافت شد؛ امکان افزودن به‌عنوان مهمان وجود دارد.'
      : ctx.gate.message,
  };
  await recordHrRosterEventBestEffort(eventCtx, {
    domain: 'guest_teacher',
    eventType: 'guest_teacher.inquiry',
    outcome: ctx.gate.ok ? 'info' : 'rejected',
    reasonCode: ctx.gate.ok ? 'eligible' : ctx.gate.reason,
    messageFa: data.message,
    subject: { personnelId: ctx.personId, nationalId: ctx.nationalId, displayName: ctx.displayName },
    position: { cadreKind: 'educational', label: ctx.positionLabel },
    school: eventSchoolFromContext(ctx),
    academicYear: resolveInternshipAcademicYearKey(),
    payload: {
      canAssign: ctx.gate.ok,
      slotFree: ctx.slotFree,
      originSchoolOrgPath: ctx.originPath,
      originSchoolName: ctx.originLabels.school,
    },
  });
  return { status: 200, data };
}

export async function assignGuestTeacherByNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<GuestTeacherAssignResult> {
  const eventCtx = buildHrRosterEventRequestContext(req);
  const academicYear = resolveInternshipAcademicYearKey();
  const ctx = await buildGateContext(req, nationalIdInput);
  if (!ctx.ok) {
    await recordHrRosterEventBestEffort(eventCtx, {
      domain: 'guest_teacher',
      eventType: 'guest_teacher.create_rejected',
      outcome: 'rejected',
      reasonCode: ctx.code,
      messageFa: ctx.message,
      subject: { nationalId: normalizeNationalIdDigits(nationalIdInput) },
      school: eventSchoolFromSession(req),
      academicYear,
    });
    return { ok: false, status: ctx.status, code: ctx.code, message: ctx.message };
  }

  if (!ctx.gate.ok) {
    if (ctx.gate.reason === 'already_guest_this_host') {
      const existing = await findActiveGuestTeacherMembership(ctx.personId);
      if (existing) return { ok: true, membership: existing, alreadyAssigned: true };
    }
    const status = ctx.gate.reason === 'already_guest_other_host' || ctx.gate.reason === 'has_active_class'
      ? 409
      : 400;
    await recordHrRosterEventBestEffort(eventCtx, {
      domain: 'guest_teacher',
      eventType: 'guest_teacher.create_rejected',
      outcome: 'rejected',
      reasonCode: ctx.gate.reason,
      messageFa: ctx.gate.message,
      subject: { personnelId: ctx.personId, nationalId: ctx.nationalId, displayName: ctx.displayName },
      position: { cadreKind: 'educational', label: ctx.positionLabel },
      school: eventSchoolFromContext(ctx),
      academicYear,
      payload: {
        slotFree: ctx.slotFree,
        originSchoolOrgPath: ctx.originPath,
        originSchoolName: ctx.originLabels.school,
      },
    });
    return { ok: false, status, code: ctx.gate.reason, message: ctx.gate.message };
  }

  const capturedAt = new Date().toISOString();
  const historyEntry = guestCreatedHistory({
    capturedAt,
    actorUserId: eventCtx.actorUserId,
    actorActiveRole: eventCtx.actorActiveRole,
    actorBranch: eventCtx.actorBranch,
    actorOrgPath: eventCtx.actorOrgPath,
    requestId: eventCtx.requestId,
    httpMethod: eventCtx.httpMethod,
    httpPath: eventCtx.httpPath,
    personId: ctx.personId,
    nationalId: ctx.nationalId,
    displayName: ctx.displayName,
    role: ctx.role,
    positionLabel: ctx.positionLabel,
    academicYear,
    hostPath: ctx.hostPath,
    hostLabels: ctx.hostLabels,
    originPath: ctx.originPath,
    originLabels: ctx.originLabels,
    slotFree: ctx.slotFree,
  });
  const meta = {
    schemaVersion: 1,
    purpose: 'guest_teacher_membership',
    capturedAt,
    displayName: ctx.displayName,
    positionLabel: ctx.positionLabel,
    educationalRole: ctx.role,
    hrm: {
      employeeId: ctx.employeeId,
      orgPositionCode: ctx.orgPositionCode,
      firstName: ctx.firstName,
      lastName: ctx.lastName,
      source: 'hrm_eblagh',
      hasHrmEblagh: true,
    },
    history: [historyEntry],
    reporting: {
      schema: 'internship.hr.roster.membership.v1',
      moduleKey: 'hr_management',
      domain: 'guest_teacher',
      listSurface: 'educational',
      academicYear,
      capturedAt,
      authority: {
        hostSchoolFrom: 'session',
        actorFrom: 'session',
        ignoredClientFields: ['status', 'hostSchoolOrgPath', 'assignedByUserId', 'history', 'meta'],
      },
      retention: {
        rowDeletedOnRemove: false,
        eventsAppendOnly: true,
        historyAppendOnly: true,
        eventsTable: 'internship.hr_roster_events',
      },
      origin: {
        schoolOrgPath: ctx.originPath,
        schoolName: ctx.originLabels.school,
        provinceName: ctx.originLabels.province,
        regionName: ctx.originLabels.region,
      },
      joinKeys: ['membership_id', 'subject_personnel_id', 'subject_national_id', 'request_id'],
    },
  };

  try {
    const membership = await withGuestTeacherTransaction(async (client) => {
      const row = await insertGuestTeacherMembership({
        personnelUserId: ctx.personId,
        nationalId: ctx.nationalId,
        educationalRole: ctx.role,
        originSchoolOrgPath: ctx.originPath,
        originSchoolName: ctx.originLabels.school,
        originProvinceName: ctx.originLabels.province,
        originRegionName: ctx.originLabels.region,
        hostSchoolOrgPath: ctx.hostPath,
        hostSchoolName: ctx.hostLabels.school,
        hostProvinceName: ctx.hostLabels.province,
        hostRegionName: ctx.hostLabels.region,
        originSchoolLocalId: ctx.originLocalId,
        hostSchoolLocalId: ctx.hostLocalId,
        assignedByUserId: str(req.user?.id),
        academicYear,
        meta,
      }, client);
      await insertHrRosterEvent(eventCtx, {
        domain: 'guest_teacher',
        eventType: 'guest_teacher.created',
        outcome: 'success',
        reasonCode: 'created',
        messageFa: 'هنرآموز مهمان با موفقیت به هنرستان میزبان اضافه شد.',
        subject: { personnelId: ctx.personId, nationalId: ctx.nationalId, displayName: ctx.displayName },
        position: { cadreKind: 'educational', label: ctx.positionLabel },
        school: eventSchoolFromContext(ctx),
        academicYear,
        membershipId: row.id,
        payload: {
          slotFree: ctx.slotFree,
          originSchoolOrgPath: ctx.originPath,
          originSchoolName: ctx.originLabels.school,
          originProvinceName: ctx.originLabels.province,
          originRegionName: ctx.originLabels.region,
          history: [historyEntry],
        },
      }, client);
      return row;
    });
    return { ok: true, membership, alreadyAssigned: false };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === '23505') {
      const existing = await findActiveGuestTeacherMembership(ctx.personId);
      if (existing && normalizeOrgPath(existing.host_school_org_path) === ctx.hostPath) {
        return { ok: true, membership: existing, alreadyAssigned: true };
      }
      await recordHrRosterEventBestEffort(eventCtx, {
        domain: 'guest_teacher',
        eventType: 'guest_teacher.create_rejected',
        outcome: 'rejected',
        reasonCode: 'already_guest_other_host',
        messageFa: guestTeacherAssignBlockMessage('already_guest_other_host'),
        subject: { personnelId: ctx.personId, nationalId: ctx.nationalId, displayName: ctx.displayName },
        school: eventSchoolFromContext(ctx),
        academicYear,
      });
      return {
        ok: false,
        status: 409,
        code: 'already_guest_other_host',
        message: guestTeacherAssignBlockMessage('already_guest_other_host'),
      };
    }
    console.error('[guest-teacher] insert failed:', err);
    return { ok: false, status: 500, code: 'forbidden', message: 'ثبت هنرآموز مهمان ناموفق بود.' };
  }
}

export async function listHostedGuestTeachersAsRoster(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath) return [];
  const rows = await listActiveGuestTeachersForHost(hostPath);
  return rows.map((row) => {
    const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
    const hrm = hrmIdentityFromMembershipMeta(meta);
    const role = row.educational_role;
    const name = str(meta.displayName) || row.personnel_user_id;
    return {
      id: row.personnel_user_id,
      personnelId: row.personnel_user_id,
      role,
      name,
      nationalId: row.national_id,
      natCode: row.national_id,
      school: row.origin_school_name,
      province: row.origin_province_name,
      region: row.origin_region_name,
      path: row.origin_school_org_path,
      guestFlag: true,
      internshipGuestActive: true,
      personnelPosition: role === 'workshop_expert' ? 'استادکار' : 'هنرآموز',
      sourceRole: role === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER',
      employeeId: hrm.employeeId,
      orgPositionCode: hrm.orgPositionCode,
      firstName: hrm.firstName,
      lastName: hrm.lastName,
      source: 'hrm_eblagh',
      hasHrmEblagh: true,
      hrmBacked: true,
      major: str(meta.major),
      majorGroup: str(meta.majorGroup),
      internshipGuestMembershipId: row.id,
      guestOriginSchool: row.origin_school_name,
      guestOriginProvince: row.origin_province_name,
      guestOriginRegion: row.origin_region_name,
      guestHostSchool: row.host_school_name,
      guestHostProvince: row.host_province_name,
      guestHostRegion: row.host_region_name,
      internshipHostSchool: row.host_school_name,
      internshipHostProvince: row.host_province_name,
      internshipHostRegion: row.host_region_name,
      internshipGuestOriginSchool: row.origin_school_name,
      internshipGuestOriginProvince: row.origin_province_name,
      internshipGuestOriginRegion: row.origin_region_name,
    };
  });
}

export type GuestTeacherDashboardDto = {
  active: boolean;
  internshipGuestActive: boolean;
  internshipHostSchool: string;
  internshipHostProvince: string;
  internshipHostRegion: string;
  internshipGuestOriginSchool: string;
  internshipGuestOriginProvince: string;
  internshipGuestOriginRegion: string;
  positionLabel: string;
};

/** وضعیت مهمان برای خودِ هنرآموز/استادکار واردشده — فقط عضویت خودش. */
export async function getMyGuestTeacherDashboard(
  req: AuthenticatedRequest,
): Promise<GuestTeacherDashboardDto> {
  const userId = str(req.user?.id);
  const empty: GuestTeacherDashboardDto = {
    active: false,
    internshipGuestActive: false,
    internshipHostSchool: '',
    internshipHostProvince: '',
    internshipHostRegion: '',
    internshipGuestOriginSchool: '',
    internshipGuestOriginProvince: '',
    internshipGuestOriginRegion: '',
    positionLabel: '',
  };
  if (!userId) return empty;
  const row = await findActiveGuestTeacherMembership(userId);
  if (!row) return empty;
  const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
  return {
    active: true,
    internshipGuestActive: true,
    internshipHostSchool: row.host_school_name,
    internshipHostProvince: row.host_province_name,
    internshipHostRegion: row.host_region_name,
    internshipGuestOriginSchool: row.origin_school_name,
    internshipGuestOriginProvince: row.origin_province_name,
    internshipGuestOriginRegion: row.origin_region_name,
    positionLabel: str(meta.positionLabel) || positionLabel(row.educational_role),
  };
}

const GUEST_TEACHER_NOT_FOUND_FA = 'عضویت هنرآموز مهمان یافت نشد.';

export type GuestTeacherRemovalPreviewResult =
  | { ok: true; impact: GuestTeacherRemovalImpact }
  | { ok: false; status: number; message: string };

export type GuestTeacherEndResult =
  | { ok: true; membership: GuestTeacherMembershipRow; impact: GuestTeacherRemovalImpact }
  | { ok: false; status: number; code: string; message: string; impact?: GuestTeacherRemovalImpact };

async function assertHostGuestTeacher(
  req: AuthenticatedRequest,
  membership: GuestTeacherMembershipRow,
): Promise<boolean> {
  const host = normalizeOrgPath(membership.host_school_org_path);
  const actor = normalizeOrgPath(activeSchoolOrgPath(req));
  return Boolean(host && actor && host === actor);
}

export async function previewGuestTeacherRemovalForHost(
  req: AuthenticatedRequest,
  membershipIdInput: unknown,
): Promise<GuestTeacherRemovalPreviewResult> {
  const membershipId = parseGuestMembershipId(membershipIdInput);
  if (!membershipId) {
    return { ok: false, status: 400, message: GUEST_TEACHER_NOT_FOUND_FA };
  }
  const membership = await findGuestTeacherMembershipById(membershipId);
  if (!membership || !(await assertHostGuestTeacher(req, membership))) {
    return { ok: false, status: 404, message: GUEST_TEACHER_NOT_FOUND_FA };
  }
  const classNames = await listActiveClassificationClassNamesForPersonnel(
    membership.personnel_user_id,
    membership.host_school_org_path,
  );
  const impact = buildGuestTeacherRemovalImpact({
    membershipStatus: membership.status,
    classNames: membership.status === 'active' ? classNames : [],
  });
  if (membership.status !== 'active') {
    return {
      ok: true,
      impact: {
        ...impact,
        canRemove: false,
        needsAck: false,
        blockReason: 'already_ended',
        message: 'این هنرآموز مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
      },
    };
  }
  return { ok: true, impact };
}

export async function endGuestTeacherMembershipById(
  req: AuthenticatedRequest,
  membershipIdInput: unknown,
  body: unknown,
): Promise<GuestTeacherEndResult> {
  const membershipId = parseGuestMembershipId(membershipIdInput);
  if (!membershipId) {
    return { ok: false, status: 400, code: 'invalid_id', message: GUEST_TEACHER_NOT_FOUND_FA };
  }
  stripGuestClientBypassFields(body);
  const reasonParsed = sanitizeGuestEndReason(body);
  if (!reasonParsed.ok) {
    return { ok: false, status: 400, code: 'reason_required', message: reasonParsed.message };
  }
  const eventCtx = buildHrRosterEventRequestContext(req);
  try {
    const ended = await withGuestTeacherTransaction(async (client) => {
      const membership = await findGuestTeacherMembershipByIdForUpdate(membershipId, client);
      if (!membership || !(await assertHostGuestTeacher(req, membership))) {
        return { kind: 'missing' as const };
      }
      const classNames = await listActiveClassificationClassNamesForPersonnel(
        membership.personnel_user_id,
        membership.host_school_org_path,
      );
      const impact = buildGuestTeacherRemovalImpact({
        membershipStatus: membership.status,
        classNames,
      });
      if (membership.status !== 'active') {
        return {
          kind: 'blocked' as const,
          status: 409,
          code: 'already_ended',
          message: 'این هنرآموز مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
          impact,
        };
      }
      if (!impact.canRemove) {
        await recordHrRosterEventBestEffort(eventCtx, {
          domain: 'guest_teacher',
          eventType: 'guest_teacher.end_rejected',
          outcome: 'rejected',
          reasonCode: impact.blockReason || 'active_class_slot',
          messageFa: impact.message,
          subject: {
            personnelId: membership.personnel_user_id,
            nationalId: membership.national_id,
            displayName: str(membership.meta.displayName),
          },
          school: {
            orgPath: membership.host_school_org_path,
            name: membership.host_school_name,
            regionName: membership.host_region_name,
            provinceName: membership.host_province_name,
          },
          academicYear: membership.academic_year,
          membershipId: membership.id,
          payload: { classNames },
        });
        return {
          kind: 'blocked' as const,
          status: 409,
          code: impact.blockReason || 'active_class_slot',
          message: impact.message,
          impact,
        };
      }
      if (!isGuestEndConsequencesAcknowledged(body)) {
        return {
          kind: 'blocked' as const,
          status: 400,
          code: 'consequences_ack_required',
          message: GUEST_TEACHER_CONSEQUENCES_ACK_REQUIRED_FA,
          impact,
        };
      }
      const capturedAt = new Date().toISOString();
      const historyEntry = {
        seq: Array.isArray(membership.history) ? membership.history.length + 1 : 1,
        at: capturedAt,
        action: 'ended',
        outcome: 'success',
        reasonCode: 'ended',
        messageFa: 'هنرآموز مهمان از فهرست هنرستان میزبان خارج شد.',
        previousStatus: 'active',
        nextStatus: 'ended',
        reason: reasonParsed.reason,
        actor: {
          userId: eventCtx.actorUserId,
          activeRole: eventCtx.actorActiveRole,
          orgPath: eventCtx.actorOrgPath,
        },
      };
      const meta = {
        ...(membership.meta && typeof membership.meta === 'object' ? membership.meta : {}),
        history: [...(Array.isArray(membership.meta.history) ? membership.meta.history : []), historyEntry],
      };
      const row = await endGuestTeacherMembership(
        {
          membershipId: membership.id,
          endedByUserId: str(req.user?.id),
          historyEntry,
          meta,
        },
        client,
      );
      if (!row) {
        return {
          kind: 'blocked' as const,
          status: 409,
          code: 'already_ended',
          message: 'این هنرآموز مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
          impact,
        };
      }
      await insertHrRosterEvent(eventCtx, {
        domain: 'guest_teacher',
        eventType: 'guest_teacher.ended',
        outcome: 'success',
        reasonCode: 'ended',
        messageFa: 'هنرآموز مهمان از فهرست هنرستان میزبان خارج شد. سابقه ماند.',
        subject: {
          personnelId: row.personnel_user_id,
          nationalId: row.national_id,
          displayName: str(row.meta.displayName),
        },
        school: {
          orgPath: row.host_school_org_path,
          name: row.host_school_name,
          regionName: row.host_region_name,
          provinceName: row.host_province_name,
        },
        academicYear: row.academic_year,
        membershipId: row.id,
        payload: { reason: reasonParsed.reason, historyEntry },
      }, client);
      return { kind: 'ok' as const, membership: row, impact };
    });
    if (ended.kind === 'missing') {
      return { ok: false, status: 404, code: 'not_found', message: GUEST_TEACHER_NOT_FOUND_FA };
    }
    if (ended.kind === 'blocked') {
      return {
        ok: false,
        status: ended.status,
        code: ended.code,
        message: ended.message,
        impact: ended.impact,
      };
    }
    return { ok: true, membership: ended.membership, impact: ended.impact };
  } catch (err) {
    console.error('[guest-teacher] end failed:', err);
    return { ok: false, status: 500, code: 'forbidden', message: 'حذف هنرآموز مهمان ناموفق بود.' };
  }
}
