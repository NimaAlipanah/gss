import {
  MANAGER_GRANT_ACK_TEXT_FA,
  MANAGER_GRANT_CONSEQUENCES_FA,
  MANAGER_GRANT_WARNING_VERSION,
  managerGrantAcceptanceStatementFa,
} from './managerGrantCopy.js';
import type {
  ManagerGrantCadreKind,
  ManagerGrantEducationalRole,
  ManagerGrantHrmClassification,
} from './managerGrantAssignGate.js';

export type ManagerGrantHrmAppointmentSnapshot = {
  employeeId: string;
  orgPositionDesc: string;
  orgPositionCode: string;
  orPath: string;
  orMainPath: string;
  orgUnitCode: string;
  significationHours: string;
  isMainOrgUnit: boolean;
  isAttachment: boolean;
  classification: ManagerGrantHrmClassification;
  schoolOrgPath: string;
};

export type ManagerGrantMetaInput = {
  capturedAt: string;
  person: {
    randId: string;
    nationalId: string;
    firstName: string;
    lastName: string;
    fatherName: string;
    displayName: string;
    birthDate: string;
  };
  host: {
    schoolOrgPath: string;
    schoolName: string;
    regionPath: string;
    regionName: string;
    provincePath: string;
    provinceName: string;
    organRandId: string;
    localId: string;
    annexKind: 'independent' | 'annex' | 'unknown';
    cadreOrgPath: string;
    mainUnitCode: string;
  };
  actor: {
    userId: string;
    activeRole: string;
    branch: string;
    orgPath?: string;
  };
  /** از نشست و هدر درگاه؛ IP و مرورگر اینجا نیست و فقط در جدول رویداد می‌ماند. */
  trace?: {
    requestId: string;
    httpMethod: string;
    httpPath: string;
  };
  choice: {
    cadreKind: ManagerGrantCadreKind;
    educationalRole: ManagerGrantEducationalRole | null;
    positionCode: string;
    positionLabel: string;
    academicYear: string;
  };
  policy: {
    enabled: boolean;
    allowEducational: boolean;
    allowAdministrative: boolean;
  };
  eligibility: {
    inBaseEntity: boolean;
    inHrm: boolean;
    onHostHrmCadre: boolean;
    onHostRoster: boolean;
    onHostUproCadre: boolean;
    guestMembershipActive: boolean;
    grantAlreadyActive: boolean;
    classifiedAsArtTeacherElsewhere: boolean;
    busy: boolean;
    busyReasons: string[];
  };
  hrm: {
    lookedUp: boolean;
    academicYearScope: string;
    appointmentCount: number;
    truncated: boolean;
    appointments: ManagerGrantHrmAppointmentSnapshot[];
    classifiableKinds: ManagerGrantCadreKind[];
    emptyReason: 'no_appointment' | 'appointments_not_classifiable' | '';
  };
  upro: {
    onEducationalCadre: boolean;
    onAdministrativeCadre: boolean;
    internshipRoleBranches: string[];
    noteFa: string;
  };
  occupancy: {
    activeClassSlotCount: number;
    activeAdminHours: number;
    activeGuestHostPath: string;
    activeGrantId: string;
  };
};

export type HrRosterHistoryAction = 'created' | 'end_rejected' | 'ended';

