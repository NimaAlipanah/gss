/**
 * legacyAuth — bridges the real platform session (SSO/IAM, same as pre-register)
 * into the prototype's store.
 *
 * On boot we read `/sso/me/internship`. If the signed-in user has a real
 * internship role (including general UPRO roles roles.admin / roles.student,
 * same as pre-register), we map it to the prototype role and auto-login.
 */
import { AUTH_ME_URL } from '../api/config';
import { alignInternshipSessionWithEffectiveAccess } from '../api/internshipEffectiveSession';
import {
  consumeInternshipSessionSnapshot,
  fetchInternshipSessionOrSnapshot,
} from '../api/sessionSnapshot';
import { getOrganLocalIdsByPaths, getPersonDisplayName, resolveOrganLabels, fetchPersonNatcodeByPersonId, fetchStudentFamilyByNationalCode } from '../api/baseEntity';
import { lookupOrganLocalIdInMap } from '../utils/schoolDisplayName';
import { fetchMyStudentProfile } from '../api/internship';
import { mergeStudentProfileFields } from './studentProfileMerge';
import { isRemoteModelsBootstrapFresh, markRemoteModelsBootstrapped, clearRemoteModelsBootstrap } from './remoteModelsBootstrap';
import { invalidateTimingCasesCache } from './timingCasesCache';
import { roleKeyFromNotation, ROLE_LABELS, splitOrgPath, orgPathTier } from '../roles';

type ProtoApi = {
  Store: any;
  Actions: any;
  ROLES: Record<string, string> | null;
  getDefaultRouteForRole: (role: string) => string;
  resolveAllowedRoute?: (role: string, route: string, user?: unknown) => string;
  getRouteFromHash?: () => string;
} | null;

export type BootstrapFailureReason =
  | 'no_api'
  | 'auth_failed'
  | 'no_roles'
  | 'vocational_required'
  | 'student_eligibility'
  | 'error';

export interface SessionResult {
  mode: 'real' | 'demo';
  role?: string;
  displayName?: string;
  reason?: BootstrapFailureReason | 'exhausted';
}

/** Preference order when the session exposes several internship roles. */
const ROLE_PRIORITY = [
  'hq',
  'province_expert',
  'region_expert',
  'workshop_expert',
  'supervisor',
  'manager',
  'student',
];

function isScopedUproRoleNotation(notation: string): boolean {
  const full = String(notation || '').trim();
  if (!full.includes('@')) return false;
  const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
  return br === 'roles.admin' || br === 'roles.student';
}

function internshipRoleNotationsForBootstrap(rawRoles: string[]): string[] {
  return rawRoles.filter((n) => {
    const full = String(n || '').trim();
    if (!full) return false;
    if (isScopedUproRoleNotation(full)) return true;
    const br = full.split('@')[0]?.trim().toLowerCase() ?? '';
    if (!full.includes('@')) return false;
    return br.includes('internship') || br.startsWith('apps.internship');
  });
}
function pickPreferredRole(roleKeys: string[]): string | null {
  for (const r of ROLE_PRIORITY) {
    if (roleKeys.includes(r)) return r;
  }
  return roleKeys[0] || null;
}

function getApi(): ProtoApi {
  const api = (typeof window !== 'undefined' ? (window as any).__INTERNSHIP__ : null) as ProtoApi;
  return api && api.Store ? api : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableReason(reason?: BootstrapFailureReason): boolean {
  return reason === 'no_api' || reason === 'auth_failed' || reason === 'error';
}

function hasExplicitHashRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return Boolean(hash && hash !== '#' && hash !== '#/');
}

/** Honor the current hash on refresh; fall back to the role default when hash is empty or invalid. */
function resolveInitialLegacyRoute(roleKey: string, api: ProtoApi, user?: unknown): string {
  const defaultRoute = api?.getDefaultRouteForRole(roleKey) || 'dashboard';
  if (!hasExplicitHashRoute()) return defaultRoute;

  const hashRoute =
    typeof api?.getRouteFromHash === 'function'
      ? api.getRouteFromHash()
      : window.location.hash.startsWith('#/')
        ? window.location.hash.slice(2)
        : window.location.hash.slice(1);

  if (!hashRoute) return defaultRoute;

  if (typeof api?.resolveAllowedRoute === 'function') {
    return api.resolveAllowedRoute(roleKey, hashRoute, user);
  }

  return hashRoute;
}

