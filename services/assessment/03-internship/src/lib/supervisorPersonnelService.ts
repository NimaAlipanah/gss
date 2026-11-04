import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import { fetchOrganDetailsByPathsMap } from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  countActiveClassificationStaffSlots,
  INTERNAL_MENTOR_ROLE,
  WORKSHOP_EXPERT_ROLE,
} from './classStaffAssignmentsRepo.js';
import {
  classificationStaffSlotBlockedMessage,
  isClassificationStaffSlotTaken,
  resolveMajorGroupOk,
} from './classificationEligibilityRules.js';
import { listApprovedCoursesForClassification } from './classClassificationRepo.js';
import { getProfessionalGroupLabelsByKeys } from './majorInternshipCatalogRepo.js';
import {
  activeSchoolOrgPath,
  listEducationalPersonnel,
  type LegacyRosterUser,
} from './schoolRoster.js';
import { normalizeStudentGenderToken } from './internshipFormDataNormalize.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeMajorToken(value: string): string {
  const raw = str(value);
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits) return digits.replace(/^0+/, '') || digits;
  return raw.toLowerCase();
}

/** IAM educational roles که منبع هنرآموز/استادکار هستند. */
export const EDUCATIONAL_SOURCE_ROLES = new Set(['supervisor', 'workshop_expert']);

export function educationalSourceRoleKey(role: string): 'ART_TEACHER' | 'MASTER_CRAFTSMAN' {
  return str(role) === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER';
}

export function educationalPositionLabel(role: string): string {
  if (str(role) === 'workshop_expert') return 'استادکار';
  if (str(role) === 'supervisor') return 'هنرآموز';
  return 'پرسنل آموزشی';
}

export function isEducationalMentorSourceRole(role: string): boolean {
  return EDUCATIONAL_SOURCE_ROLES.has(str(role));
}

export type SchoolGenderBucket = 'male' | 'female' | 'both' | '';

export function resolveSchoolGenderFromOrgan(organ: Record<string, unknown> | undefined): SchoolGenderBucket {
  if (!organ) return '';
  const sida2 =
    organ.sida2 && typeof organ.sida2 === 'object'
      ? (organ.sida2 as Record<string, unknown>)
      : {};
  const candidates = [
    organ.genderType,
    organ.gender_type,
    organ.schoolGender,
    organ.school_gender,
    organ.gendertype_id,
    organ.school_gendertype_id,
    sida2.genderType,
    sida2.gender_type,
    sida2.gendertype_id,
    sida2.school_gendertype_id,
  ];
  for (const c of candidates) {
    const token = normalizeStudentGenderToken(c);
    if (token) return token;
    const raw = str(c).toLowerCase();
    if (raw.includes('پسر') || raw.includes('پسرانه') || raw === 'boys') return 'male';
    if (raw.includes('دختر') || raw.includes('دخترانه') || raw === 'girls') return 'female';
    if (raw.includes('مختلط') || raw.includes('هر دو')) return 'both';
  }
  return '';
}

export function resolvePersonGenderFromRoster(person: LegacyRosterUser): SchoolGenderBucket {
  const meta =
    person.meta && typeof person.meta === 'object' ? (person.meta as Record<string, unknown>) : {};
  const candidates = [person.gender, person.sex, meta.gender, meta.sex];
  for (const c of candidates) {
    const token = normalizeStudentGenderToken(c);
    if (token) return token;
  }
  return '';
}

export function gendersCompatible(
  schoolGender: SchoolGenderBucket,
  personGender: SchoolGenderBucket,
): boolean {
  if (!schoolGender || !personGender) return true;
  if (schoolGender === 'both') return true;
  if (personGender === 'both') return true;
  return schoolGender === personGender;
}

async function resolveCourseGroupKeyForPersonnel(
  req: AuthenticatedRequest,
  coursePermissionId?: string,
  majorGroupHint?: string,
): Promise<string> {
  const hint = str(majorGroupHint);
  if (hint) return hint;
  const courseId = str(coursePermissionId);
  if (!courseId) return '';
  const courses = await listApprovedCoursesForClassification(req);
  const course = courses.find(
    (c) =>
      str(c.id) === courseId ||
      str(c.coursePermissionId) === courseId ||
      str(c.permissionItemId) === courseId,
  );
  return str(course?.vocationalGroupKey || course?.majorGroup);
}

function personnelMajorGroupOk(input: {
  courseGroupKey: string;
  personMajorGroup: string;
  personMajor: string;
}): boolean {
  const courseKey = str(input.courseGroupKey);
  if (!courseKey) return true;
  const personGroup = str(input.personMajorGroup);
  const personMajor = str(input.personMajor);
  const majorOk =
    !personMajor ||
    normalizeMajorToken(courseKey) === normalizeMajorToken(personMajor) ||
    normalizeMajorToken(personGroup) === normalizeMajorToken(personMajor);
  return resolveMajorGroupOk({
    courseGroupKey: courseKey,
    studentGroupKey: personGroup || personMajor,
    majorOk,
  });
}

