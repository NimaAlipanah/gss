/** JSONB `extra` on class_grade_profiles — role tracks, UI hints, entry path. */

export type RoleSubmitStatus = 'none' | 'draft' | 'submitted' | 'returned';

export type ClassGradeRoleTrack = {
  submit: RoleSubmitStatus;
  at: string | null;
  unlocked: boolean;
};

export type ClassGradeExtra = {
  roles: {
    supervisor: ClassGradeRoleTrack;
    workshop: ClassGradeRoleTrack;
  };
  entryPath?: string;
  lastReturn?: { at?: string; by?: string; comment?: string };
  ui?: { editMode?: boolean };
  postApprovalRevision?: {
    active?: boolean;
    reason?: string;
    previousSnapshotVersion?: number | null;
    requestedAt?: string;
    requestedBy?: string;
    closedAt?: string;
    closedWithSnapshotVersion?: number;
  };
  classificationRosterStale?: {
    active?: boolean;
    at?: string;
    by?: string;
    operationalClassId?: string;
    addedStudentIds?: string[];
    removedStudentIds?: string[];
    targetSyncCleared?: boolean;
    clearedAt?: string;
    clearedOnFinalize?: boolean;
  };
};

const DEFAULT_ROLE: ClassGradeRoleTrack = { submit: 'none', at: null, unlocked: false };

export function defaultClassGradeExtra(): ClassGradeExtra {
  return {
    roles: {
      supervisor: { ...DEFAULT_ROLE },
      workshop: { ...DEFAULT_ROLE },
    },
    ui: { editMode: false },
  };
}

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function parseRoleTrack(raw: unknown, fallback: ClassGradeRoleTrack): ClassGradeRoleTrack {
  const o = asObject(raw);
  const submitRaw = String(o.submit ?? fallback.submit).trim();
  const submit: RoleSubmitStatus =
    submitRaw === 'draft' || submitRaw === 'submitted' || submitRaw === 'returned'
      ? submitRaw
      : 'none';
  return {
    submit,
    at: o.at != null ? String(o.at) : null,
    unlocked: Boolean(o.unlocked),
  };
}

export function parseClassGradeExtra(raw: unknown): ClassGradeExtra {
  const base = defaultClassGradeExtra();
  const o = asObject(raw);
  const roles = asObject(o.roles);
  const par = asObject(o.postApprovalRevision);
  return {
    roles: {
      supervisor: parseRoleTrack(roles.supervisor, base.roles.supervisor),
      workshop: parseRoleTrack(roles.workshop, base.roles.workshop),
    },
    entryPath: o.entryPath != null ? String(o.entryPath) : undefined,
    lastReturn:
      o.lastReturn && typeof o.lastReturn === 'object'
        ? (o.lastReturn as ClassGradeExtra['lastReturn'])
        : undefined,
    ui:
      o.ui && typeof o.ui === 'object'
        ? { editMode: Boolean((o.ui as Record<string, unknown>).editMode) }
        : base.ui,
    postApprovalRevision:
      o.postApprovalRevision && typeof o.postApprovalRevision === 'object'
        ? {
            active: Boolean(par.active),
            reason: par.reason != null ? String(par.reason) : undefined,
            previousSnapshotVersion:
              par.previousSnapshotVersion == null || par.previousSnapshotVersion === ''
                ? null
                : Number(par.previousSnapshotVersion),
            requestedAt: par.requestedAt != null ? String(par.requestedAt) : undefined,
            requestedBy: par.requestedBy != null ? String(par.requestedBy) : undefined,
            closedAt: par.closedAt != null ? String(par.closedAt) : undefined,
            closedWithSnapshotVersion:
              par.closedWithSnapshotVersion == null || par.closedWithSnapshotVersion === ''
                ? undefined
                : Number(par.closedWithSnapshotVersion),
          }
        : undefined,
    classificationRosterStale:
      o.classificationRosterStale && typeof o.classificationRosterStale === 'object'
        ? parseClassificationRosterStale(o.classificationRosterStale)
        : undefined,
  };
}

function parseClassificationRosterStale(raw: unknown): NonNullable<ClassGradeExtra['classificationRosterStale']> {
  const o = asObject(raw);
  const ids = (v: unknown) =>
    Array.isArray(v) ? v.map((item) => String(item ?? '').trim()).filter(Boolean) : undefined;
  return {
    active: Boolean(o.active),
    at: o.at != null ? String(o.at) : undefined,
    by: o.by != null ? String(o.by) : undefined,
    operationalClassId: o.operationalClassId != null ? String(o.operationalClassId) : undefined,
    addedStudentIds: ids(o.addedStudentIds),
    removedStudentIds: ids(o.removedStudentIds),
    targetSyncCleared: o.targetSyncCleared === true,
    clearedAt: o.clearedAt != null ? String(o.clearedAt) : undefined,
    clearedOnFinalize: o.clearedOnFinalize === true,
  };
}

