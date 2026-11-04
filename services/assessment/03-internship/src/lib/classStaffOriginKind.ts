/**
 * مبدأ نفر آموزشی روی کلاس — برای ویو HRM.
 * از کلاینت پذیرفته نمی‌شود؛ مهمان و دستی بر دولتی/غیردولتی اولویت دارند.
 */
export const STAFF_ORIGIN_KINDS = [
  'guest_teacher',
  'manual_roster',
  'government_hrm',
  'nongov_hrm',
  'nongov_view',
] as const;

export type StaffOriginKind = (typeof STAFF_ORIGIN_KINDS)[number];

export const CLASS_STAFF_PERSONNEL_SOURCES = ['hrm_eblagh', 'school_personnel_view'] as const;
export type ClassStaffPersonnelSource = (typeof CLASS_STAFF_PERSONNEL_SOURCES)[number];

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function isStaffOriginKind(v: unknown): v is StaffOriginKind {
  return STAFF_ORIGIN_KINDS.includes(str(v) as StaffOriginKind);
}

export function resolveClassStaffPersonnelSource(input: {
  isGuest?: boolean;
  isManual?: boolean;
  source?: string | null;
}): ClassStaffPersonnelSource | '' {
  const source = str(input.source);
  if (source === 'school_personnel_view') return 'school_personnel_view';
  if (source === 'hrm_eblagh') return 'hrm_eblagh';
  if (input.isGuest || input.isManual) return 'hrm_eblagh';
  return '';
}

/**
 * اولویت: مهمان → دستی → غیردولتیِ بدون ابلاغ / با ابلاغ → دولتی با ابلاغ.
 * مالکیت نامشخص را حدس نمی‌زند.
 */
export function resolveStaffOriginKind(input: {
  isGuest?: boolean;
  isManual?: boolean;
  schoolOwnership?: string | null;
  hasHrmEblagh?: boolean;
  personnelSource?: string | null;
}): StaffOriginKind | '' {
  if (input.isGuest) return 'guest_teacher';
  if (input.isManual) return 'manual_roster';
  const ownership = str(input.schoolOwnership);
  const source = str(input.personnelSource);
  const fromView = source === 'school_personnel_view';
  const hasHrm = input.hasHrmEblagh === true || source === 'hrm_eblagh';
  if (ownership === 'non_government') {
    if (fromView && !hasHrm) return 'nongov_view';
    if (hasHrm) return 'nongov_hrm';
    return 'nongov_view';
  }
  if (ownership === 'government' && (hasHrm || source === 'hrm_eblagh')) return 'government_hrm';
  return '';
}

export type ClassStaffHrmSnapshot = {
  employeeId: string;
  orgPositionCode: string;
  firstName: string;
  lastName: string;
  hasHrmEblagh: boolean;
  personnelSource: ClassStaffPersonnelSource | '';
  staffOriginKind: StaffOriginKind | '';
};

export function emptyClassStaffHrmSnapshot(): ClassStaffHrmSnapshot {
  return {
    employeeId: '',
    orgPositionCode: '',
    firstName: '',
    lastName: '',
    hasHrmEblagh: false,
    personnelSource: '',
    staffOriginKind: '',
  };
}

export function classStaffHrmSnapshotFromRoster(
  personnel: Record<string, unknown> | null | undefined,
  input: { guestFlag: boolean; schoolOwnership: string },
): ClassStaffHrmSnapshot {
  if (!personnel) return emptyClassStaffHrmSnapshot();
  const isGuest = input.guestFlag === true || personnel.guestFlag === true;
  const isManual = personnel.managerGrantActive === true;
  const sourceRaw = str(personnel.source);
  const fromView = sourceRaw === 'school_personnel_view';
  let hasHrmEblagh = false;
  if (isGuest || isManual) hasHrmEblagh = true;
  else if (personnel.hasHrmEblagh === true) hasHrmEblagh = true;
  else if (personnel.hasHrmEblagh === false || fromView) hasHrmEblagh = false;
  else if (sourceRaw === 'hrm_eblagh') hasHrmEblagh = true;
  const personnelSource = resolveClassStaffPersonnelSource({
    isGuest,
    isManual,
    source: fromView ? 'school_personnel_view' : sourceRaw || (hasHrmEblagh ? 'hrm_eblagh' : ''),
  });
  const staffOriginKind = resolveStaffOriginKind({
    isGuest,
    isManual,
    schoolOwnership: input.schoolOwnership,
    hasHrmEblagh,
    personnelSource,
  });
  return {
    employeeId: str(personnel.employeeId ?? personnel.employee_id),
    orgPositionCode: str(personnel.orgPositionCode ?? personnel.org_position_code),
    firstName: str(personnel.firstName ?? personnel.firstname),
    lastName: str(personnel.lastName ?? personnel.lastname),
    hasHrmEblagh,
    personnelSource,
    staffOriginKind,
  };
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** هویت HRM ذخیره‌شده در meta عضویت مهمان / اعطای مدیر — برای اسنپ‌شات تخصیص کلاس. */
export function hrmIdentityFromMembershipMeta(meta: Record<string, unknown> | null | undefined): {
  employeeId: string;
  orgPositionCode: string;
  firstName: string;
  lastName: string;
} {
  const m = asRecord(meta);
  const hrm = asRecord(m.hrm);
  const person = asRecord(m.person);
  const appointments = Array.isArray(hrm.appointments) ? hrm.appointments : [];
  const first = asRecord(appointments[0]);
  return {
    employeeId: str(hrm.employeeId ?? first.employeeId),
    orgPositionCode: str(hrm.orgPositionCode ?? first.orgPositionCode),
    firstName: str(hrm.firstName ?? person.firstName),
    lastName: str(hrm.lastName ?? person.lastName),
  };
}
