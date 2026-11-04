import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganByLocalId,
  fetchOrganDetailsByPathsMap,
  fetchOrganLocalIdsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchPersonByNationalCode,
  fetchPersonFullByRandId,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import { countActiveClassificationStaffSlots, countActiveClassificationStaffSlotsAtSchool, listActiveClassificationClassNamesForPersonnel } from './classStaffAssignmentsRepo.js';
import { findActiveGuestTeacherMembership } from './guestTeacherMembershipsRepo.js';
import {
  classifiableHrmCadreKinds,
  buildManagerGrantRemovalImpact,
  evaluateManagerGrantChoice,
  evaluateManagerGrantEligibility,
  evaluateManagerGrantRemoval,
  listManagerGrantPositions,
  managerGrantBlockMessage,
  resolveManualAddCadreKinds,
  type ManagerGrantBlockReason,
  type ManagerGrantCadreKind,
  type ManagerGrantEducationalRole,
  type ManagerGrantRemovalImpact,
} from './managerGrantAssignGate.js';
import {
  MANAGER_GRANT_ACK_TEXT_FA,
  MANAGER_GRANT_CONSEQUENCES_FA,
  managerGrantAcceptanceStatementFa,
} from './managerGrantCopy.js';
import { managerCadreGrantKindBlock, loadManagerCadreGrantParams } from './managerGrantPolicy.js';
import type { ManagerCadreGrantParams } from './internshipRuntimePolicies.js';
import { buildEndedManagerGrantMeta, buildManagerGrantMeta, type ManagerGrantHrmAppointmentSnapshot } from './managerGrantMeta.js';
import {
  findActiveManagerGrant,
  insertManagerGrantMembership,
  endActiveManagerGrant,
  updateActiveManagerGrantMeta,
  listActiveManagerGrantsForHost,
  loadPersonnelHourRemovalContext,
  sumActiveAdminHoursForPersonnel,
  withManagerGrantTransaction,
  type ManagerGrantMembershipRow,
} from './managerGrantMembershipsRepo.js';
import {
  buildHrRosterEventRequestContext,
  insertHrRosterEvent,
  listHrRosterEventsForSchool,
  recordHrRosterEventBestEffort,
  type HrRosterEventInput,
} from './hrRosterEventsRepo.js';
import {
  GUEST_END_CONSEQUENCES_ACK_REQUIRED_FA,
  isGuestEndConsequencesAcknowledged,
  sanitizeGuestEndReason,
  stripGuestClientBypassFields,
} from './guestStudentMembershipAccess.js';
import { lookupMainAttachedSchoolByUnitCode } from './mainAttachedSchoolListRepo.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  profileOrPathMatchesSchool,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import {
  readOrganPathKey,
  readOrganRandId,
  resolveCadreSourceFromAttachedListRow,
} from './schoolCadreAnnexResolve.js';
import { classifySchoolCadreMember } from './schoolCadreRoster.js';
import { activeSchoolOrgPath, type LegacyRosterUser } from './schoolRoster.js';
import { hrmIdentityFromMembershipMeta } from './classStaffOriginKind.js';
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
  isMainOrgUnit?: boolean;
  isAttachment?: boolean;
  significationHours?: string | null;
  orgUnitCode?: string | null;
};

type HrmScan = {
  academicYearScope: string;
  truncated: boolean;
  appointments: ManagerGrantHrmAppointmentSnapshot[];
  appointmentTotal: number;
  inHrm: boolean;
  onHostCadre: boolean;
  artTeacherElsewhere: boolean;
};

export type ManagerGrantInquiryDto = {
  id: string;
  name: string;
  nationalId: string;
  canAssign: boolean;
  blockReason: ManagerGrantBlockReason | null;
  message: string;
  consequenceTextFa: string;
  consequencesFa: string[];
  acceptanceStatementFa: string;
  positions: Array<{ cadreKind: ManagerGrantCadreKind; code: string; labelFa: string }>;
  hrmBacked: boolean;
  inBaseEntity: true;
  inHrm: boolean;
  wageRegisteredByThisAction: false;
  hrmAppointmentCount: number;
  visibleOnThisSchoolRoster: boolean;
  allowedCadreKinds: ManagerGrantCadreKind[];
};

export type ManagerGrantAssignResult =
  | { ok: true; membership: ManagerGrantMembershipRow; alreadyAssigned: boolean }
  | { ok: false; status: number; code: ManagerGrantBlockReason | 'forbidden'; message: string };