export async function assertSupervisorAssignmentAllowed(
  req: AuthenticatedRequest,
  input: {
    personnelId: string;
    coursePermissionId: string;
    classMajor: string;
    classMajorGroup?: string;
    excludeOperationalClassId?: string;
    requireComplete?: boolean;
  },
): Promise<{
  personnel: LegacyRosterUser;
  guestFlag: boolean;
  majorWarning?: string;
}> {
  const personnelId = str(input.personnelId);
  if (!personnelId) {
    throw new Error('انتخاب مربی ناظر الزامی است.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  const educational = await listEducationalPersonnel(req);
  const personnel = educational.find(
    (row) => str(row.id) === personnelId && isEducationalMentorSourceRole(str(row.role)),
  );
  if (!personnel) {
    throw new Error('مربی ناظر باید از میان هنرآموز یا استادکار همان هنرستان انتخاب شود.');
  }

  const assignedCount = await countActiveClassificationStaffSlots(
    personnelId,
    input.excludeOperationalClassId,
  );
  if (isClassificationStaffSlotTaken(assignedCount)) {
    throw new Error(classificationStaffSlotBlockedMessage());
  }

  const organMap = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
  const organ = organMap[schoolOrgPath];
  const schoolGender = resolveSchoolGenderFromOrgan(organ);
  const personGender = resolvePersonGenderFromRoster(personnel);
  if (!gendersCompatible(schoolGender, personGender)) {
    throw new Error('جنسیت مربی با نوع هنرستان سازگار نیست.');
  }

  const courseGroupKey = await resolveCourseGroupKeyForPersonnel(
    req,
    input.coursePermissionId,
    input.classMajorGroup || input.classMajor,
  );
  const personMajor = str(personnel.major) || str(personnel.majorGroup);
  const personMajorGroup = str(personnel.majorGroup) || personMajor;
  if (
    !personnelMajorGroupOk({
      courseGroupKey,
      personMajorGroup,
      personMajor,
    })
  ) {
    throw new Error('گروه رشته مربی با گروه رشته مجوز هم‌خوان نیست.');
  }

  const classMajor = normalizeMajorToken(input.classMajor);
  const personMajorToken = normalizeMajorToken(personMajor);
  let majorWarning: string | undefined;
  if (classMajor && personMajorToken && classMajor !== personMajorToken) {
    majorWarning = 'رشته مربی با رشته کلاس متفاوت است.';
  }

  const guestFlag = str(personnel.path) !== schoolOrgPath || Boolean(personnel.guestFlag);

  return { personnel, guestFlag, majorWarning };
}

async function listAssignedClassNamesByPersonnel(
  schoolOrgPath: string,
): Promise<Map<string, string[]>> {
  const path = str(schoolOrgPath);
  if (!path) return new Map();
  const r = await query<{
    class_name: string;
    supervisor_id: string | null;
    workshop_expert_id: string | null;
  }>(
    `SELECT class_name, supervisor_id, workshop_expert_id
     FROM internship.operational_classes
     WHERE school_org_path = $1 AND status NOT IN ('archived', 'deleted')`,
    [path],
  );
  const map = new Map<string, string[]>();
  const push = (personnelId: string, className: string) => {
    const pid = str(personnelId);
    if (!pid) return;
    const list = map.get(pid) || [];
    list.push(className);
    map.set(pid, list);
  };
  for (const row of r.rows) {
    const className = str(row.class_name) || 'کلاس بدون نام';
    push(str(row.supervisor_id), className);
    push(str(row.workshop_expert_id), className);
  }
  return map;
}

export async function enrichEducationalPersonnelForApi(
  req: AuthenticatedRequest,
  coursePermissionId?: string,
  majorGroupHint?: string,
): Promise<Array<Record<string, unknown>>> {
  const schoolOrgPath = activeSchoolOrgPath(req);
  const rows = await listEducationalPersonnel(req);
  const educational = rows.filter((row) => isEducationalMentorSourceRole(str(row.role)));
  const personIds = educational.map((row) => str(row.id)).filter(Boolean);
  const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(personIds);
  const classNamesByPerson = await listAssignedClassNamesByPersonnel(schoolOrgPath);
  const courseGroupKey = await resolveCourseGroupKeyForPersonnel(
    req,
    coursePermissionId,
    majorGroupHint,
  );

  const assignedCounts = await Promise.all(
    personIds.map(async (pid) => [pid, await countActiveClassificationStaffSlots(pid)] as const),
  );
  const assignedByPerson = new Map(assignedCounts);

  const groupKeys = educational
    .flatMap((row) => [str(row.majorGroup), str(row.major), str(row.professionalGroupKey)])
    .concat([courseGroupKey])
    .filter(Boolean);
  const groupLabels = await getProfessionalGroupLabelsByKeys([...new Set(groupKeys)]);

  return educational.map((row) => {
    const personnelId = str(row.id);
    const role = str(row.role) === 'workshop_expert' ? 'workshop_expert' : 'supervisor';
    const brief = briefs.get(personnelId);
    const assignedCount = assignedByPerson.get(personnelId) ?? 0;
    const guestFlag = str(row.path) !== schoolOrgPath || Boolean(row.guestFlag);
    const slotTaken = isClassificationStaffSlotTaken(assignedCount);
    const assignedClassNames = classNamesByPerson.get(personnelId) || [];
    const personMajor = str(row.major) || str(row.majorGroup);
    const personMajorGroup = str(row.majorGroup) || str(row.professionalGroupKey) || personMajor;
    const majorGroupOk = personnelMajorGroupOk({
      courseGroupKey,
      personMajorGroup,
      personMajor,
    });
    let ineligibilityReason = '';
    if (slotTaken) ineligibilityReason = 'قبلاً به یک کلاس فعال کارورزی تخصیص یافته است';
    else if (!majorGroupOk) ineligibilityReason = 'گروه رشته با مجوز هم‌خوان نیست';
    const selectable = majorGroupOk && !slotTaken;
    const sourceRole = educationalSourceRoleKey(role);
    const majorGroupLabel =
      str(groupLabels[personMajorGroup]) ||
      str(groupLabels[personMajor]) ||
      personMajorGroup ||
      '—';
    return {
      personnelId,
      id: personnelId,
      displayName: str(brief?.displayName) || str(row.name) || personnelId,
      fullName: str(brief?.displayName) || str(row.name) || personnelId,
      nationalId: str(brief?.nationalCode) || str(row.nationalId) || str(row.natCode),
      nationalCode: str(brief?.nationalCode) || str(row.nationalId) || str(row.natCode),
      major: personMajor,
      majorLabel: personMajor || '—',
      majorGroup: personMajorGroup,
      majorGroupLabel,
      role,
      personnelRole: role,
      sourceRole,
      personnelPosition: educationalPositionLabel(role),
      workflowRole: role === 'workshop_expert' ? WORKSHOP_EXPERT_ROLE : INTERNAL_MENTOR_ROLE,
      guestFlag,
      internshipGuestActive: Boolean(row.internshipGuestActive) || guestFlag,
      internshipGuestMembershipId: str(row.internshipGuestMembershipId),
      guestOriginSchool: str(row.guestOriginSchool),
      guestOriginProvince: str(row.guestOriginProvince),
      guestOriginRegion: str(row.guestOriginRegion),
      guestHostSchool: str(row.guestHostSchool),
      guestHostProvince: str(row.guestHostProvince),
      guestHostRegion: str(row.guestHostRegion),
      hrmBacked: row.hrmBacked !== false,
      managerGrantActive: Boolean(row.managerGrantActive),
      alreadyAssignedInCourse: slotTaken,
      assignedClassCount: Math.max(assignedCount, assignedClassNames.length),
      assignedClassNames,
      classificationSlotTaken: slotTaken,
      majorGroupOk,
      selectable,
      ineligibilityReason,
    };
  });
}

export async function assertWorkshopExpertAssignmentAllowed(
  req: AuthenticatedRequest,
  input: {
    personnelId: string;
    excludeOperationalClassId?: string;
  },
): Promise<{
  personnel: LegacyRosterUser;
  guestFlag: boolean;
}> {
  const personnelId = str(input.personnelId);
  if (!personnelId) {
    throw new Error('شناسه کارشناس کارگاه نامعتبر است.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  const educational = await listEducationalPersonnel(req);
  const personnel = educational.find((row) => {
    const role = str(row.role);
    return str(row.id) === personnelId && isEducationalMentorSourceRole(role);
  });
  if (!personnel) {
    throw new Error('کارشناس کارگاه باید از پرسنل آموزشی (استادکار/هنرآموز) انتخاب شود.');
  }

  const assignedCount = await countActiveClassificationStaffSlots(
    personnelId,
    input.excludeOperationalClassId,
  );
  if (isClassificationStaffSlotTaken(assignedCount)) {
    throw new Error(classificationStaffSlotBlockedMessage());
  }

  const guestFlag = str(personnel.path) !== schoolOrgPath || Boolean(personnel.guestFlag);
  return { personnel, guestFlag };
}

export async function enrichAdministrativePersonnelForApi(
  req: AuthenticatedRequest,
  schoolOrgPathHint?: string,
): Promise<Array<Record<string, unknown>>> {
  const { listAdministrativePersonnelFromHrm } = await import('./hrmAdministrativePersonnel.js');
  return listAdministrativePersonnelFromHrm(req, schoolOrgPathHint);
}
