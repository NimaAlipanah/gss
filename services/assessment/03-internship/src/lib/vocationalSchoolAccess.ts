import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  filterInternshipAdminRolesInList,
  filterInternshipStudentRolesInList,
  filterVocationalSchoolScopedRoles as filterRoles,
  isGeneralAdminRoleNotation,
  isGeneralStudentRoleNotation,
  mergeRecoveredInternshipPrincipalRoles,
  resolveInternshipAccessDenial,
  resolveInternshipOrganSida2CriteriaFromEnv,
  VOCATIONAL_STAGETYPE_IDS,
  VocationalPathCache,
} from './vocational/index.js';
import { wrapVocationalResolverWithRedis } from './redisBeLookupCache.js';
import { internshipUproPrincipalAcademicYears } from './internshipUproPrincipalYear.js';

function internshipEligibleStudentGrades(): number[] {
  const parsed = String(process.env.INTERNSHIP_ELIGIBLE_STUDENT_GRADES ?? '11,12')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : [11, 12];
}

const organSida2PathCache = new VocationalPathCache({ ttlMs: 5 * 60 * 1000 });

const resolveOrganSida2ScopedPaths = organSida2PathCache.wrap(
  wrapVocationalResolverWithRedis(
    getBaseEntityInternalClient().asOrganSida2ScopePathResolver(resolveInternshipOrganSida2CriteriaFromEnv()),
  ),
);

/** roles.admin@ / roles.student@ — نوع مدرسه از BE organ-sida2-scope (داینامیک) */
export async function filterInternshipRolesForVocationalSchools(roles: string[]): Promise<string[]> {
  return filterRoles(roles, resolveOrganSida2ScopedPaths);
}

export async function filterInternshipStudentRolesForPerson(
  personId: string,
  rolesAfterPrincipal: string[],
): Promise<string[]> {
  const id = String(personId || '').trim();
  if (!id) return rolesAfterPrincipal;

  try {
    return await getBaseEntityInternalClient().filterInternshipStudentRolesForPerson(id, rolesAfterPrincipal);
  } catch (err) {
    console.error('filterInternshipStudentRolesForPerson failed:', err);
    return filterInternshipStudentRolesInList(rolesAfterPrincipal, new Set());
  }
}

export async function filterInternshipSchoolPrincipalRolesForPerson(
  personId: string,
  rolesAfterVocational: string[],
  academicYears: string | string[] = internshipUproPrincipalAcademicYears(),
): Promise<string[]> {
  const id = String(personId || '').trim();
  if (!id) {
    return filterInternshipAdminRolesInList(rolesAfterVocational, new Set());
  }

  const years = (Array.isArray(academicYears) ? academicYears : [academicYears]).filter((y) =>
    /^\d{4}$/.test(String(y).trim()),
  );
  if (!years.length) {
    return filterInternshipAdminRolesInList(rolesAfterVocational, new Set());
  }

  try {
    const union = new Set<string>();
    for (const academicYear of years) {
      const part = await getBaseEntityInternalClient().filterInternshipSchoolPrincipalRolesForPerson(
        id,
        rolesAfterVocational,
        academicYear,
      );
      for (const r of part) union.add(r);
    }
    return rolesAfterVocational.filter((r) => union.has(r) || !isGeneralAdminRoleNotation(r));
  } catch (err) {
    console.error('filterInternshipSchoolPrincipalRolesForPerson failed:', err);
    return filterInternshipAdminRolesInList(rolesAfterVocational, new Set());
  }
}

function internshipPrincipalFindRolesScope(academicYear: string): Record<string, unknown> {
  return {
    academicYear,
    branch: 'roles.admin',
    meta: [{ field: 'status', op: 'eq', value: 1 }],
    organ: {
      sida2: [{ field: 'stagetype_id', op: 'in', value: [...VOCATIONAL_STAGETYPE_IDS] }],
    },
  };
}

function internshipStudentFindRolesScope(academicYear: string): Record<string, unknown> {
  return {
    academicYear,
    branch: 'roles.student',
    meta: [{ field: 'grade', op: 'in', value: internshipEligibleStudentGrades() }],
    organ: {
      sida2: [{ field: 'stagetype_id', op: 'in', value: [...VOCATIONAL_STAGETYPE_IDS] }],
    },
  };
}