function pathsMatchSchool(candidate: string, school: string): boolean {
  const left = normalizeOrgPath(candidate);
  const right = normalizeOrgPath(school);
  if (!left || !right) return false;
  if (left === right) return true;
  return profileOrPathMatchesSchool([left], right) || profileOrPathMatchesSchool([right], left);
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

async function scanHrmAppointments(
  req: AuthenticatedRequest,
  nationalId: string,
  hostPath: string,
): Promise<{ ok: true; scan: HrmScan } | { ok: false; status: number; code: ManagerGrantBlockReason; message: string }> {
  try {
    const res = await getBaseEntityInternalClient().lookupHrmEblaghMoalemNemone({
      nationalId,
      includeMainSchool: true,
    });
    const items = (res.items || []) as HrmAppointment[];
    const appointmentTotal = items.length;
    const appointments: ManagerGrantHrmAppointmentSnapshot[] = [];
    let onHostCadre = false;
    let artTeacherElsewhere = false;
    for (const item of items.slice(0, 12)) {
      const classified = classifySchoolCadreMember({
        hrmDesc: str(item.orgPositionDesc),
        hrmCode: str(item.orgPositionCode),
        uproBranches: [],
      });
      const schoolOrgPath = await resolveAppointmentSchoolPath(req, item);
      const onHost = schoolOrgPath ? pathsMatchSchool(schoolOrgPath, hostPath) : false;
      const classification = classified.isEducational
        ? 'educational'
        : classified.isAdministrative
          ? 'administrative'
          : 'none';
      if (onHost && classification !== 'none') onHostCadre = true;
      if (classified.isEducational && schoolOrgPath && !onHost) artTeacherElsewhere = true;
      appointments.push({
        employeeId: str(item.employeeId),
        orgPositionDesc: str(item.orgPositionDesc),
        orgPositionCode: str(item.orgPositionCode),
        orPath: str(item.orPath),
        orMainPath: str(item.orMainPath),
        orgUnitCode: str(item.orgUnitCode),
        significationHours: str(item.significationHours),
        isMainOrgUnit: Boolean(item.isMainOrgUnit),
        isAttachment: Boolean(item.isAttachment),
        classification,
        schoolOrgPath,
      });
    }
    return {
      ok: true,
      scan: {
        academicYearScope: str(res.academicYearScope),
        truncated: Boolean(res.truncated) || items.length > appointments.length,
        appointments,
        appointmentTotal,
        inHrm: appointmentTotal > 0,
        onHostCadre,
        artTeacherElsewhere,
      },
    };
  } catch (err) {
    console.error('[manager-grant] HRM lookup failed:', err);
    return {
      ok: false,
      status: 503,
      code: 'hrm_lookup_unavailable',
      message: managerGrantBlockMessage('hrm_lookup_unavailable'),
    };
  }
}

type GateContext = {
  nationalId: string;
  personId: string;
  displayName: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  birthDate: string;
  hostPath: string;
  hostLabels: { school: string; province: string; region: string; provincePath: string; regionPath: string };
  hostOrgan: { organRandId: string; localId: string; annexKind: 'independent' | 'annex' | 'unknown'; cadreOrgPath: string; mainUnitCode: string };
  onHostEducational: boolean;
  onHostAdministrative: boolean;
  scan: HrmScan;
  activeGuestHostPath: string;
  activeGrantId: string;
  activeClassSlots: number;
  activeAdminHours: number;
  gate: ReturnType<typeof evaluateManagerGrantEligibility>;
};

async function resolveHostOrganSnapshot(
  req: AuthenticatedRequest,
  hostPath: string,
): Promise<GateContext['hostOrgan']> {
  const empty: GateContext['hostOrgan'] = {
    organRandId: '',
    localId: '',
    annexKind: 'unknown',
    cadreOrgPath: hostPath,
    mainUnitCode: '',
  };
  try {
    const [details, localIds] = await Promise.all([
      fetchOrganDetailsByPathsMap(req, [hostPath]),
      fetchOrganLocalIdsByPathsMap(req, [hostPath]),
    ]);
    const organ = details[hostPath];
    const localId = str(localIds[hostPath]) || (organ ? str(organ.localId ?? organ.local_id) : '');
    const organRandId = readOrganRandId(organ) || str(organ?.randId ?? organ?.rand_id);
    const listRow = localId ? await lookupMainAttachedSchoolByUnitCode(localId) : null;
    const resolved = resolveCadreSourceFromAttachedListRow({
      unitCode: localId,
      mainUnitCode: listRow?.mainUnitCode,
    });
    return {
      organRandId,
      localId,
      annexKind: resolved.kind,
      cadreOrgPath: hostPath,
      mainUnitCode: str(listRow?.mainUnitCode) || localId,
    };
  } catch (err) {
    console.warn('[manager-grant] host organ snapshot failed', err);
    return empty;
  }
}

async function buildGateContext(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<{ ok: true; ctx: GateContext } | { ok: false; status: number; code: ManagerGrantBlockReason; message: string }> {
  const nationalId = normalizeNationalIdDigits(nationalIdInput);
  if (!/^\d{10}$/.test(nationalId)) {
    return { ok: false, status: 400, code: 'invalid_national_id', message: managerGrantBlockMessage('invalid_national_id') };
  }
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath || !isSchoolOrgPath(hostPath)) {
    return { ok: false, status: 400, code: 'host_path_required', message: managerGrantBlockMessage('host_path_required') };
  }

  const person = await fetchPersonByNationalCode(req, nationalId);
  const personId = str(person?.randId);
  if (!personId) {
    return { ok: false, status: 404, code: 'person_not_found', message: managerGrantBlockMessage('person_not_found') };
  }
  const full = await fetchPersonFullByRandId(req, personId);

  const provincePath = provincePathFromOrgPath(hostPath) || '';
  const regionPath = regionPathFromOrgPath(hostPath) || '';
  const { listEducationalCadreAsRoster, listAdministrativeCadreAsRoster } = await import('./schoolCadreRoster.js');
  const [eduCadre, adminCadre, scanResult, guest, grant, classSlots, adminHours, names, hostOrgan] =
    await Promise.all([
      listEducationalCadreAsRoster(req),
      listAdministrativeCadreAsRoster(req),
      scanHrmAppointments(req, nationalId, hostPath),
      findActiveGuestTeacherMembership(personId),
      findActiveManagerGrant(personId, hostPath),
      countActiveClassificationStaffSlots(personId),
      sumActiveAdminHoursForPersonnel(personId),
      fetchOrganNamesByPathsMap(req, [hostPath, regionPath, provincePath].filter(Boolean)),
      resolveHostOrganSnapshot(req, hostPath),
    ]);
  if (!scanResult.ok) return scanResult;

  const onHostEducational = eduCadre.some((row) => str(row.id) === personId);
  const onHostAdministrative = adminCadre.some((row) => str(row.id) === personId);
  const alreadyOnHostCadre = onHostEducational || onHostAdministrative;
  const gate = evaluateManagerGrantEligibility({
    nationalId,
    personId,
    hostSchoolOrgPath: hostPath,
    inHrm: scanResult.scan.inHrm,
    alreadyOnHostCadre,
    activeGuest: Boolean(guest),
    alreadyGrantedOnHost: Boolean(grant),
    activeClassSlots: classSlots,
  });

  const displayName =
    str(full?.displayName) ||
    str(person?.displayName) ||
    `${str(full?.firstName)} ${str(full?.lastName)}`.trim() ||
    personId;

  return {
    ok: true,
    ctx: {
      nationalId,
      personId,
      displayName,
      firstName: str(full?.firstName) || str(person?.firstName),
      lastName: str(full?.lastName) || str(person?.lastName),
      fatherName: str(full?.fatherName),
      birthDate: str(full?.birthDate),
      hostPath,
      hostLabels: {
        school: str(names[hostPath]),
        province: provincePath ? str(names[provincePath]) : '',
        region: regionPath ? str(names[regionPath]) : '',
        provincePath,
        regionPath,
      },
      hostOrgan,
      onHostEducational,
      onHostAdministrative,
      scan: scanResult.scan,
      activeGuestHostPath: guest ? guest.host_school_org_path : '',
      activeGrantId: grant ? grant.id : '',
      activeClassSlots: classSlots,
      activeAdminHours: adminHours,
      gate,
    },
  };
}

function inquiryFromContext(ctx: GateContext, policy: ManagerCadreGrantParams): ManagerGrantInquiryDto {
  const allowedCadreKinds = resolveManualAddCadreKinds({
    allowEducational: policy.enabled === true && policy.allowEducational === true,
    allowAdministrative: policy.enabled === true && policy.allowAdministrative === true,
  });
  let canAssign = ctx.gate.ok;
  let blockReason: ManagerGrantBlockReason | null = ctx.gate.ok ? null : ctx.gate.reason;
  let message = ctx.gate.ok
    ? 'این شخص در پایگاه اشخاص و ابلاغ HRM هست، ولی در فهرست این هنرستان دیده نمی‌شود. می‌توانید او را دستی اضافه کنید.'
    : ctx.gate.message;
  if (canAssign && allowedCadreKinds.length === 0) {
    canAssign = false;
    message = 'افزودن دستی برای نقش آموزشی و اداری در تنظیمات زمان اجرا بسته است.';
  }
  return {
    id: ctx.personId,
    name: ctx.displayName,
    nationalId: ctx.nationalId,
    canAssign,
    blockReason,
    message,
    consequenceTextFa: MANAGER_GRANT_ACK_TEXT_FA,
    consequencesFa: [...MANAGER_GRANT_CONSEQUENCES_FA],
    acceptanceStatementFa: managerGrantAcceptanceStatementFa(''),
    positions: listManagerGrantPositions(allowedCadreKinds).map((item) => ({
      cadreKind: item.cadreKind,
      code: item.code,
      labelFa: item.labelFa,
    })),
    inBaseEntity: true,
    inHrm: ctx.scan.inHrm,
    hrmBacked: ctx.scan.inHrm,
    wageRegisteredByThisAction: false,
    hrmAppointmentCount: ctx.scan.appointmentTotal,
    visibleOnThisSchoolRoster: ctx.onHostEducational || ctx.onHostAdministrative,
    allowedCadreKinds,
  };
}

function eventSchoolFromContext(ctx: GateContext): HrRosterEventInput['school'] {
  return {
    orgPath: ctx.hostPath,
    name: ctx.hostLabels.school,
    regionPath: ctx.hostLabels.regionPath,
    regionName: ctx.hostLabels.region,
    provincePath: ctx.hostLabels.provincePath,
    provinceName: ctx.hostLabels.province,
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

function eventSchoolFromGrant(grant: ManagerGrantMembershipRow): HrRosterEventInput['school'] {
  const host = grant.meta.host && typeof grant.meta.host === 'object'
    ? (grant.meta.host as Record<string, unknown>)
    : {};
  return {
    orgPath: grant.host_school_org_path,
    name: str(host.schoolName),
    regionPath: str(host.regionPath),
    regionName: str(host.regionName),
    provincePath: str(host.provincePath),
    provinceName: str(host.provinceName),
  };
}

function eventSubjectFromContext(ctx: GateContext): HrRosterEventInput['subject'] {
  return { personnelId: ctx.personId, nationalId: ctx.nationalId, displayName: ctx.displayName };
}

function eventOccupancy(ctx: GateContext): Record<string, unknown> {
  return {
    inHrm: ctx.scan.inHrm,
    hrmAppointmentCount: ctx.scan.appointmentTotal,
    visibleOnThisSchoolRoster: ctx.onHostEducational || ctx.onHostAdministrative,
    activeClassSlotCount: ctx.activeClassSlots,
    activeAdminHours: ctx.activeAdminHours,
    activeGuestHostPath: ctx.activeGuestHostPath,
    activeGrantId: ctx.activeGrantId,
  };
}

export async function inquireManagerGrantByNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<{ status: number; data?: ManagerGrantInquiryDto; message?: string }> {
  const eventCtx = buildHrRosterEventRequestContext(req);
  const built = await buildGateContext(req, nationalIdInput);
  if (!built.ok) {
    await recordHrRosterEventBestEffort(eventCtx, {
      domain: 'manual_roster_add',
      eventType: 'manual_add.inquiry',
      outcome: 'rejected',
      reasonCode: built.code,
      messageFa: built.message,
      subject: { nationalId: normalizeNationalIdDigits(nationalIdInput) },
      school: eventSchoolFromSession(req),
      academicYear: resolveInternshipAcademicYearKey(),
    });
    return { status: built.status, message: built.message };
  }
  const policy = await loadManagerCadreGrantParams();
  const data = inquiryFromContext(built.ctx, policy);
  await recordHrRosterEventBestEffort(eventCtx, {
    domain: 'manual_roster_add',
    eventType: 'manual_add.inquiry',
    outcome: 'info',
    reasonCode: data.blockReason || (data.canAssign ? 'eligible' : 'policy_closed'),
    messageFa: data.message,
    subject: eventSubjectFromContext(built.ctx),
    school: eventSchoolFromContext(built.ctx),
    academicYear: resolveInternshipAcademicYearKey(),
    payload: {
      canAssign: data.canAssign,
      allowedCadreKinds: data.allowedCadreKinds,
      ...eventOccupancy(built.ctx),
    },
  });
  return { status: 200, data };
}

export async function assignManagerGrantByNationalId(
  req: AuthenticatedRequest,
  body: {
    nationalId?: unknown;
    cadreKind?: unknown;
    positionCode?: unknown;
    responsibilityAcknowledged?: unknown;
  },
): Promise<ManagerGrantAssignResult> {
  const eventCtx = buildHrRosterEventRequestContext(req);
  const academicYear = resolveInternshipAcademicYearKey();
  const requested = {
    cadreKind: str(body?.cadreKind),
    positionCode: str(body?.positionCode).toUpperCase(),
    acknowledged: body?.responsibilityAcknowledged === true,
  };
  async function reject(
    result: Extract<ManagerGrantAssignResult, { ok: false }>,
    subject: HrRosterEventInput['subject'],
    school: HrRosterEventInput['school'],
    extra?: Record<string, unknown>,
  ): Promise<ManagerGrantAssignResult> {
    await recordHrRosterEventBestEffort(eventCtx, {
      domain: 'manual_roster_add',
      eventType: 'manual_add.create_rejected',
      outcome: 'rejected',
      reasonCode: result.code,
      messageFa: result.message,
      subject,
      position: { cadreKind: requested.cadreKind, code: requested.positionCode },
      school,
      academicYear,
      payload: { requested, httpStatus: result.status, ...(extra || {}) },
    });
    return result;
  }

  const requestedNationalId = normalizeNationalIdDigits(body?.nationalId);
  const choice = evaluateManagerGrantChoice({
    cadreKind: body?.cadreKind,
    positionCode: body?.positionCode,
    responsibilityAcknowledged: body?.responsibilityAcknowledged,
  });
  if (!choice.ok) {
    return reject(
      { ok: false, status: 400, code: choice.reason, message: choice.message },
      { nationalId: requestedNationalId },
      eventSchoolFromSession(req),
    );
  }

  const policy = await loadManagerCadreGrantParams();
  const policyBlock = managerCadreGrantKindBlock(policy, choice.cadreKind);
  if (policyBlock) {
    return reject(
      { ok: false, status: 403, code: 'forbidden', message: policyBlock },
      { nationalId: requestedNationalId },
      eventSchoolFromSession(req),
      { policy },
    );
  }

  const built = await buildGateContext(req, body?.nationalId);
  if (!built.ok) {
    return reject(
      { ok: false, status: built.status, code: built.code, message: built.message },
      { nationalId: requestedNationalId },
      eventSchoolFromSession(req),
    );
  }
  const ctx = built.ctx;
  if (!ctx.gate.ok) {
    const status = ctx.gate.reason === 'already_granted' || ctx.gate.reason === 'active_guest' ? 409 : 400;
    return reject(
      { ok: false, status, code: ctx.gate.reason, message: ctx.gate.message },
      eventSubjectFromContext(ctx),
      eventSchoolFromContext(ctx),
      eventOccupancy(ctx),
    );
  }
  const capturedAt = new Date().toISOString();
  const classifiable = ctx.scan.appointments.some((row) => row.classification !== 'none');
  const meta = buildManagerGrantMeta({
    capturedAt,
    person: {
      randId: ctx.personId,
      nationalId: ctx.nationalId,
      firstName: ctx.firstName,
      lastName: ctx.lastName,
      fatherName: ctx.fatherName,
      displayName: ctx.displayName,
      birthDate: ctx.birthDate,
    },
    host: {
      schoolOrgPath: ctx.hostPath,
      schoolName: ctx.hostLabels.school,
      regionPath: ctx.hostLabels.regionPath,
      regionName: ctx.hostLabels.region,
      provincePath: ctx.hostLabels.provincePath,
      provinceName: ctx.hostLabels.province,
      organRandId: ctx.hostOrgan.organRandId,
      localId: ctx.hostOrgan.localId,
      annexKind: ctx.hostOrgan.annexKind,
      cadreOrgPath: ctx.hostOrgan.cadreOrgPath,
      mainUnitCode: ctx.hostOrgan.mainUnitCode,
    },
    actor: {
      userId: str(req.user?.id),
      activeRole: str(req.user?.activeRole),
      branch: str(req.user?.role?.branch),
      orgPath: eventCtx.actorOrgPath,
    },
    choice: {
      cadreKind: choice.cadreKind,
      educationalRole: choice.educationalRole,
      positionCode: choice.positionCode,
      positionLabel: choice.positionLabel,
      academicYear,
    },
    policy: {
      enabled: policy.enabled === true,
      allowEducational: policy.allowEducational === true,
      allowAdministrative: policy.allowAdministrative === true,
    },
    eligibility: {
      inBaseEntity: true,
      inHrm: ctx.scan.inHrm,
      onHostHrmCadre: ctx.scan.onHostCadre,
      onHostRoster: ctx.onHostEducational || ctx.onHostAdministrative,
      onHostUproCadre: ctx.onHostEducational || ctx.onHostAdministrative,
      guestMembershipActive: Boolean(ctx.activeGuestHostPath),
      grantAlreadyActive: Boolean(ctx.activeGrantId),
      classifiedAsArtTeacherElsewhere: ctx.scan.artTeacherElsewhere,
      busy: false,
      busyReasons: [],
    },
    hrm: {
      lookedUp: true,
      academicYearScope: ctx.scan.academicYearScope,
      appointmentCount: ctx.scan.appointmentTotal,
      truncated: ctx.scan.truncated,
      appointments: ctx.scan.appointments,
      classifiableKinds: classifiableHrmCadreKinds(
        ctx.scan.appointments.map((row) => row.classification),
      ),
      emptyReason: ctx.scan.appointmentTotal
        ? classifiable
          ? ''
          : 'appointments_not_classifiable'
        : 'no_appointment',
    },
    upro: {
      onEducationalCadre: ctx.onHostEducational,
      onAdministrativeCadre: ctx.onHostAdministrative,
      internshipRoleBranches: [],
      noteFa: 'در خروجی کادر آموزشی و اداری همین هنرستان دیده نشد.',
    },
    occupancy: {
      activeClassSlotCount: ctx.activeClassSlots,
      activeAdminHours: ctx.activeAdminHours,
      activeGuestHostPath: ctx.activeGuestHostPath,
      activeGrantId: ctx.activeGrantId,
    },
    trace: {
      requestId: eventCtx.requestId,
      httpMethod: eventCtx.httpMethod,
      httpPath: eventCtx.httpPath,
    },
  });
  try {
    const membership = await withManagerGrantTransaction(async (client) => {
      const row = await insertManagerGrantMembership({
        personnelUserId: ctx.personId,
        nationalId: ctx.nationalId,
        displayName: ctx.displayName,
        cadreKind: choice.cadreKind,
        educationalRole: choice.educationalRole,
        positionCode: choice.positionCode,
        positionLabel: choice.positionLabel,
        hostSchoolOrgPath: ctx.hostPath,
        assignedByUserId: str(req.user?.id),
        academicYear,
        meta,
      }, client);
      await insertHrRosterEvent(eventCtx, {
        domain: 'manual_roster_add',
        eventType: 'manual_add.created',
        outcome: 'success',
        reasonCode: 'created',
        messageFa: `با پست «${choice.positionLabel}» به فهرست نیروی انسانی همین هنرستان اضافه شد.`,
        subject: eventSubjectFromContext(ctx),
        position: { cadreKind: choice.cadreKind, code: choice.positionCode, label: choice.positionLabel },
        school: eventSchoolFromContext(ctx),
        academicYear,
        membershipId: row.id,
        payload: {
          acknowledgment: meta.acknowledgment,
          policy: meta.policy,
          ...eventOccupancy(ctx),
        },
      }, client);
      return row;
    });
    return { ok: true, membership, alreadyAssigned: false };
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === '23505') {
      const existing = await findActiveManagerGrant(ctx.personId, ctx.hostPath);
      if (existing && normalizeOrgPath(existing.host_school_org_path) === ctx.hostPath) {
        return { ok: true, membership: existing, alreadyAssigned: true };
      }
      return reject(
        {
          ok: false,
          status: 409,
          code: 'already_granted',
          message: managerGrantBlockMessage('already_granted'),
        },
        eventSubjectFromContext(ctx),
        eventSchoolFromContext(ctx),
        { raceWithGrantId: existing?.id || '' },
      );
    }
    console.error('[manager-grant] insert failed:', err);
    return { ok: false, status: 500, code: 'forbidden', message: 'ثبت افزودن دستی ناموفق بود.' };
  }
}

export async function previewManagerGrantRemovalForHost(
  req: AuthenticatedRequest,
  personnelIdInput: unknown,
): Promise<
  | { ok: true; impact: ManagerGrantRemovalImpact }
  | { ok: false; status: number; message: string }
> {
  const personnelId = str(personnelIdInput);
  if (!personnelId) {
    return { ok: false, status: 400, message: 'شناسه شخص برای حذف لازم است.' };
  }
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath || !isSchoolOrgPath(hostPath)) {
    return { ok: false, status: 400, message: managerGrantBlockMessage('host_path_required') };
  }
  const grant = await findActiveManagerGrant(personnelId, hostPath);
  if (!grant) {
    return { ok: false, status: 404, message: 'این شخص در فهرست دستی این هنرستان نیست.' };
  }
  const [classNames, hourCtx] = await Promise.all([
    listActiveClassificationClassNamesForPersonnel(personnelId, hostPath),
    loadPersonnelHourRemovalContext(personnelId, hostPath),
  ]);
  return {
    ok: true,
    impact: buildManagerGrantRemovalImpact({
      classNames,
      hours: hourCtx.hours,
      hourWorkflowStatus: hourCtx.workflowStatus,
      regionDecision: hourCtx.regionDecision,
    }),
  };
}

export async function endManagerGrantForHost(
  req: AuthenticatedRequest,
  personnelIdInput: unknown,
  body?: unknown,
): Promise<
  | { ok: true; membership: ManagerGrantMembershipRow; impact: ManagerGrantRemovalImpact }
  | { ok: false; status: number; code: string; message: string; impact?: ManagerGrantRemovalImpact }
> {
  const personnelId = str(personnelIdInput);
  if (!personnelId) {
    return { ok: false, status: 400, code: 'person_not_found', message: 'شناسه شخص برای حذف لازم است.' };
  }
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath || !isSchoolOrgPath(hostPath)) {
    return {
      ok: false,
      status: 400,
      code: 'host_path_required',
      message: managerGrantBlockMessage('host_path_required'),
    };
  }
  const grant = await findActiveManagerGrant(personnelId, hostPath);
  if (!grant) {
    const message = 'این شخص در فهرست دستی این هنرستان نیست.';
    await recordHrRosterEventBestEffort(buildHrRosterEventRequestContext(req), {
      domain: 'manual_roster_add',
      eventType: 'manual_add.end_rejected',
      outcome: 'rejected',
      reasonCode: 'grant_not_found',
      messageFa: message,
      subject: { personnelId },
      school: eventSchoolFromSession(req),
      academicYear: resolveInternshipAcademicYearKey(),
      payload: { grantOnOtherSchool: false },
    });
    return { ok: false, status: 404, code: 'grant_not_found', message };
  }
  stripGuestClientBypassFields(body);
  const [classNames, hourCtx] = await Promise.all([
    listActiveClassificationClassNamesForPersonnel(personnelId, hostPath),
    loadPersonnelHourRemovalContext(personnelId, hostPath),
  ]);
  const classSlots = classNames.length;
  const adminHours = hourCtx.hours;
  const impact = buildManagerGrantRemovalImpact({
    classNames,
    hours: hourCtx.hours,
    hourWorkflowStatus: hourCtx.workflowStatus,
    regionDecision: hourCtx.regionDecision,
  });
  const decision = evaluateManagerGrantRemoval({
    activeClassSlots: classSlots,
    activeAdminHours: adminHours,
    hourWorkflowStatus: hourCtx.workflowStatus,
    regionDecision: hourCtx.regionDecision,
  });
  const endedAt = new Date().toISOString();
  const endedByUserId = str(req.user?.id);
  const eventCtx = buildHrRosterEventRequestContext(req);
  const meta = buildEndedManagerGrantMeta(grant.meta, {
    endedAt,
    endedByUserId,
    activeClassSlotCount: classSlots,
    activeAdminHours: adminHours,
    outcome: decision.ok ? 'ended' : 'end_rejected',
    actorActiveRole: eventCtx.actorActiveRole,
    actorBranch: eventCtx.actorBranch,
    actorOrgPath: eventCtx.actorOrgPath,
    requestId: eventCtx.requestId,
    httpMethod: eventCtx.httpMethod,
    httpPath: eventCtx.httpPath,
  });
  const eventBase = {
    domain: 'manual_roster_add' as const,
    subject: {
      personnelId: grant.personnel_user_id,
      nationalId: grant.national_id,
      displayName: grant.display_name,
    },
    position: {
      cadreKind: grant.cadre_kind,
      code: grant.position_code,
      label: grant.position_label,
    },
    school: eventSchoolFromGrant(grant),
    academicYear: grant.academic_year,
    membershipId: grant.id,
  };
  if (!decision.ok) {
    await updateActiveManagerGrantMeta({
      personnelUserId: personnelId,
      hostSchoolOrgPath: grant.host_school_org_path,
      academicYear: grant.academic_year,
      meta,
    });
    await recordHrRosterEventBestEffort(eventCtx, {
      ...eventBase,
      eventType: 'manual_add.end_rejected',
      outcome: 'rejected',
      reasonCode: decision.reason,
      messageFa: decision.message,
      payload: { activeClassSlotCount: classSlots, activeAdminHours: adminHours },
    });
    return { ok: false, status: 409, code: decision.reason, message: decision.message, impact };
  }
  if (!isGuestEndConsequencesAcknowledged(body)) {
    return {
      ok: false,
      status: 400,
      code: 'consequences_ack_required',
      message: GUEST_END_CONSEQUENCES_ACK_REQUIRED_FA,
      impact,
    };
  }
  const reasonParsed = sanitizeGuestEndReason(body);
  if (!reasonParsed.ok) {
    return { ok: false, status: 400, code: 'reason_required', message: reasonParsed.message, impact };
  }
  const membership = await withManagerGrantTransaction(async (client) => {
    const row = await endActiveManagerGrant({
      personnelUserId: personnelId,
      hostSchoolOrgPath: grant.host_school_org_path,
      academicYear: grant.academic_year,
      endedByUserId,
      meta,
    }, client);
    if (!row) return null;
    await insertHrRosterEvent(eventCtx, {
      ...eventBase,
      eventType: 'manual_add.ended',
      outcome: 'success',
      reasonCode: 'manager_removed_from_roster',
      messageFa: 'از فهرست دستی همین هنرستان خارج شد. ردیف و سوابق قبلی پاک نشد.',
      payload: {
        activeClassSlotCount: classSlots,
        activeAdminHours: adminHours,
        assignedAt: grant.assigned_at,
        assignedByUserId: grant.assigned_by_user_id,
        reason: reasonParsed.reason,
      },
    }, client);
    return row;
  });
  if (!membership) {
    return { ok: false, status: 409, code: 'grant_not_found', message: 'این شخص در فهرست دستی این هنرستان نیست.' };
  }
  return { ok: true, membership, impact };
}

