/** هم‌راستا با services/general/00-sso/src/lib/personRoles.ts — بدون import از SSO */

export const IMPROVEMENT_DEFAULT_GRADUATE_ROLE = 'apps.improvement.roles.graduate@IR2O2';

function roleSpec(role: string): string {
  return String(role || '').split('@')[0]?.trim() ?? '';
}

function hasUproStudentRole(roles: string[]): boolean {
  return roles.some((r) => roleSpec(r) === 'roles.student' && r.includes('@'));
}

function shouldInjectGraduate(uproRoles: string[]): boolean {
  const upro = uproRoles.map((r) => String(r || '').trim()).filter(Boolean);
  if (hasUproStudentRole(upro)) return false;
  return true;
}

function filterImprovementRoleBranches(roles: string[]): string[] {
  return roles
    .map((r) => String(r || '').trim())
    .filter((r) => {
      if (!r.includes('@')) return false;
      const br = roleSpec(r);
      if (br.startsWith('apps.improvement.roles.')) return true;
      if (br.startsWith('roles.admin')) return true;
      if (br.startsWith('roles.student')) return true;
      return false;
    });
}

function pickPreferredIr2o2(candidates: string[]): string | null {
  if (!candidates.length) return null;
  return candidates.find((r) => r.endsWith('@IR2O2')) ?? candidates[0] ?? null;
}

function pickImprovementActiveRole(roles: string[]): string | null {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const uproStudentRoles = list.filter((r) => roleSpec(r) === 'roles.student' && r.includes('@'));
  if (uproStudentRoles.length) return pickPreferredIr2o2(uproStudentRoles);

  const improvementStaffRoles = list.filter((r) => {
    const branch = roleSpec(r);
    if (branch === 'apps.improvement.roles.graduate') return false;
    return branch.startsWith('apps.improvement.roles.') || branch.startsWith('roles.admin');
  });
  if (improvementStaffRoles.length) {
    if (improvementStaffRoles.length === 1) return improvementStaffRoles[0]!;
    const order = (r: string): number => {
      const b = roleSpec(r);
      if (b.includes('province')) return 0;
      if (b.includes('region') || b.includes('district')) return 1;
      if (b.startsWith('roles.admin')) return 2;
      if (b.includes('app-manager')) return 3;
      if (b.includes('hq')) return 4;
      return 5;
    };
    return [...improvementStaffRoles].sort((a, b) => order(a) - order(b))[0]!;
  }

  const graduateOnly = list.filter((r) => roleSpec(r) === 'apps.improvement.roles.graduate');
  if (graduateOnly.length) return pickPreferredIr2o2(graduateOnly);

  return null;
}

/**
 * نقش‌های مؤثر improvement برای Gateway — تزریق graduate برای همهٔ غیردانش‌آموز UPRO (شامل staff).
 */
export function resolveImprovementGatewayRoles(
  sessionRoles: string[],
  activeRoleByApp: string | null | undefined,
): { roles: string[]; activeRole: string | null } {
  const session = sessionRoles.map((r) => String(r || '').trim()).filter(Boolean);
  const uproRoles = session.filter((r) => r.includes('@'));
  let filtered = filterImprovementRoleBranches(session);
  if (shouldInjectGraduate(uproRoles) && !filtered.includes(IMPROVEMENT_DEFAULT_GRADUATE_ROLE)) {
    filtered = [...filtered, IMPROVEMENT_DEFAULT_GRADUATE_ROLE];
  }
  const activeStored =
    activeRoleByApp && (filtered.includes(activeRoleByApp) || session.includes(activeRoleByApp))
      ? activeRoleByApp
      : null;
  const activeRole = activeStored ?? pickImprovementActiveRole(filtered);
  return { roles: filtered, activeRole };
}