/** نقش‌های roles.student@ هنرستان واجد (پایه ۱۱/۱۲ سال جاری) — مستقل از هدر Gateway */
export async function findInternshipEligibleStudentRolesForPerson(
  personId: string,
  academicYears: string | string[] = internshipUproPrincipalAcademicYears(),
): Promise<string[]> {
  const id = String(personId || '').trim();
  if (!id) return [];
  const years = (Array.isArray(academicYears) ? academicYears : [academicYears]).filter((y) =>
    /^\d{4}$/.test(String(y).trim()),
  );

  try {
    const found = new Set<string>();
    for (const academicYear of years) {
      const roles = await getBaseEntityInternalClient().findRolesMatchingStudentProfileScope(
        id,
        internshipStudentFindRolesScope(academicYear),
      );
      for (const r of roles.filter(isGeneralStudentRoleNotation)) found.add(r);
    }
    return [...found];
  } catch (err) {
    console.error('findInternshipEligibleStudentRolesForPerson failed:', err);
    return [];
  }
}

/** نقش‌های roles.admin@ هنرستان با meta[سال].status=1 برای این شخص — مستقل از هدر Gateway */
export async function findInternshipEligiblePrincipalRolesForPerson(
  personId: string,
  academicYears: string | string[] = internshipUproPrincipalAcademicYears(),
): Promise<string[]> {
  const id = String(personId || '').trim();
  if (!id) return [];
  const years = (Array.isArray(academicYears) ? academicYears : [academicYears]).filter((y) =>
    /^\d{4}$/.test(String(y).trim()),
  );

  try {
    const found = new Set<string>();
    for (const academicYear of years) {
      const roles = await getBaseEntityInternalClient().findRolesMatchingStudentProfileScope(
        id,
        internshipPrincipalFindRolesScope(academicYear),
      );
      for (const r of roles.filter(isGeneralAdminRoleNotation)) found.add(r);
    }
    return [...found];
  } catch (err) {
    console.error('findInternshipEligiblePrincipalRolesForPerson failed:', err);
    return [];
  }
}

/**
 * اگر هدر فقط مدرسهٔ غیرواجد را فرستاده ولی UPRO مدرسهٔ واجد دارد، admin واجد را جایگزین می‌کند.
 * fail-closed: خطای lookup یا نبود نقش واجد → همان afterPrincipal (بعداً 403).
 */
export async function recoverInternshipPrincipalRolesFromUproIfNeeded(
  personId: string,
  afterVocational: string[],
  afterPrincipal: string[],
): Promise<string[]> {
  if (
    !afterVocational.some(isGeneralAdminRoleNotation) ||
    afterPrincipal.some(isGeneralAdminRoleNotation)
  ) {
    return afterPrincipal;
  }

  const eligible = await findInternshipEligiblePrincipalRolesForPerson(personId);
  return mergeRecoveredInternshipPrincipalRoles(afterVocational, afterPrincipal, eligible);
}

export async function filterInternshipRolesForAccess(
  personId: string,
  roles: string[],
): Promise<string[]> {
  const result = await resolveInternshipEffectiveSessionAccess({
    personId,
    rolesBefore: roles,
    activeRoleHeader: null,
  });
  return result.roles;
}

export type InternshipEffectiveSessionAccess = {
  roles: string[];
  activeRole: string | null;
  denial: ReturnType<typeof resolveInternshipAccessDenial>;
};

/** همان منطق middleware — برای endpoint سشن و تست */
export async function resolveInternshipEffectiveSessionAccess(input: {
  personId: string;
  rolesBefore: string[];
  activeRoleHeader?: string | null;
}): Promise<InternshipEffectiveSessionAccess> {
  const before = [...input.rolesBefore];
  const personId = String(input.personId || '').trim();

  if (!before.length) {
    return { roles: [], activeRole: null, denial: { deny: false } };
  }

  const afterVocational = await filterInternshipRolesForVocationalSchools(before);
  const afterPrincipalRaw = await filterInternshipSchoolPrincipalRolesForPerson(personId, afterVocational);
  const afterPrincipal = await recoverInternshipPrincipalRolesFromUproIfNeeded(
    personId,
    afterVocational,
    afterPrincipalRaw,
  );
  const after = await filterInternshipStudentRolesForPerson(personId, afterPrincipal);
  const denial = resolveInternshipAccessDenial(before, afterVocational, afterPrincipal, after);

  const active = String(input.activeRoleHeader ?? '').trim();
  const nextActive = active && after.includes(active) ? active : after[0] ?? null;

  return { roles: after, activeRole: nextActive, denial };
}

export { resolveInternshipAccessDenial, shouldDenyInternshipAfterVocationalFilter } from './vocational/index.js';
export {
  INTERNSHIP_VOCATIONAL_DENIED_MESSAGE,
  INTERNSHIP_STUDENT_ELIGIBILITY_DENIED_MESSAGE,
  INTERNSHIP_PRINCIPAL_UPRO_DENIED_MESSAGE,
} from './vocational/index.js';