export async function listManagerGrantEventsForHost(
  req: AuthenticatedRequest,
  input: { personnelId?: unknown; limit?: unknown },
) {
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath || !isSchoolOrgPath(hostPath)) return [];
  return listHrRosterEventsForSchool({
    schoolOrgPath: hostPath,
    personnelId: str(input.personnelId),
    limit: Number(input.limit) || 50,
  });
}

export async function listHostedManagerGrantsAsEducationalRoster(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath) return [];
  const rows = await listActiveManagerGrantsForHost(hostPath);
  return rows
    .filter((row) => row.cadre_kind === 'educational' && row.educational_role)
    .map((row) => {
      const hrm = hrmIdentityFromMembershipMeta(row.meta);
      return {
        id: row.personnel_user_id,
        personnelId: row.personnel_user_id,
        role: row.educational_role,
        name: row.display_name || row.personnel_user_id,
        nationalId: row.national_id,
        natCode: row.national_id,
        path: row.host_school_org_path,
        hrmBacked: true,
        managerGrantActive: true,
        guestFlag: false,
        personnelPosition: row.position_label,
        sourceRole: row.educational_role === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER',
        employeeId: hrm.employeeId,
        orgPositionCode: hrm.orgPositionCode || row.position_code,
        firstName: hrm.firstName,
        lastName: hrm.lastName,
        source: 'hrm_eblagh',
        hasHrmEblagh: true,
      };
    });
}

export async function listHostedManagerGrantsAsAdminApi(
  req: AuthenticatedRequest,
): Promise<Array<Record<string, unknown>>> {
  const hostPath = normalizeOrgPath(activeSchoolOrgPath(req));
  if (!hostPath) return [];
  const rows = await listActiveManagerGrantsForHost(hostPath);
  return rows
    .filter((row) => row.cadre_kind === 'administrative')
    .map((row) => ({
      personnelId: row.personnel_user_id,
      id: row.personnel_user_id,
      displayName: row.display_name || row.personnel_user_id,
      fullName: row.display_name || row.personnel_user_id,
      name: row.display_name || row.personnel_user_id,
      nationalId: row.national_id,
      natCode: row.national_id,
      employeeId: '',
      personnelPosition: row.position_code || 'ADMINISTRATIVE',
      personnelPositionLabel: row.position_label || 'عامل اداری',
      administrativePosition: row.position_label || 'عامل اداری',
      source: 'manager_grant',
      workflowRole: 'ADMINISTRATIVE_AGENT',
      selectable: true,
      hrmBacked: true,
      managerGrantActive: true,
      path: row.host_school_org_path,
    }));
}

export type { ManagerGrantCadreKind, ManagerGrantEducationalRole };
