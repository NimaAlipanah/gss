import { isGeneralStudentRoleNotation, isInternshipRelevantRoleNotation } from './roleNotation.js';

export const INTERNSHIP_VOCATIONAL_DENIED_MESSAGE =
  'دسترسی کارورزی و کارآموزی فقط برای هنرستان‌های فنی‌حرفه‌ای و کاردانش (و نقش‌های مرتبط) مجاز است.';

export const INTERNSHIP_STUDENT_ELIGIBILITY_DENIED_MESSAGE =
  'دسترسی کارورزی برای هنرجویان فقط در پایهٔ یازدهم و دوازدهم فنی‌حرفه‌ای/کاردانش در سال تحصیلی جاری مجاز است.';

export type InternshipAccessDenialCode =
  | 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED'
  | 'INTERNSHIP_STUDENT_ELIGIBILITY_REQUIRED';

export type InternshipAccessDenial = {
  deny: boolean;
  code?: InternshipAccessDenialCode;
  message?: string;
};

export function filterInternshipStudentRolesInList(
  roles: string[],
  eligibleStudentRoles: Set<string>,
): string[] {
  return roles.filter((r) => !isGeneralStudentRoleNotation(r) || eligibleStudentRoles.has(r));
}

export function shouldDenyInternshipAfterVocationalFilter(
  rolesBefore: string[],
  rolesAfter: string[],
): boolean {
  if (rolesAfter.length > 0) return false;
  return rolesBefore.some(isInternshipRelevantRoleNotation);
}

export function resolveInternshipAccessDenial(
  rolesBefore: string[],
  rolesAfterVocational: string[],
  rolesAfterFinal: string[],
): InternshipAccessDenial {
  if (rolesAfterFinal.length > 0) return { deny: false };
  if (!rolesBefore.some(isInternshipRelevantRoleNotation)) return { deny: false };

  if (rolesAfterVocational.length > 0) {
    return {
      deny: true,
      code: 'INTERNSHIP_STUDENT_ELIGIBILITY_REQUIRED',
      message: INTERNSHIP_STUDENT_ELIGIBILITY_DENIED_MESSAGE,
    };
  }

  return {
    deny: true,
    code: 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED',
    message: INTERNSHIP_VOCATIONAL_DENIED_MESSAGE,
  };
}
