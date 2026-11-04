import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchInternshipSchoolStaffProfilesAtOrgan,
  fetchProfilesAtOrgan,
  fetchStudentProfilesAtOrgan,
  type BaseEntityProfileRow,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  orgPathFromRoleNotation,
  profileOrPathMatchesSchool,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import { isInternshipPermitGradeKey } from '../integrations/meduSida/schoolCapacity.js';
import { applyMajorCatalogToStudentProfiles } from './studentProfileCatalog.js';
import {
  isInternshipRosterEligibleUproMeta,
  parseStudentProfileMeta,
  resolveInternshipAcademicYearKey,
} from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type LegacyRosterUser = Record<string, unknown>;

/** فقط پایه‌های مجاز کارورزی (۱۱ و ۱۲) — کادر مدرسه فیلتر نمی‌شود. */
export function isInternshipRosterStudentRow(row: LegacyRosterUser): boolean {
  if (str(row.role) !== 'student') return true;
  return isInternshipPermitGradeKey(str(row.grade));
}

/** پروفایل UPRO واجدشرایط فهرست: meta[سال].status=1 و پایه ۱۱/۱۲ */
export function isInternshipRosterEligibleStudentProfile(
  profile: { meta?: Record<string, unknown> | null },
): boolean {
  const meta =
    profile.meta && typeof profile.meta === 'object' && !Array.isArray(profile.meta)
      ? (profile.meta as Record<string, unknown>)
      : null;
  return isInternshipRosterEligibleUproMeta(meta, resolveInternshipAcademicYearKey(), isInternshipPermitGradeKey);
}

function activeSchoolOrgPath(req: AuthenticatedRequest): string {
  const fromRole = req.user?.role?.orgPath;
  if (Array.isArray(fromRole) && fromRole[0]) return normalizeOrgPath(fromRole[0]);
  return normalizeOrgPath(orgPathFromRoleNotation(str(req.user?.activeRole)));
}

function metaField(meta: Record<string, unknown> | null | undefined, key: string): unknown {
  if (!meta || typeof meta !== 'object') return undefined;
  const year = resolveInternshipAcademicYearKey();
  const scoped = meta[year];
  if (scoped && typeof scoped === 'object' && key in (scoped as Record<string, unknown>)) {
    return (scoped as Record<string, unknown>)[key];
  }
  return meta[key];
}

async function finalizeStudentRosterProfiles(roster: LegacyRosterUser[]): Promise<LegacyRosterUser[]> {
  const studentRows = roster.filter((row) => row.role === 'student');
  if (!studentRows.length) return roster;
  const enrichedStudents = await applyMajorCatalogToStudentProfiles(studentRows);
  const enrichedById = new Map(enrichedStudents.map((row) => [str(row.id), row]));
  return roster.map((row) => {
    if (row.role !== 'student') return row;
    return enrichedById.get(str(row.id)) || row;
  });
}

export function isSchoolLevelStaffSession(req: AuthenticatedRequest): boolean {
  return req.user?.role?.level === 'school';
}

async function annotateOriginExportedGuests(
  schoolOrgPath: string,
  roster: LegacyRosterUser[],
): Promise<LegacyRosterUser[]> {
  try {
    const { listActiveGuestMembershipsForOrigin } = await import('./guestStudentMembershipsRepo.js');
    const { guestMembershipRosterFlags } = await import('./guestStudentService.js');
    const exported = await listActiveGuestMembershipsForOrigin(schoolOrgPath);
    if (!exported.length) return roster;
    const byStudent = new Map(exported.map((row) => [str(row.student_user_id), row]));
    const hostHere = normalizeOrgPath(schoolOrgPath);
    return roster.map((user) => {
      if (str(user.role) !== 'student') return user;
      const membership = byStudent.get(str(user.id));
      if (!membership) return user;
      if (normalizeOrgPath(membership.host_school_org_path) === hostHere) return user;
      return { ...user, ...guestMembershipRosterFlags(membership, 'origin') };
    });
  } catch (err) {
    console.error('[schoolRoster] annotateOriginExportedGuests failed:', err);
    return roster;
  }
}

