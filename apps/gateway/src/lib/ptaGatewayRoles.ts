/**
 * نقش مؤثر درگاه برای ورود نمایشی انجمن.
 * نقش ولی@مدرسه داخل نشست است (UPRO نوشته نمی‌شود) و باید به api_access_rules و X-Active-Role برسد.
 */

type PtaImpersonationSlice = {
  impersonation?: {
    app?: string;
    activeRole?: string | null;
    target?: { roles?: string[] };
  };
};

export function isPtaImpersonationSession(
  session: { impersonation?: { app?: string } } | null | undefined,
): boolean {
  return session?.impersonation?.app === 'parent-teacher-association';
}

export function ensurePtaImpersonationGatewayRoles(
  roles: string[],
  session?: PtaImpersonationSlice | null,
): string[] {
  const imp = session?.impersonation;
  if (imp?.app !== 'parent-teacher-association') return roles;
  const base = [...new Set((roles || []).map((role) => String(role || '').trim()).filter(Boolean))];
  const seed = Array.isArray(imp.target?.roles) ? imp.target.roles : [];
  const active = imp.activeRole != null ? String(imp.activeRole).trim() : '';
  return [...new Set([...seed, ...base, ...(active ? [active] : [])])];
}

export function ptaImpersonationActiveRole(session?: PtaImpersonationSlice | null): string {
  if (!isPtaImpersonationSession(session)) return '';
  return String(session?.impersonation?.activeRole || '').trim();
}

/**
 * نقش و لیست نقش‌های مؤثر Gateway برای انجمن — هم‌تراز internship:
 * seed از target.roles + activeRole نشست + نقش پین‌شدهٔ activeRoleByApp (سوییچر UI).
 */
export function resolvePtaGatewayRoles(
  sessionRoles: string[],
  activeRoleByApp: string | null | undefined,
  session?: PtaImpersonationSlice | null,
): { roles: string[]; activeRole: string | null } {
  const roles = ensurePtaImpersonationGatewayRoles(sessionRoles, session);
  const stored = activeRoleByApp != null ? String(activeRoleByApp).trim() : '';
  const impActive = ptaImpersonationActiveRole(session);
  const activeRole =
    (stored && roles.includes(stored) ? stored : null) ||
    (impActive && roles.includes(impActive) ? impActive : null) ||
    stored ||
    impActive ||
    null;
  return { roles, activeRole };
}
