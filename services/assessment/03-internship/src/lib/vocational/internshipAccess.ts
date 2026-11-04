import { isGeneralAdminRoleNotation, isGeneralStudentRoleNotation, isInternshipRelevantRoleNotation } from './roleNotation.js';

export const INTERNSHIP_VOCATIONAL_DENIED_MESSAGE =
  'دسترسی کارورزی و کارآموزی فقط برای هنرستان‌های فنی‌حرفه‌ای و کاردانش (و نقش‌های مرتبط) مجاز است.';

export const INTERNSHIP_STUDENT_ELIGIBILITY_DENIED_MESSAGE =
  'دسترسی کارورزی برای هنرجویان فقط در پایهٔ یازدهم و دوازدهم فنی‌حرفه‌ای/کاردانش در سال تحصیلی جاری مجاز است.';

export const INTERNSHIP_PRINCIPAL_UPRO_DENIED_MESSAGE =
  'دسترسی مدیر هنرستان در کارورزی فقط برای کسانی است که در UPRO برای سال تحصیلی جاری به‌عنوان مدیر فعال ثبت شده‌اند.';

export type InternshipAccessDenialCode =
  | 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED'
  | 'INTERNSHIP_PRINCIPAL_UPRO_REQUIRED'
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

export function filterInternshipAdminRolesInList(
  roles: string[],
  eligibleAdminRoles: Set<string>,
): string[] {
  return roles.filter((r) => !isGeneralAdminRoleNotation(r) || eligibleAdminRoles.has(r));
}

/**
 * اگر نقش فعال (هدر) مدرسهٔ غیرواجد باشد ولی همان شخص در UPRO مدیر هنرستان سال جاری دارد،
 * نقش‌های واجد را جایگزین admin ردشده می‌کند — بدون دست‌زدن به نقش‌های غیر admin.
 */
export function mergeRecoveredInternshipPrincipalRoles(
  afterVocational: string[],
  afterPrincipal: string[],
  eligibleAdminRoles: string[],
): string[] {
  const hadAdmin = afterVocational.some(isGeneralAdminRoleNotation);
  const hasAdmin = afterPrincipal.some(isGeneralAdminRoleNotation);
  if (!hadAdmin || hasAdmin) return afterPrincipal;

  const recovered = [
    ...new Set(
      eligibleAdminRoles
        .map((r) => String(r || '').trim())
        .filter((r) => isGeneralAdminRoleNotation(r)),
    ),
  ];
  if (recovered.length === 0) return afterPrincipal;

  const keptNonAdmin = afterPrincipal.filter((r) => !isGeneralAdminRoleNotation(r));
  return [...keptNonAdmin, ...recovered];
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
  rolesAfterPrincipal: string[],
  rolesAfterFinal: string[],
): InternshipAccessDenial {
  if (rolesAfterFinal.length > 0) return { deny: false };
  if (!rolesBefore.some(isInternshipRelevantRoleNotation)) return { deny: false };

  const hadAdminAfterVoc = rolesAfterVocational.some(isGeneralAdminRoleNotation);
  const hasAdminAfterPrincipal = rolesAfterPrincipal.some(isGeneralAdminRoleNotation);
  if (hadAdminAfterVoc && !hasAdminAfterPrincipal) {
    return {
      deny: true,
      code: 'INTERNSHIP_PRINCIPAL_UPRO_REQUIRED',
      message: INTERNSHIP_PRINCIPAL_UPRO_DENIED_MESSAGE,
    };
  }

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