async function mergeGuestStudents(
  schoolOrgPath: string,
  roster: LegacyRosterUser[],
): Promise<LegacyRosterUser[]> {
  try {
    const { listHostedGuestStudentsAsRoster } = await import('./guestStudentService.js');
    const guests = await listHostedGuestStudentsAsRoster(
      {} as AuthenticatedRequest,
      schoolOrgPath,
    );
    if (!guests.length) return roster;
    const rosterKey = (user: LegacyRosterUser) => `${str(user.role)}:${str(user.id)}`;
    const byKey = new Map(roster.map((u) => [rosterKey(u), u]));
    for (const guest of guests) {
      const key = rosterKey(guest);
      const existing = byKey.get(key);
      if (existing) {
        byKey.set(key, { ...existing, ...guest });
      } else {
        byKey.set(key, guest);
      }
    }
    return [...byKey.values()];
  } catch (err) {
    console.error('[schoolRoster] mergeGuestStudents failed:', err);
    return roster;
  }
}

async function mergeLocationRegistrationStudents(
  schoolOrgPath: string,
  roster: LegacyRosterUser[],
): Promise<LegacyRosterUser[]> {
  const r = await query<{
    student_user_id: string;
    student_name: string;
    school: string;
    province: string;
    region: string;
    form_data: Record<string, unknown> | null;
  }>(
    `SELECT DISTINCT student_user_id, student_name, school, province, region, form_data
     FROM internship.location_registrations
     WHERE school_org_path = $1
       AND LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'`,
    [schoolOrgPath],
  );

  const rosterKey = (user: LegacyRosterUser) => `${str(user.role)}:${str(user.id)}`;
  const byKey = new Map(roster.map((u) => [rosterKey(u), u]));
  for (const row of r.rows) {
    const id = str(row.student_user_id);
    const studentKey = `student:${id}`;
    if (!id || byKey.has(studentKey)) continue;
    const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
    const fdMeta = fd as Record<string, unknown>;
    // فقط اگر form_data مثل UPRO سال‌فعال + پایه ۱۱/۱۲ داشته باشد
    if (!isInternshipRosterEligibleUproMeta(fdMeta, resolveInternshipAcademicYearKey(), isInternshipPermitGradeKey)) {
      continue;
    }
    const parsedMeta = parseStudentProfileMeta(fdMeta);
    const majorCode = parsedMeta.majorCode;
    byKey.set(studentKey, {
      id,
      role: 'student',
      name: str(row.student_name) || id,
      school: str(row.school) || '',
      province: str(row.province) || '',
      region: str(row.region) || '',
      path: schoolOrgPath,
      grade: parsedMeta.grade,
      major: majorCode,
      majorCode,
      course: 'during_year',
      hasInternshipCourseSelection: true,
    });
  }
  return [...byKey.values()];
}

function internshipStaffRoleFromBranch(branch: string): string | null {
  const b = str(branch);
  if (b === 'apps.internship.roles.supervisor') return 'supervisor';
  if (b === 'apps.internship.roles.workshop-expert') return 'workshop_expert';
  return null;
}

async function buildAdministrativeRosterFromProfiles(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  orRandId: string,
  organ: Record<string, unknown> | undefined,
): Promise<LegacyRosterUser[]> {
  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
  const namePaths = [schoolOrgPath, regionPath, provincePath].filter(Boolean);
  const organNames = await fetchOrganNamesByPathsMap(req, namePaths);

  const schoolName = str(organNames[schoolOrgPath] || organ?.name);
  const regionName = regionPath ? str(organNames[regionPath]) : '';
  const provinceName = provincePath ? str(organNames[provincePath]) : '';

  const profiles = await fetchProfilesAtOrgan(req, orRandId, 'roles.admin');
  const filtered = profiles.filter((p) => profileOrPathMatchesSchool(p.orPath, schoolOrgPath));
  if (filtered.length === 0) return [];

  const personIds = [...new Set(filtered.map((p) => str(p.prRandId)).filter(Boolean))];
  const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(personIds);

  return filtered
    .map((profile) => {
      const personId = str(profile.prRandId);
      const brief = briefs.get(personId);
      const meta = (profile.meta && typeof profile.meta === 'object' ? profile.meta : {}) as Record<
        string,
        unknown
      >;
      const positionRaw =
        metaField(meta, 'position') ??
        metaField(meta, 'administrativePosition') ??
        metaField(meta, 'personnelPosition');
      const displayName = str(brief?.displayName) || personId;
      const nationalId = str(brief?.nationalCode);

      return {
        id: personId,
        role: 'manager',
        name: displayName,
        nationalId,
        natCode: nationalId,
        personnelCode: nationalId || personId,
        school: schoolName,
        province: provinceName,
        region: regionName,
        path: schoolOrgPath,
        provincePath,
        regionPath,
        administrativePosition: str(positionRaw) || 'عامل اداری',
        personnelPosition: str(
          metaField(meta, 'personnelPosition') ?? metaField(meta, 'administrativePosition') ?? positionRaw,
        ),
      };
    })
    .filter(Boolean)
    .reduce<LegacyRosterUser[]>((acc, row) => {
      if (!acc.some((item) => String(item.id) === String(row.id))) acc.push(row);
      return acc;
    }, []);
}

