/** Flow key — هم‌تراز specs/.../internship.location.registration.v1.json */
export const LOCATION_REGISTRATION_FLOW_KEY =
  process.env.INTERNSHIP_LOCATION_FLOW_KEY || 'internship.location.registration.v1';

export const LOCATION_REGISTRATION_SUBJECT_TYPE = 'INTERNSHIP_LOCATION';

export type LocationFinalizationChannel = 'STUDENT_SELF' | 'MANAGER_ASSIGNED';

export type LocationFlowEntryActor = 'STUDENT' | 'MANAGER_NO_LOCATION' | 'MANAGER_GUEST';

const LOCATION_SUBJECT_PREFIX = 'internship-location::';

/** subjectId پایدار — یک instance به ازای هر هنرجو */
export function locationSubjectIdForStudent(studentUserId: string): string {
  return `${LOCATION_SUBJECT_PREFIX}${String(studentUserId || '').trim()}`;
}

export function parseLocationSubjectId(raw: string): { studentUserId: string } | null {
  const s = String(raw || '').trim();
  if (!s.startsWith(LOCATION_SUBJECT_PREFIX)) return null;
  const studentUserId = s.slice(LOCATION_SUBJECT_PREFIX.length).trim();
  return studentUserId ? { studentUserId } : null;
}

export function normalizeLocationFlowEntryActor(
  entryActor: LocationFlowEntryActor | 'MANAGER',
  assignedByManager = false,
): LocationFlowEntryActor {
  if (entryActor === 'MANAGER' || assignedByManager) return 'MANAGER_NO_LOCATION';
  if (entryActor === 'MANAGER_GUEST') return 'MANAGER_GUEST';
  if (entryActor === 'MANAGER_NO_LOCATION') return 'MANAGER_NO_LOCATION';
  return 'STUDENT';
}