export function isLegacySsoSessionActive(): boolean {
  const api = getApi();
  const currentUser = api?.Store?.get?.()?.currentUser;
  return Boolean(currentUser?.__sso);
}

async function refreshRemoteModels(Store: any, options?: { force?: boolean }): Promise<void> {
  if (options?.force) {
    invalidateTimingCasesCache();
    clearRemoteModelsBootstrap();
  }
  if (typeof window !== 'undefined') {
    const clearFamily = (window as unknown as { __INTERNSHIP_CLEAR_STUDENT_FAMILY_CACHE__?: () => void })
      .__INTERNSHIP_CLEAR_STUDENT_FAMILY_CACHE__;
    if (typeof clearFamily === 'function') clearFamily();
  }
  const remoteNames = ['timingPermissions', 'approvalRequests', 'locations', 'users', 'classes'].filter((name) => {
    const model = Store.getModel?.(name);
    return model?.store === 'remote';
  });
  if (remoteNames.length === 0) return;

  const win = typeof window !== 'undefined' ? (window as Window & { refreshInternshipRemoteModel?: typeof refreshInternshipRemoteModelShim }) : null;
  const refreshFn = win?.refreshInternshipRemoteModel;

  await Promise.all(
    remoteNames.map(async (name) => {
      try {
        if (typeof refreshFn === 'function') {
          await refreshFn(name, null, { force: Boolean(options?.force) });
          return;
        }
        await Store.reset(name);
      } catch {
        /* gateway may be unavailable during local demo */
      }
    }),
  );
  markRemoteModelsBootstrapped();
}

/** Typed shim — implemented in legacy store.js on window. */
type refreshInternshipRemoteModelShim = (
  modelName: string,
  params: unknown,
  options?: { force?: boolean },
) => Promise<unknown>;

/** دادهٔ نمایشی seed — در نشست SSO نباید دیده شود تا remote hydrate شود. */
const LEGACY_DEMO_LOCAL_SLICES = [
  'courses',
  'reports',
  'scores',
  'certificates',
  'approvalHistory',
  'notifications',
] as const;

/** remote slices هم باید خالی شوند وگرنه SEED تا پایان fetch در UI نشت می‌کند */
const LEGACY_REMOTE_CLEAR_SLICES = [
  'classes',
  'locations',
  'timingPermissions',
  'approvalRequests',
] as const;

function clearLegacyDemoLocalData(Store: any, realUser: Record<string, unknown>): void {
  const patch: Record<string, unknown> = { users: [realUser] };
  for (const key of LEGACY_DEMO_LOCAL_SLICES) patch[key] = [];
  for (const key of LEGACY_REMOTE_CLEAR_SLICES) patch[key] = [];
  Store.update(() => patch);
}

function sameLegacyBootstrapUser(
  existing: Record<string, unknown> | null | undefined,
  next: { id: string; notation: string | null },
): boolean {
  if (!existing?.__sso) return false;
  return (
    String(existing.id || '') === next.id &&
    String(existing.__iamNotation || '') === String(next.notation || '')
  );
}

/** غنی‌سازی پروفایل هنرجو — رشته، پایه، کد هنرجو، کد ملی */
async function enrichStudentRealUser(
  realUser: Record<string, unknown>,
  personId: string,
): Promise<void> {
  try {
    const profile = await fetchMyStudentProfile();
    if (profile && typeof profile === 'object') {
      const keep = {
        id: realUser.id,
        role: realUser.role,
        __sso: realUser.__sso,
        __iamNotation: realUser.__iamNotation,
        __isAppManager: realUser.__isAppManager,
        path: realUser.path,
        provincePath: realUser.provincePath,
        regionPath: realUser.regionPath,
      };
      const merged = mergeStudentProfileFields(
        realUser as Record<string, unknown>,
        profile as Record<string, unknown>,
      );
      Object.assign(realUser, merged, keep);
      if (!realUser.school && profile.school) realUser.school = profile.school;
    }
  } catch {
    /* API may be unavailable during cold start */
  }

  const natFromUser = String(realUser.natCode || realUser.nationalId || '')
    .replace(/\D/g, '')
    .slice(0, 10);
  if (natFromUser.length !== 10) {
    try {
      const nat = await fetchPersonNatcodeByPersonId(personId);
      if (nat) {
        realUser.nationalId = nat;
        realUser.natCode = nat;
        if (!realUser.studentCode) realUser.studentCode = nat.slice(-8);
      }
    } catch {
      /* optional */
    }
  } else if (!realUser.studentCode) {
    realUser.studentCode = natFromUser.slice(-8);
  }

  if (realUser.grade == null || realUser.grade === '') {
    try {
      const nat = String(realUser.natCode || realUser.nationalId || '')
        .replace(/\D/g, '')
        .slice(0, 10);
      if (nat.length === 10) {
        const family = await fetchStudentFamilyByNationalCode(nat);
        if (family.student?.grade != null) realUser.grade = family.student.grade;
        if (family.student?.fullName && !String(realUser.name || '').trim()) {
          realUser.name = family.student.fullName;
        }
        if (family.student?.nationalCode) {
          realUser.nationalId = family.student.nationalCode;
          realUser.natCode = family.student.nationalCode;
          if (!realUser.studentCode) realUser.studentCode = family.student.nationalCode.slice(-8);
        }
      }
    } catch {
      /* optional */
    }
  }
}