async function buildStaffRosterFromProfiles(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  orRandId: string,
  organ: Record<string, unknown> | undefined,
): Promise<LegacyRosterUser[]> {
  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
  const namePaths = [schoolOrgPath, regionPath, provincePath].filter(Boolean);
  const organNames = await fetchOrganNamesByPathsMap(req, namePaths);

  const schoolName = str(organNames[schoolOrgPath] || organ?.name);
  const regionName = regionPath ? str(organNames[regionPath]) : '';
  const provinceName = provincePath ? str(organNames[provincePath]) : '';

  const profiles = await fetchInternshipSchoolStaffProfilesAtOrgan(req, orRandId);
  const filtered = profiles.filter((p) => profileOrPathMatchesSchool(p.orPath, schoolOrgPath));
  if (filtered.length === 0) return [];

  const personIds = [...new Set(filtered.map((p) => str(p.prRandId)).filter(Boolean))];
  const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(personIds);

  return filtered
    .map((profile) => {
      const role = internshipStaffRoleFromBranch(str(profile.branch));
      if (!role) return null;

      const personId = str(profile.prRandId);
      const brief = briefs.get(personId);
      const meta = (profile.meta && typeof profile.meta === 'object' ? profile.meta : {}) as Record<
        string,
        unknown
      >;
      const majorRaw = metaField(meta, 'major') ?? metaField(meta, 'majorTitle');
      const majorGroupRaw = metaField(meta, 'majorGroup') ?? majorRaw;
      const displayName = str(brief?.displayName) || personId;
      const nationalId = str(brief?.nationalCode);

      return {
        id: personId,
        role,
        name: displayName,
        nationalId,
        natCode: nationalId,
        school: schoolName,
        province: provinceName,
        region: regionName,
        path: schoolOrgPath,
        provincePath,
        regionPath,
        major: str(majorRaw),
        majorGroup: str(majorGroupRaw),
      };
    })
    .filter(Boolean) as LegacyRosterUser[];
}

export async function listSchoolRosterUsers(req: AuthenticatedRequest): Promise<LegacyRosterUser[]> {
  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) {
    return [];
  }

  const organDetails = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
  const organ = organDetails[schoolOrgPath] || organDetails[normalizeOrgPath(schoolOrgPath)];
  const orRandId = str(organ?.randId ?? organ?.rand_id);

  let roster: LegacyRosterUser[] = [];
  if (orRandId) {
    const students = await buildRosterFromProfiles(req, schoolOrgPath, orRandId, organ);
    const staff = await buildStaffRosterFromProfiles(req, schoolOrgPath, orRandId, organ);
    const adminStaff = await buildAdministrativeRosterFromProfiles(req, schoolOrgPath, orRandId, organ);
    const byKey = new Map<string, LegacyRosterUser>();
    for (const user of [...students, ...staff, ...adminStaff]) {
      byKey.set(`${String(user.role)}:${String(user.id)}`, user);
    }
    roster = [...byKey.values()];
  }
  roster = await mergeLocationRegistrationStudents(schoolOrgPath, roster);
  roster = await mergeGuestStudents(schoolOrgPath, roster);
  roster = await annotateOriginExportedGuests(schoolOrgPath, roster);
  const finalized = await finalizeStudentRosterProfiles(roster);
  // SoT فهرست هنرجو: فقط پایه ۱۱/۱۲ (هم‌تراز مجوز سیدا و کلاس‌بندی)
  return finalized.filter(isInternshipRosterStudentRow);
}

function legacyStudentFromProfileRow(
  profile: BaseEntityProfileRow,
  context: {
    personId: string;
    brief?: { displayName?: string; nationalCode?: string };
    schoolOrgPath: string;
    provincePath: string;
    regionPath: string;
    schoolName: string;
    regionName: string;
    provinceName: string;
  },
): LegacyRosterUser {
  const meta = (profile.meta && typeof profile.meta === 'object' ? profile.meta : {}) as Record<
    string,
    unknown
  >;
  const parsedMeta = parseStudentProfileMeta(meta);
  const majorCode = parsedMeta.majorCode || str(metaField(meta, 'majorTitle'));
  const majorTitle = str(metaField(meta, 'majorTitle'));
  const majorRaw = majorCode || majorTitle;
  const majorGroupRaw = metaField(meta, 'majorGroup') ?? metaField(meta, 'vocationalGroupKey');
  const displayName = str(context.brief?.displayName) || context.personId;
  const nationalId = str(context.brief?.nationalCode);
  const gradeValue = parsedMeta.grade;

  return {
    id: context.personId,
    role: 'student',
    name: displayName,
    nationalId,
    natCode: nationalId,
    studentCode: nationalId ? nationalId.slice(-8) : context.personId.slice(-8),
    school: context.schoolName,
    province: context.provinceName,
    region: context.regionName,
    path: context.schoolOrgPath,
    provincePath: context.provincePath,
    regionPath: context.regionPath,
    grade: gradeValue,
    major: str(majorRaw),
    majorCode,
    majorTitle,
    majorGroup: str(majorGroupRaw),
    course: 'during_year',
    hasInternshipCourseSelection: true,
  };
}