export type ClassGradeProfileRoleView = {
  workflow_status: string;
  extra: unknown;
  supervisor_submit_stored?: string | null;
  workshop_submit_stored?: string | null;
};

export function roleTrack(
  profile: ClassGradeProfileRoleView,
  role: 'supervisor' | 'workshop',
): ClassGradeRoleTrack {
  const extra = parseClassGradeExtra(profile.extra);
  const stored =
    role === 'supervisor' ? profile.supervisor_submit_stored : profile.workshop_submit_stored;
  const track = extra.roles[role];
  if (stored && stored !== track.submit) {
    return { ...track, submit: stored as RoleSubmitStatus };
  }
  return track;
}

export function supervisorSubmitStatus(profile: ClassGradeProfileRoleView): RoleSubmitStatus {
  return roleTrack(profile, 'supervisor').submit;
}

export function workshopSubmitStatus(profile: ClassGradeProfileRoleView): RoleSubmitStatus {
  return roleTrack(profile, 'workshop').submit;
}

export function isRoleUnlocked(profile: ClassGradeProfileRoleView, role: 'supervisor' | 'workshop'): boolean {
  return roleTrack(profile, role).unlocked;
}

export function roleSubmittedAt(profile: ClassGradeProfileRoleView, role: 'supervisor' | 'workshop'): string | null {
  return roleTrack(profile, role).at;
}

export function mergeRoleUpdate(
  extra: ClassGradeExtra,
  role: 'supervisor' | 'workshop',
  patch: Partial<ClassGradeRoleTrack>,
): ClassGradeExtra {
  const current = extra.roles[role];
  return {
    ...extra,
    roles: {
      ...extra.roles,
      [role]: {
        submit: patch.submit ?? current.submit,
        at: patch.at !== undefined ? patch.at : current.at,
        unlocked: patch.unlocked !== undefined ? patch.unlocked : current.unlocked,
      },
    },
  };
}

export function extraToJson(extra: ClassGradeExtra): Record<string, unknown> {
  return JSON.parse(JSON.stringify(extra)) as Record<string, unknown>;
}

export const GRADE_INCOMPLETE_MANAGER_EDIT_FA =
  'نمرات این کلاس ناقص است. مدیر باید نمرات را ویرایش و تکمیل کند.';

export const GRADE_INCOMPLETE_AFTER_ROSTER_FA =
  'فهرست هنرجویان کلاس تغییر کرده و نمرات ناقص است. مدیر باید نمرات را ویرایش و سپس دوباره تأیید کند.';

export type GradeIncompleteAnnouncement = {
  classificationRosterStaleActive: boolean;
  gradesIncomplete: boolean;
  gradesIncompleteMessage: string;
};

export function isGradeProgressIncomplete(input: {
  rosterStudentCount?: number | null;
  studentsCompleteCount?: number | null;
  classificationRosterStaleActive?: boolean;
  isFinalized?: boolean;
}): boolean {
  if (input.classificationRosterStaleActive) return true;
  if (!input.isFinalized) return false;
  const total = Number(input.rosterStudentCount) || 0;
  const complete = Number(input.studentsCompleteCount) || 0;
  return total > 0 && complete < total;
}

export function gradeIncompleteManagerMessageFa(input: {
  gradesIncomplete?: boolean;
  classificationRosterStaleActive?: boolean;
}): string {
  if (!input.gradesIncomplete && !input.classificationRosterStaleActive) return '';
  if (input.classificationRosterStaleActive) return GRADE_INCOMPLETE_AFTER_ROSTER_FA;
  return GRADE_INCOMPLETE_MANAGER_EDIT_FA;
}

export function resolveGradeIncompleteAnnouncement(input: {
  rosterStudentCount?: number | null;
  studentsCompleteCount?: number | null;
  extra?: unknown;
  classificationRosterStaleActive?: boolean;
  isFinalized?: boolean;
}): GradeIncompleteAnnouncement {
  const extra = parseClassGradeExtra(input.extra);
  const classificationRosterStaleActive =
    input.classificationRosterStaleActive === true || extra.classificationRosterStale?.active === true;
  const gradesIncomplete = isGradeProgressIncomplete({
    rosterStudentCount: input.rosterStudentCount,
    studentsCompleteCount: input.studentsCompleteCount,
    classificationRosterStaleActive,
    isFinalized: input.isFinalized,
  });
  return {
    classificationRosterStaleActive,
    gradesIncomplete,
    gradesIncompleteMessage: gradeIncompleteManagerMessageFa({
      gradesIncomplete,
      classificationRosterStaleActive,
    }),
  };
}
