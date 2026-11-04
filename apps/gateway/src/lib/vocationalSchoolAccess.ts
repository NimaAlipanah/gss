import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  filterInternshipStudentRolesInList,
  filterVocationalSchoolScopedRoles as filterRoles,
  resolveInternshipAccessDenial,
  resolveInternshipOrganSida2CriteriaFromEnv,
  VocationalPathCache,
} from './vocational/index.js';
const organSida2PathCache = new VocationalPathCache({ ttlMs: 5 * 60 * 1000 });

const resolveOrganSida2ScopedPaths = organSida2PathCache.wrap(
  getBaseEntityInternalClient().asOrganSida2ScopePathResolver(resolveInternshipOrganSida2CriteriaFromEnv()),
);

/** roles.admin@ / roles.student@ — نوع مدرسه از BE organ-sida2-scope (داینامیک) */
export async function filterInternshipRolesForVocationalSchools(roles: string[]): Promise<string[]> {
  return filterRoles(roles, resolveOrganSida2ScopedPaths);
}

export async function filterInternshipStudentRolesForPerson(
  personId: string,
  rolesAfterVocational: string[],
): Promise<string[]> {
  const id = String(personId || '').trim();
  if (!id) return rolesAfterVocational;

  try {
    return await getBaseEntityInternalClient().filterInternshipStudentRolesForPerson(id, rolesAfterVocational);
  } catch (err) {
    console.error('filterInternshipStudentRolesForPerson failed:', err);
    return filterInternshipStudentRolesInList(rolesAfterVocational, new Set());
  }
}

export async function filterInternshipRolesForAccess(
  personId: string,
  roles: string[],
): Promise<string[]> {
  const afterVocational = await filterInternshipRolesForVocationalSchools(roles);
  return filterInternshipStudentRolesForPerson(personId, afterVocational);
}

export { resolveInternshipAccessDenial, shouldDenyInternshipAfterVocationalFilter } from './vocational/index.js';
export {
  INTERNSHIP_VOCATIONAL_DENIED_MESSAGE,
  INTERNSHIP_STUDENT_ELIGIBILITY_DENIED_MESSAGE,
} from './vocational/index.js';