async function mapStudentProfilesToRoster(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  orRandId: string,
  organ: Record<string, unknown> | undefined,
  profiles: BaseEntityProfileRow[],
): Promise<LegacyRosterUser[]> {
  if (profiles.length === 0) return [];

  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';
  const namePaths = [schoolOrgPath, regionPath, provincePath].filter(Boolean);
  const organNames = await fetchOrganNamesByPathsMap(req, namePaths);

  const schoolName = str(organNames[schoolOrgPath] || organ?.name);
  const regionName = regionPath ? str(organNames[regionPath]) : '';
  const provinceName = provincePath ? str(organNames[provincePath]) : '';

  const personIds = [...new Set(profiles.map((p) => str(p.prRandId)).filter(Boolean))];
  const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds(personIds);

  return profiles.map((profile) => {
    const personId = str(profile.prRandId);
    return legacyStudentFromProfileRow(profile, {
      personId,
      brief: briefs.get(personId),
      schoolOrgPath,
      provincePath,
      regionPath,
      schoolName,
      regionName,
      provinceName,
    });
  });
}

async function buildRosterFromProfiles(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  orRandId: string,
  organ: Record<string, unknown> | undefined,
): Promise<LegacyRosterUser[]> {
  const profiles = await fetchStudentProfilesAtOrgan(req, orRandId);
  const filtered = profiles.filter(
    (p) =>
      profileOrPathMatchesSchool(p.orPath, schoolOrgPath) &&
      isInternshipRosterEligibleStudentProfile(p),
  );
  if (filtered.length === 0) return [];
  return mapStudentProfilesToRoster(req, schoolOrgPath, orRandId, organ, filtered);
}

