/** منطق خالص سوئیچer — فیلتر قبل از پر کردن لیست */

export function strRole(v: unknown): string {
  return String(v ?? '').trim();
}

export function uniqueRoles(roles: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of roles) {
    const r = strRole(raw);
    if (!r || seen.has(r)) continue;
    seen.add(r);
    out.push(r);
  }
  return out;
}

/** فقط نقش‌های مرتبط کارورزی — نه parent / padafand / teacher / … */
export function isInternshipSwitcherRoleNotation(roleNotation: string): boolean {
  const full = strRole(roleNotation);
  if (!full.includes('@')) return false;
  const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
  if (br.startsWith('roles.admin') || br.startsWith('roles.student')) return true;
  if (br.includes('internship.roles') || br.startsWith('apps.internship')) return true;
  return false;
}

export function isInternshipAdminRoleNotation(roleNotation: string): boolean {
  const full = strRole(roleNotation);
  if (!full.includes('@')) return false;
  return full.split('@')[0]?.trim().toLowerCase().startsWith('roles.admin') ?? false;
}

export function isInternshipStudentRoleNotation(roleNotation: string): boolean {
  const full = strRole(roleNotation);
  if (!full.includes('@')) return false;
  return full.split('@')[0]?.trim().toLowerCase() === 'roles.student';
}

function isScopedUproRole(roleNotation: string): boolean {
  return isInternshipAdminRoleNotation(roleNotation) || isInternshipStudentRoleNotation(roleNotation);
}

/**
 * لیست سوئیچer — فقط بعد از effective-session.
 * هر نقش باید شرط خودش را بگذراند؛ وگرنه اصلاً اضافه نمی‌شود.
 *
 * - roles.admin / roles.student: فقط اگر در effective (UPRO/فیلتر بک‌اند) باشد
 * - apps.internship.*: از SSO (/me/internship) — قبلاً فیلتر اپ شده
 * - parent/padafand/…: هرگز
 *
 * effective خالی/null → null (سوئیچer پر نشود)
 */
export function buildFilteredSwitcherRoles(
  ssoRoles: string[],
  effectiveRoles: string[],
): string[] | null {
  const effective = uniqueRoles(effectiveRoles).filter(isInternshipSwitcherRoleNotation);
  if (effective.length === 0) return null;

  const eligibleAdmins = new Set(effective.filter(isInternshipAdminRoleNotation));
  const eligibleStudents = new Set(effective.filter(isInternshipStudentRoleNotation));
  const out: string[] = [];

  for (const r of uniqueRoles(ssoRoles).filter(isInternshipSwitcherRoleNotation)) {
    if (isInternshipAdminRoleNotation(r)) {
      if (eligibleAdmins.has(r)) out.push(r);
      continue;
    }
    if (isInternshipStudentRoleNotation(r)) {
      if (eligibleStudents.has(r)) out.push(r);
      continue;
    }
    out.push(r);
  }

  for (const r of effective.filter(isScopedUproRole)) {
    if (!out.includes(r)) out.push(r);
  }

  const filtered = uniqueRoles(out);
  return filtered.length > 0 ? filtered : null;
}

/** activeRole فقط از لیست فیلترشده — هرگز نقش ردشده */
export function pickInternshipSwitcherActiveRole(input: {
  ssoActive: string | null;
  filteredRoles: string[];
  effectiveActive: string | null;
}): string | null {
  const roles = input.filteredRoles;
  if (!roles.length) return null;

  const ssoActive = input.ssoActive ? strRole(input.ssoActive) : null;
  const effectiveActive = input.effectiveActive ? strRole(input.effectiveActive) : null;

  if (ssoActive && roles.includes(ssoActive)) return ssoActive;
  if (effectiveActive && roles.includes(effectiveActive)) return effectiveActive;
  return roles[0] ?? null;
}

/** @deprecated use buildFilteredSwitcherRoles */
export function mergeInternshipSwitcherRoles(
  ssoRoles: string[],
  effectiveRoles: string[],
  options?: { effectiveOk?: boolean },
): string[] {
  if (options?.effectiveOk === false) return [];
  return buildFilteredSwitcherRoles(ssoRoles, effectiveRoles) ?? [];
}

/** @deprecated use pickInternshipSwitcherActiveRole with filteredRoles */
export function pickInternshipSwitcherActiveRoleLegacy(input: {
  ssoActive: string | null;
  mergedRoles: string[];
  effectiveRoles: string[];
  effectiveActive: string | null;
}): string | null {
  return pickInternshipSwitcherActiveRole({
    ssoActive: input.ssoActive,
    filteredRoles: input.mergedRoles,
    effectiveActive: input.effectiveActive,
  });
}
