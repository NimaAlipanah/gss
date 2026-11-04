import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  filterInternshipAdminRolesInList,
  filterInternshipStudentRolesInList,
  resolveInternshipAccessDenial,
  type InternshipAccessDenial,
} from './vocational/index.js';
import { filterVocationalSchoolScopedRoles } from './vocationalSchools.js';
import { internshipUproPrincipalAcademicYears } from './internshipUproPrincipalYear.js';

export type InternshipAccessFilterResult = {
  roles: string[];
  rolesAfterVocational: string[];
  denial: InternshipAccessDenial;
};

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

/**
 * فیلتر مدیر هنرستان — یک کال به BE با لیست سال‌ها (یونیون داخل base-entity).
 * خطای lookup → fail-closed برای roles.admin.
 */
export async function filterInternshipSchoolPrincipalRolesForPerson(
  personId: string,
  rolesAfterVocational: string[],
  academicYears: string | string[] = internshipUproPrincipalAcademicYears(),
): Promise<string[]> {
  const id = String(personId || '').trim();
  const years = (Array.isArray(academicYears) ? academicYears : [academicYears])
    .map((y) => String(y ?? '').trim())
    .filter((y) => /^\d{4}$/.test(y));
  if (!id || !years.length) {
    return filterInternshipAdminRolesInList(rolesAfterVocational, new Set());
  }

  try {
    return await getBaseEntityInternalClient().filterInternshipSchoolPrincipalRolesForPerson(
      id,
      rolesAfterVocational,
      years,
    );
  } catch (err) {
    console.error('filterInternshipSchoolPrincipalRolesForPerson failed:', err);
    return filterInternshipAdminRolesInList(rolesAfterVocational, new Set());
  }
}

/**
 * فیلتر دسترسی کارورزی: هنرستان (admin/student) + meta مدیر + eligibility هنرجو.
 */
export async function filterInternshipRolesForAccessWithMeta(
  personId: string,
  rolesBefore: string[],
): Promise<InternshipAccessFilterResult> {
  let afterVocational: string[] = [];
  try {
    afterVocational = await filterVocationalSchoolScopedRoles(rolesBefore);
  } catch (err) {
    console.error('filterVocationalSchoolScopedRoles failed:', err);
    afterVocational = rolesBefore.filter((r) => {
      const br = String(r || '').split('@')[0]?.trim().toLowerCase() ?? '';
      return !(br.startsWith('roles.admin') || br.startsWith('roles.student'));
    });
  }

  const afterPrincipal = await filterInternshipSchoolPrincipalRolesForPerson(personId, afterVocational);
  const roles = await filterInternshipStudentRolesForPerson(personId, afterPrincipal);
  const denial = resolveInternshipAccessDenial(rolesBefore, afterVocational, afterPrincipal, roles);
  return { roles, rolesAfterVocational: afterVocational, denial };
}

export async function filterInternshipRolesForAccess(
  personId: string,
  roles: string[],
): Promise<string[]> {
  const result = await filterInternshipRolesForAccessWithMeta(personId, roles);
  return result.roles;
}