/** پروفایل هنرجوی لاگین‌شده — همان فیلدهای فهرست مدرسه (رشته، پایه، کد هنرجو، …) */
export async function getStudentSelfProfile(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser | null> {
  const profile = await loadStudentSelfProfile(req);
  return attachGuestFlagsToStudentProfile(profile);
}

async function attachGuestFlagsToStudentProfile(
  profile: LegacyRosterUser | null,
): Promise<LegacyRosterUser | null> {
  if (!profile) return null;
  try {
    const { findActiveGuestMembershipForStudent, guestMembershipRosterFlags } = await import(
      './guestStudentService.js'
    );
    const membership = await findActiveGuestMembershipForStudent(str(profile.id));
    if (!membership) return profile;
    return { ...profile, ...guestMembershipRosterFlags(membership, 'host') };
  } catch (err) {
    console.error('[schoolRoster] attachGuestFlagsToStudentProfile failed:', err);
    return profile;
  }
}

async function loadStudentSelfProfile(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser | null> {
  const personId = str(req.user?.id);
  if (!personId) return null;

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) {
    const fallback = await buildFallbackStudentProfile(req, personId);
    if (!fallback) return null;
    const [enriched] = await applyMajorCatalogToStudentProfiles([fallback]);
    return enriched || fallback;
  }

  const organDetails = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
  const organ = organDetails[schoolOrgPath] || organDetails[normalizeOrgPath(schoolOrgPath)];
  const orRandId = str(organ?.randId ?? organ?.rand_id);

  if (orRandId) {
    const profiles = await fetchStudentProfilesAtOrgan(req, orRandId);
    const ownProfile = profiles.find((p) => str(p.prRandId) === personId);
    if (ownProfile) {
      const ownRows = await mapStudentProfilesToRoster(req, schoolOrgPath, orRandId, organ, [
        ownProfile,
      ]);
      if (ownRows[0]) {
        const [enriched] = await applyMajorCatalogToStudentProfiles([ownRows[0]]);
        return enriched || ownRows[0];
      }
    }

    const roster = await buildRosterFromProfiles(req, schoolOrgPath, orRandId, organ);
    const hit = roster.find((u) => str(u.id) === personId);
    if (hit) {
      const [enriched] = await applyMajorCatalogToStudentProfiles([hit]);
      return enriched || hit;
    }
  }

  const fallback = await buildFallbackStudentProfile(req, personId, schoolOrgPath, organ);
  if (!fallback) return null;
  const [enriched] = await applyMajorCatalogToStudentProfiles([fallback]);
  return enriched || fallback;
}

async function buildFallbackStudentProfile(
  req: AuthenticatedRequest,
  personId: string,
  schoolOrgPath?: string,
  organ?: Record<string, unknown>,
): Promise<LegacyRosterUser | null> {
  const briefs = await getBaseEntityInternalClient().fetchPersonBriefsByRandIds([personId]);
  const brief = briefs.get(personId);
  if (!brief && !schoolOrgPath) return null;

  const nationalId = str(brief?.nationalCode);
  const provincePath = schoolOrgPath ? provincePathFromOrgPath(schoolOrgPath) || '' : '';
  const regionPath = schoolOrgPath ? regionPathFromOrgPath(schoolOrgPath) || '' : '';
  let schoolName = '';
  let regionName = '';
  let provinceName = '';

  if (schoolOrgPath) {
    const namePaths = [schoolOrgPath, regionPath, provincePath].filter(Boolean);
    const organNames = await fetchOrganNamesByPathsMap(req, namePaths);
    schoolName = str(organNames[schoolOrgPath] || organ?.name);
    regionName = regionPath ? str(organNames[regionPath]) : '';
    provinceName = provincePath ? str(organNames[provincePath]) : '';
  }

  const orRandId = str(organ?.randId ?? organ?.rand_id);
  if (schoolOrgPath && orRandId) {
    const profiles = await fetchStudentProfilesAtOrgan(req, orRandId);
    const ownProfile = profiles.find((p) => str(p.prRandId) === personId);
    if (ownProfile) {
      const ownRows = await mapStudentProfilesToRoster(req, schoolOrgPath, orRandId, organ, [
        ownProfile,
      ]);
      if (ownRows[0]) return ownRows[0];
    }
  }

  return {
    id: personId,
    role: 'student',
    name: str(brief?.displayName) || personId,
    nationalId,
    natCode: nationalId,
    studentCode: nationalId ? nationalId.slice(-8) : personId.slice(-8),
    school: schoolName,
    province: provinceName,
    region: regionName,
    path: schoolOrgPath || '',
    provincePath,
    regionPath,
    grade: null,
    major: '',
    course: 'during_year',
    hasInternshipCourseSelection: true,
  };
}

/** عوامل اداری مدرسه — کادر UPRO + تفکیک پس از HRM (اداری) + اعطای مدیر */
export async function listAdministrativePersonnel(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const { listAdministrativeCadreAsRoster } = await import('./schoolCadreRoster.js');
  const own = await listAdministrativeCadreAsRoster(req);
  const { listHostedManagerGrantsAsAdminApi } = await import('./managerGrantService.js');
  const grants = await listHostedManagerGrantsAsAdminApi(req);
  const ownIds = new Set(own.map((row) => str(row.id)));
  const extra = grants
    .filter((row) => !ownIds.has(str(row.id)))
    .map((row) => ({ ...row, hrmBacked: true, managerGrantActive: true }));
  return [...own, ...extra];
}

/** پرسنل آموزشی (هنرآموز/استادکار) — کادر UPRO + تفکیک پس از HRM (آموزشی) */
export async function listEducationalPersonnel(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const { listEducationalCadreAsRoster } = await import('./schoolCadreRoster.js');
  const own = await listEducationalCadreAsRoster(req);
  const { listHostedGuestTeachersAsRoster } = await import('./guestTeacherService.js');
  const guests = await listHostedGuestTeachersAsRoster(req);
  const { listHostedManagerGrantsAsEducationalRoster } = await import('./managerGrantService.js');
  const grants = await listHostedManagerGrantsAsEducationalRoster(req);
  const ownIds = new Set(own.map((row) => str(row.id)));
  const guestRows = guests.filter((row) => !ownIds.has(str(row.id)));
  const seen = new Set([...ownIds, ...guestRows.map((row) => str(row.id))]);
  return [...own, ...guestRows, ...grants.filter((row) => !seen.has(str(row.id)))];
}

/** سرپرستان کارگاه (workshop-expert) ثبت‌شده در سامانه کارورزی مدرسه */
export async function listWorkshopExpertPersonnel(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const rows = await listEducationalPersonnel(req);
  return rows.filter((row) => row.role === 'workshop_expert');
}

export { activeSchoolOrgPath };