export type HrRosterHistoryEntry = {
  seq: number;
  at: string;
  action: HrRosterHistoryAction;
  outcome: 'success' | 'rejected';
  reasonCode: string;
  messageFa: string;
  previousStatus: 'none' | 'active' | 'ended';
  nextStatus: 'active' | 'ended';
  actor: {
    userId: string;
    activeRole: string;
    branch: string;
    orgPath: string;
  };
  place: {
    schoolOrgPath: string;
    schoolName: string;
    regionPath: string;
    regionName: string;
    provincePath: string;
    provinceName: string;
  };
  subject: {
    personnelId: string;
    nationalId: string;
    displayName: string;
    cadreKind: string;
    positionCode: string;
    positionLabel: string;
    academicYear: string;
  };
  list: {
    surface: 'educational' | 'administrative';
    visibleAfterAction: boolean;
  };
  occupancy: {
    activeClassSlotCount: number;
    activeAdminHours: number;
  };
  request: {
    requestId: string;
    httpMethod: string;
    httpPath: string;
  };
};

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function readRosterHistory(meta: Record<string, unknown> | null | undefined): HrRosterHistoryEntry[] {
  const raw = meta?.history;
  if (Array.isArray(raw) && raw.length) {
    return raw.filter((row) => row && typeof row === 'object') as HrRosterHistoryEntry[];
  }
  const audit = Array.isArray(meta?.auditLog) ? meta.auditLog : [];
  return audit.map((row, index) => {
    const item = asRecord(row);
    const actionRaw = str(item.action);
    const action: HrRosterHistoryAction =
      actionRaw === 'ended' || actionRaw === 'end_rejected' ? actionRaw : 'created';
    const choice = asRecord(meta?.choice);
    const person = asRecord(meta?.person);
    const host = asRecord(meta?.host);
    const actor = asRecord(meta?.actor);
    const cadreKind = str(choice.cadreKind) === 'administrative' ? 'administrative' : 'educational';
    return {
      seq: index + 1,
      at: str(item.at),
      action,
      outcome: action === 'end_rejected' ? 'rejected' : 'success',
      reasonCode: action === 'ended' ? 'manager_removed_from_roster' : action,
      messageFa: str(item.textFa),
      previousStatus: action === 'created' ? 'none' : 'active',
      nextStatus: action === 'ended' ? 'ended' : 'active',
      actor: {
        userId: str(item.byUserId) || str(actor.userId),
        activeRole: str(item.activeRole) || str(actor.activeRole),
        branch: str(actor.branch),
        orgPath: str(actor.orgPath),
      },
      place: {
        schoolOrgPath: str(host.schoolOrgPath),
        schoolName: str(host.schoolName),
        regionPath: str(host.regionPath),
        regionName: str(host.regionName),
        provincePath: str(host.provincePath),
        provinceName: str(host.provinceName),
      },
      subject: {
        personnelId: str(person.randId),
        nationalId: str(person.nationalId),
        displayName: str(person.displayName),
        cadreKind,
        positionCode: str(item.positionCode) || str(choice.positionCode),
        positionLabel: str(item.positionLabel) || str(choice.positionLabel),
        academicYear: str(choice.academicYear),
      },
      list: {
        surface: cadreKind,
        visibleAfterAction: action !== 'ended',
      },
      occupancy: {
        activeClassSlotCount: Number(item.activeClassSlotCount) || 0,
        activeAdminHours: Number(item.activeAdminHours) || 0,
      },
      request: { requestId: '', httpMethod: '', httpPath: '' },
    } satisfies HrRosterHistoryEntry;
  });
}

function listSurface(cadreKind: string): 'educational' | 'administrative' {
  return cadreKind === 'administrative' ? 'administrative' : 'educational';
}

const HOUR_CAP_NOTE_FA =
  'هنگام تخصیص ساعت، سقف فردی در همهٔ مدارس و سقف دوره مثل بقیهٔ عوامل اداری دوباره بررسی می‌شود. این افزودن خودش ساعتی ثبت نمی‌کند.';

function createdHistoryEntry(input: ManagerGrantMetaInput): HrRosterHistoryEntry {
  const surface = listSurface(input.choice.cadreKind);
  return {
    seq: 1,
    at: input.capturedAt,
    action: 'created',
    outcome: 'success',
    reasonCode: 'created',
    messageFa: `با پست «${input.choice.positionLabel}» به فهرست نیروی انسانی همین هنرستان اضافه شد.`,
    previousStatus: 'none',
    nextStatus: 'active',
    actor: {
      userId: input.actor.userId,
      activeRole: input.actor.activeRole,
      branch: input.actor.branch,
      orgPath: input.actor.orgPath || input.host.schoolOrgPath,
    },
    place: {
      schoolOrgPath: input.host.schoolOrgPath,
      schoolName: input.host.schoolName,
      regionPath: input.host.regionPath,
      regionName: input.host.regionName,
      provincePath: input.host.provincePath,
      provinceName: input.host.provinceName,
    },
    subject: {
      personnelId: input.person.randId,
      nationalId: input.person.nationalId,
      displayName: input.person.displayName,
      cadreKind: input.choice.cadreKind,
      positionCode: input.choice.positionCode,
      positionLabel: input.choice.positionLabel,
      academicYear: input.choice.academicYear,
    },
    list: { surface, visibleAfterAction: true },
    occupancy: {
      activeClassSlotCount: input.occupancy.activeClassSlotCount,
      activeAdminHours: input.occupancy.activeAdminHours,
    },
    request: {
      requestId: input.trace?.requestId || '',
      httpMethod: input.trace?.httpMethod || '',
      httpPath: input.trace?.httpPath || '',
    },
  };
}