/** یک تلاش برای اتصال session واقعی به Store legacy */
async function bootstrapRealSessionOnce(options?: { force?: boolean }): Promise<SessionResult> {
  const api = getApi();
  if (!api) return { mode: 'demo', reason: 'no_api' };

  let json: any = null;
  try {
    const cached = !options?.force ? consumeInternshipSessionSnapshot() : null;
    if (cached?.ok && cached.user) {
      json = cached;
    } else {
      const session = await fetchInternshipSessionOrSnapshot(
        AUTH_ME_URL,
        undefined,
        options?.force ? 0 : 120_000,
      );
      json = session.payload;
      if (json?.user) {
        const aligned = await alignInternshipSessionWithEffectiveAccess(json.user, {
          persistToSso: false,
        });
        if (aligned.filtered) {
          json = {
            ...json,
            user: { ...json.user, roles: aligned.roles, activeRole: aligned.activeRole },
          };
        }
      }
    }
  } catch {
    return { mode: 'demo', reason: 'auth_failed' };
  }

  const accessDenied = json?.internshipAccess as { code?: string; message?: string } | null | undefined;
  if (accessDenied?.code === 'INTERNSHIP_VOCATIONAL_SCHOOL_REQUIRED') {
    return { mode: 'demo', reason: 'vocational_required' };
  }
  if (accessDenied?.code === 'INTERNSHIP_STUDENT_ELIGIBILITY_REQUIRED') {
    return { mode: 'demo', reason: 'student_eligibility' };
  }

  try {
    const u = json.user as {
      id?: number | string;
      username?: string;
      displayName?: string;
      roles?: string[];
      activeRole?: string | null;
    };

    const roleNotations = internshipRoleNotationsForBootstrap(
      Array.isArray(u.roles) ? u.roles : [],
    );
    const roleKeys = roleNotations.map(roleKeyFromNotation).filter(Boolean);
    const activeNotation = u.activeRole || null;
    const activeKey = activeNotation ? roleKeyFromNotation(activeNotation) : null;
    const roleKey =
      (activeKey && roleKeys.includes(activeKey) ? activeKey : null) || pickPreferredRole(roleKeys);

    if (!roleKey || !(roleKey in ROLE_LABELS)) return { mode: 'demo', reason: 'no_roles' };

    const usedNotation =
      activeKey === roleKey
        ? activeNotation
        : roleNotations.find((n) => roleKeyFromNotation(n) === roleKey) || null;
    const ssoUserId = String(u.id ?? u.username ?? roleKey);

    const Store = api.Store;
    const existingUser = Store.get?.()?.currentUser as Record<string, unknown> | undefined;
    if (
      !options?.force &&
      sameLegacyBootstrapUser(existingUser, { id: ssoUserId, notation: usedNotation }) &&
      isRemoteModelsBootstrapFresh()
    ) {
      return {
        mode: 'real',
        role: String(existingUser?.role || roleKey),
        displayName: String(existingUser?.name || ''),
      };
    }

    const orgPath = usedNotation ? String(usedNotation).split('@').slice(1).join('@').trim() || null : null;
    const orgParts = splitOrgPath(orgPath);
    const organLabels = await resolveOrganLabels(orgParts.path || orgPath);
    const schoolPath = String(orgParts.path || orgPath || '').trim();
    let schoolLocalId = '';
    if (schoolPath && orgPathTier(schoolPath) === 'school') {
      try {
        const localIds = await getOrganLocalIdsByPaths([schoolPath]);
        schoolLocalId = lookupOrganLocalIdInMap(localIds, schoolPath);
      } catch {
        /* optional enrichment */
      }
    }

    let displayName = String(u.displayName || u.username || ROLE_LABELS[roleKey] || roleKey).trim();
    if (!u.displayName?.trim() && ssoUserId) {
      try {
        const fromEntity = await getPersonDisplayName(ssoUserId);
        if (fromEntity) displayName = fromEntity;
      } catch {
        /* optional enrichment */
      }
    }

    const isAppManager = Boolean(
      usedNotation && String(usedNotation).toLowerCase().includes('app-manager'),
    );

    const realUser = {
      id: ssoUserId,
      row_id: typeof u.id === 'number' ? u.id : null,
      nationalId: u.username || '',
      password: '',
      name: displayName,
      role: roleKey,
      path: orgParts.path || orgPath,
      provincePath: orgParts.provincePath,
      regionPath: orgParts.regionPath,
      province: organLabels.province,
      region: organLabels.region,
      school: organLabels.school,
      schoolLocalId: schoolLocalId || undefined,
      __sso: true,
      __iamNotation: usedNotation,
      __isAppManager: isAppManager,
    };

    if (roleKey === 'student') {
      await enrichStudentRealUser(realUser, ssoUserId);
    }

    clearLegacyDemoLocalData(Store, realUser);

    const route = resolveInitialLegacyRoute(roleKey, api, realUser);
    Store.update(() => ({ currentUser: realUser, activeRoute: route }));
    try {
      const hashPath =
        typeof api?.getRouteFromHash === 'function'
          ? api.getRouteFromHash()
          : '';
      // همان مسیر hash (مثلاً timing-approvals-detail?requestId=…) را حفظ کن؛ فقط وقتی مسیر عوض شده hash را عوض کن.
      if (hashPath !== route) {
        const targetHash = `#/${route}`;
        if (window.location.hash !== targetHash) window.location.hash = targetHash;
      }
    } catch {
      /* noop */
    }

    await refreshRemoteModels(Store, { force: Boolean(options?.force) });

    if (roleKey === 'student') {
      const state = Store.get?.() || {};
      const fromUsers = ((state.users as Record<string, unknown>[]) || []).find(
        (u) => String(u.id) === ssoUserId,
      );
      if (fromUsers) {
        const current = (state.currentUser || {}) as Record<string, unknown>;
        const merged = mergeStudentProfileFields(current, fromUsers as Record<string, unknown>);
        const sameUser =
          String(current.id || '') === String(merged.id || '') &&
          String(current.grade ?? '') === String(merged.grade ?? '') &&
          String(current.major ?? '') === String(merged.major ?? '') &&
          String(current.majorCode ?? '') === String(merged.majorCode ?? '') &&
          String(current.natCode || current.nationalId || '') ===
            String(merged.natCode || merged.nationalId || '');
        if (!sameUser) {
          Store.update(() => ({
            currentUser: merged,
            users: [merged],
          }));
        }
      }
    }

    try {
      window.dispatchEvent(new CustomEvent('internship:legacy-session-ready'));
    } catch {
      /* noop */
    }

    return { mode: 'real', role: roleKey, displayName: realUser.name };
  } catch {
    return { mode: 'demo', reason: 'error' };
  }
}

/**
 * Retry bootstrap — برای cold start وقتی gateway/SSO هنوز آماده نیست.
 * در production نباید صفحهٔ ورود دمو دیده شود.
 */
export async function bootstrapRealSessionWithRetry(options?: {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
}): Promise<SessionResult> {
  const maxAttempts = options?.maxAttempts ?? 30;
  let delay = options?.initialDelayMs ?? 60;
  const maxDelay = options?.maxDelayMs ?? 900;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await bootstrapRealSessionOnce();
    if (result.mode === 'real') return result;
    if (!result.reason || !isRetryableReason(result.reason)) return result;
    if (attempt >= maxAttempts) return { mode: 'demo', reason: result.reason };
    await sleep(delay);
    delay = Math.min(Math.round(delay * 1.35), maxDelay);
  }

  return { mode: 'demo', reason: 'auth_failed' };
}

/** Single attempt — برای سوییچ نقش وقتی Store از قبل آماده است. */
export async function bootstrapRealSession(options?: { force?: boolean }): Promise<SessionResult> {
  return bootstrapRealSessionOnce(options);
}
