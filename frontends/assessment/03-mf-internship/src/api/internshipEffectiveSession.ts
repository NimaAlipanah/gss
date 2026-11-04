import { ACTIVE_ROLE_URL, APP_NAME, AUTH_ME_URL } from './config';
import { internshipApiFetch } from './internshipApiFetch';
import type { InternshipSessionUser } from './sessionSnapshot';
import {
  buildFilteredSwitcherRoles,
  isInternshipSwitcherRoleNotation,
  pickInternshipSwitcherActiveRole,
  strRole,
} from './internshipEffectiveSessionMerge';

export type InternshipEffectiveSession = {
  roles: string[];
  activeRole: string | null;
  /** false = effective-session آماده نبود — سوئیچer نباید از SSO خام پر شود */
  filtered: boolean;
};

export {
  isInternshipSwitcherRoleNotation,
  isInternshipAdminRoleNotation,
  isInternshipStudentRoleNotation,
  buildFilteredSwitcherRoles,
  pickInternshipSwitcherActiveRole,
} from './internshipEffectiveSessionMerge';

type EffectiveSessionResponse = {
  ok?: boolean;
  data?: { roles?: string[]; activeRole?: string | null };
  code?: string;
  message?: string;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** نقش‌های واجد کارورزی از سرویس — fail-closed: خطا → null */
export async function fetchInternshipEffectiveSession(): Promise<{
  roles: string[];
  activeRole: string | null;
} | null> {
  try {
    const res = await internshipApiFetch('/access/effective-session');
    const body = (await res.json().catch(() => null)) as EffectiveSessionResponse | null;
    if (!res.ok || !body?.ok || !body.data) return null;
    const roles = Array.isArray(body.data.roles)
      ? body.data.roles.map((r) => strRole(r)).filter(Boolean)
      : [];
    const activeRole = body.data.activeRole ? strRole(body.data.activeRole) : null;
    if (activeRole && roles.length > 0 && !roles.includes(activeRole)) return null;
    return { roles, activeRole };
  } catch {
    return null;
  }
}

export async function fetchInternshipEffectiveSessionWithRetry(
  maxAttempts = 5,
): Promise<{ roles: string[]; activeRole: string | null } | null> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const result = await fetchInternshipEffectiveSession();
    if (result && result.roles.length > 0) return result;
    if (attempt < maxAttempts - 1) {
      await sleep(150 * (attempt + 1));
    }
  }
  return null;
}

async function persistInternshipActiveRoleToSso(role: string): Promise<boolean> {
  const notation = strRole(role);
  if (!notation) return false;
  try {
    const res = await fetch(ACTIVE_ROLE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ app: APP_NAME, role: notation }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchInternshipMeUser(): Promise<InternshipSessionUser | null> {
  try {
    const res = await fetch(AUTH_ME_URL, { credentials: 'include', cache: 'no-store' });
    const body = (await res.json().catch(() => null)) as { ok?: boolean; user?: InternshipSessionUser } | null;
    if (!res.ok || !body?.ok || !body.user) return null;
    return body.user;
  } catch {
    return null;
  }
}

function buildAlignedFromSources(
  ssoUser: InternshipSessionUser,
  effective: { roles: string[]; activeRole: string | null },
): InternshipEffectiveSession | null {
  const ssoRoles = Array.isArray(ssoUser.roles)
    ? ssoUser.roles.map((r) => strRole(r)).filter(Boolean)
    : [];
  const ssoActive = ssoUser.activeRole ? strRole(ssoUser.activeRole) : null;

  const filteredRoles = buildFilteredSwitcherRoles(ssoRoles, effective.roles);
  if (!filteredRoles) return null;

  const activeRole = pickInternshipSwitcherActiveRole({
    ssoActive,
    filteredRoles,
    effectiveActive: effective.activeRole,
  });

  return { roles: filteredRoles, activeRole, filtered: true };
}

/**
 * فیلتر authoritative قبل از پر کردن سوئیچer.
 * تا effective-session آماده نشود، لیست خالی برمی‌گردد (نه SSO خام).
 */
export async function alignInternshipSessionWithEffectiveAccess(
  ssoUser: InternshipSessionUser,
  options?: { persistToSso?: boolean },
): Promise<InternshipEffectiveSession> {
  const empty: InternshipEffectiveSession = { roles: [], activeRole: null, filtered: false };

  const effective = await fetchInternshipEffectiveSessionWithRetry();
  if (!effective) return empty;

  let aligned = buildAlignedFromSources(ssoUser, effective);
  if (!aligned) return empty;

  const ssoActive = ssoUser.activeRole ? strRole(ssoUser.activeRole) : null;

  if (
    options?.persistToSso !== false &&
    aligned.activeRole &&
    aligned.roles.includes(aligned.activeRole) &&
    aligned.activeRole !== ssoActive
  ) {
    const persisted = await persistInternshipActiveRoleToSso(aligned.activeRole);
    if (persisted) {
      await sleep(100);
      const refreshedUser = (await fetchInternshipMeUser()) ?? ssoUser;
      const refreshedEffective = await fetchInternshipEffectiveSessionWithRetry(3);
      if (refreshedEffective) {
        aligned = buildAlignedFromSources(refreshedUser, refreshedEffective) ?? aligned;
      }
    }
  }

  return aligned;
}