function reportingSnapshot(input: {
  capturedAt: string;
  academicYear: string;
  cadreKind: string;
  removedAt: string | null;
  removedByUserId: string;
}): Record<string, unknown> {
  return {
    schema: 'internship.hr.roster.membership.v1',
    moduleKey: 'hr_management',
    domain: 'manual_roster_add',
    listSurface: listSurface(input.cadreKind),
    academicYear: input.academicYear,
    capturedAt: input.capturedAt,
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
    removal: {
      action: 'ended',
      preservesMembershipRow: true,
      preservesEvents: true,
      blockedWhen: [
        { code: 'active_class_slot', labelFa: 'کلاس فعال همین هنرستان' },
        { code: 'active_admin_hours', labelFa: 'ساعت فعال عامل اداری همین هنرستان' },
      ],
      removedAt: input.removedAt,
      removedByUserId: input.removedByUserId,
    },
    joinKeys: ['membership_id', 'subject_personnel_id', 'subject_national_id', 'request_id'],
  };
}

export function buildManagerGrantMeta(input: ManagerGrantMetaInput): Record<string, unknown> {
  const classifiable = new Set<ManagerGrantCadreKind>();
  for (const row of input.hrm.appointments) {
    if (row.classification === 'educational' || row.classification === 'administrative') {
      classifiable.add(row.classification);
    }
  }
  const history = [createdHistoryEntry(input)];
  return {
    schemaVersion: 4,
    purpose: 'manual_roster_visibility',
    capturedAt: input.capturedAt,
    person: input.person,
    host: input.host,
    actor: input.actor,
    choice: input.choice,
    policy: input.policy,
    eligibility: {
      outcome: 'eligible',
      ...input.eligibility,
    },
    visibility: {
      onHostEducationalRoster: input.upro.onEducationalCadre,
      onHostAdministrativeRoster: input.upro.onAdministrativeCadre,
      hrmPathMatchedHost: input.eligibility.onHostHrmCadre,
      reasonFa:
        'ابلاغ HRM وجود دارد ولی شخص در فهرست قابل انتخاب همین هنرستان دیده نمی‌شود.',
    },
    hrm: {
      ...input.hrm,
      classifiableKinds: input.hrm.classifiableKinds.length
        ? input.hrm.classifiableKinds
        : [...classifiable],
    },
    upro: input.upro,
    occupancy: input.occupancy,
    hourLimit: {
      activeClassSlotCount: input.occupancy.activeClassSlotCount,
      activeAdminHours: input.occupancy.activeAdminHours,
      enforcedOnLaterAssignment: true,
      noteFa: HOUR_CAP_NOTE_FA,
    },
    acknowledgment: {
      confirmed: true,
      consequencesAccepted: true,
      confirmedAt: input.capturedAt,
      textVersion: MANAGER_GRANT_WARNING_VERSION,
      textFa: MANAGER_GRANT_ACK_TEXT_FA,
      consequencesFa: [...MANAGER_GRANT_CONSEQUENCES_FA],
      acceptanceStatementFa: managerGrantAcceptanceStatementFa(input.choice.positionLabel),
      acceptedPositionCode: input.choice.positionCode,
      acceptedPositionLabel: input.choice.positionLabel,
    },
    consequences: {
      hrmBacked: true,
      inBaseEntity: true,
      inHrm: true,
      wageRegisteredByThisAction: false,
      wageRegistered: false,
      payrollSource: 'existing_hrm_appointment',
      iamRoleCreated: false,
      uproProfileCreated: false,
      hrmAppointmentCreated: false,
      hourCapEnforcedOnAssignment: true,
      effectFa:
        'فقط نمایش در فهرست نیروی انسانی همین هنرستان. ابلاغ، نقش ورود و دستمزد جدید ساخته نمی‌شود.',
    },
    lifecycle: {
      endedAt: null,
      endedByUserId: '',
      endReason: '',
    },
    history,
    reporting: reportingSnapshot({
      capturedAt: input.capturedAt,
      academicYear: input.choice.academicYear,
      cadreKind: input.choice.cadreKind,
      removedAt: null,
      removedByUserId: '',
    }),
    auditLog: [
      {
        at: input.capturedAt,
        action: 'created',
        byUserId: input.actor.userId,
        activeRole: input.actor.activeRole,
        positionCode: input.choice.positionCode,
        positionLabel: input.choice.positionLabel,
        textFa: `با پست «${input.choice.positionLabel}» به فهرست نیروی انسانی همین هنرستان اضافه شد.`,
      },
    ],
  };
}

export function buildEndedManagerGrantMeta(
  current: Record<string, unknown>,
  input: {
    endedAt: string;
    endedByUserId: string;
    activeClassSlotCount: number;
    activeAdminHours: number;
    outcome: 'ended' | 'end_rejected';
    actorActiveRole?: string;
    actorBranch?: string;
    actorOrgPath?: string;
    requestId?: string;
    httpMethod?: string;
    httpPath?: string;
  },
): Record<string, unknown> {
  const prior = Array.isArray(current.auditLog) ? current.auditLog : [];
  const ended = input.outcome === 'ended';
  const textFa = ended
    ? 'از فهرست دستی همین هنرستان خارج شد. ردیف، ابلاغ ثبت‌شده و لاگ قبلی پاک نشد.'
    : 'درخواست حذف رد شد چون شخص در همین هنرستان کلاس فعال یا ساعت عامل اداری دارد.';
  const entry = {
    at: input.endedAt,
    action: input.outcome,
    byUserId: input.endedByUserId,
    activeClassSlotCount: input.activeClassSlotCount,
    activeAdminHours: input.activeAdminHours,
    textFa,
  };
  const priorHistory = readRosterHistory(current);
  const choice = asRecord(current.choice);
  const person = asRecord(current.person);
  const host = asRecord(current.host);
  const cadreKind = str(choice.cadreKind) === 'administrative' ? 'administrative' : 'educational';
  const historyEntry: HrRosterHistoryEntry = {
    seq: priorHistory.length + 1,
    at: input.endedAt,
    action: input.outcome,
    outcome: ended ? 'success' : 'rejected',
    reasonCode: ended ? 'manager_removed_from_roster' : 'removal_blocked',
    messageFa: textFa,
    previousStatus: 'active',
    nextStatus: ended ? 'ended' : 'active',
    actor: {
      userId: input.endedByUserId,
      activeRole: str(input.actorActiveRole),
      branch: str(input.actorBranch),
      orgPath: str(input.actorOrgPath) || str(host.schoolOrgPath),
    },
    place: {
      schoolOrgPath: str(host.schoolOrgPath),
      schoolName: str(host.schoolName),
      regionPath: str(host.regionPath),
      regionName: str(host.regionName),
      provincePath: str(host.provincePath),
      provinceName: str(host.provinceName),
    },
    subject: {
      personnelId: str(person.randId),
      nationalId: str(person.nationalId),
      displayName: str(person.displayName),
      cadreKind,
      positionCode: str(choice.positionCode),
      positionLabel: str(choice.positionLabel),
      academicYear: str(choice.academicYear),
    },
    list: { surface: listSurface(cadreKind), visibleAfterAction: !ended },
    occupancy: {
      activeClassSlotCount: input.activeClassSlotCount,
      activeAdminHours: input.activeAdminHours,
    },
    request: {
      requestId: str(input.requestId),
      httpMethod: str(input.httpMethod),
      httpPath: str(input.httpPath),
    },
  };
  const reporting = asRecord(current.reporting);
  const removal = asRecord(reporting.removal);
  const next: Record<string, unknown> = {
    ...current,
    schemaVersion: 4,
    history: [...priorHistory, historyEntry],
    reporting: {
      ...reporting,
      removal: {
        ...removal,
        action: 'ended',
        preservesMembershipRow: true,
        preservesEvents: true,
        removedAt: ended ? input.endedAt : removal.removedAt ?? null,
        removedByUserId: ended ? input.endedByUserId : str(removal.removedByUserId),
        lastAttemptAt: input.endedAt,
        lastAttemptOutcome: input.outcome,
        lastAttemptByUserId: input.endedByUserId,
      },
    },
    auditLog: [...prior, entry],
  };
  if (ended) {
    next.lifecycle = {
      endedAt: input.endedAt,
      endedByUserId: input.endedByUserId,
      endReason: 'manager_removed_from_roster',
      activeClassSlotCount: input.activeClassSlotCount,
      activeAdminHours: input.activeAdminHours,
    };
  }
  return next;
}
