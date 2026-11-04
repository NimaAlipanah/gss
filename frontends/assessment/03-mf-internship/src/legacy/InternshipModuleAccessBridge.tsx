/**
 * پل React → legacy: ماتریس moduleAccess را در window قرار می‌دهد
 * تا سایدبار و AppRouter همان منطق HQ را اعمال کنند.
 */
import { useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useInternshipPermissions } from '../hooks/useInternshipPermissions';
import {
  canAccessLegacyRoute,
  canWriteModule,
  fallbackLegacyRouteForRole,
  filterNavigationNodesByModuleAccess,
  legacyRouteToModuleId,
  normalizeModuleAccessConfig,
  resolveModuleAccessLevel,
  resolveNavigationModuleId,
  type InternshipModuleAccessConfig,
  type NavItemLike,
} from '../utils/internshipModuleAccess';
import { mergeFlatNavigationWithAccessCatalog } from '../utils/internshipStaffNavigationCatalog';
import { isLegacyRouteLaunched, sortNavItemsActiveFirst, UNLAUNCHED_NAV_VISIBILITY } from '../launchPhases';
import type { InternshipLaunchPhasesDocument } from '../api/hqRuntime';
import {
  fetchHqAnalyticsAccessEffective,
  HQ_ANALYTICS_ACCESS_REPORTS,
  type HqAnalyticsEffectiveAccess,
  type HqAnalyticsReportGrant,
} from '../api/hqAnalyticsAccess';
import { publishAnalyticsAccess } from '../pages/hq/useHqAnalyticsAccess';

function readLaunchConfigFromWindow(): InternshipLaunchPhasesDocument | null {
  if (typeof window === 'undefined') return null;
  const cfg = (window as unknown as { __INTERNSHIP_LAUNCH_CONFIG__?: InternshipLaunchPhasesDocument })
    .__INTERNSHIP_LAUNCH_CONFIG__;
  if (!cfg?.currentLaunchPhase) return null;
  return cfg;
}

/** آیتم‌های کاتالوگ/merge که هنوز launchDisabled ندارند — مثل prepareNavItemsForLaunch */
function decorateLaunchPhaseOnNavItems(items: NavItemLike[], legacyRoleKey: string): NavItemLike[] {
  const cfg = readLaunchConfigFromWindow();
  const visibility = cfg?.unlaunchedNavVisibility ?? UNLAUNCHED_NAV_VISIBILITY;
  const hint = cfg?.launchDisabledHint || 'به‌زودی — در فاز بعدی فعال می‌شود';
  const result = items.reduce<NavItemLike[]>((acc, item) => {
    if (item.launchDisabled) {
      acc.push(item);
      return acc;
    }
    const route = String(item.route || '').split('?')[0];
    if (!route || isLegacyRouteLaunched(legacyRoleKey, route)) {
      acc.push(item);
      return acc;
    }
    if (visibility === 'hidden') return acc;
    acc.push({
      ...item,
      launchDisabled: true,
      launchHint: item.launchHint || hint,
    });
    return acc;
  }, []);
  return sortNavItemsActiveFirst(result);
}

const READY_EVENT = 'internship:module-access-ready';

type LegacyUser = {
  role?: string;
  __iamNotation?: string;
};

function legacyCurrentUser(): LegacyUser | null {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: LegacyUser } } };
  };
  return w.__INTERNSHIP__?.Store?.get?.()?.currentUser ?? null;
}

function resolveEffectiveRoles(
  authRoles: string[],
  activeRole: string | null,
  appRoles: string[],
): string[] {
  const legacy = legacyCurrentUser();
  if (legacy?.__iamNotation) return [String(legacy.__iamNotation)];
  if (activeRole) return [activeRole];
  if (authRoles.length) return authRoles;
  if (appRoles.length) return appRoles;
  return [];
}

export type InternshipModuleAccessWindowApi = {
  ready: boolean;
  config: InternshipModuleAccessConfig;
  effectiveRoles: string[];
  filterNavItems: (items: NavItemLike[], legacyRoleKey: string) => NavItemLike[];
  canAccessRoute: (route: string, legacyRoleKey: string) => boolean;
  canWriteRoute: (route: string, legacyRoleKey: string) => boolean;
  fallbackRoute: (legacyRoleKey: string) => string;
  moduleIdForRoute: (route: string, legacyRoleKey: string) => string | null;
};

export function InternshipModuleAccessBridge() {
  const auth = useContext(AuthContext);
  const { moduleAccess } = useInternshipPermissions();
  const [legacySessionTick, setLegacySessionTick] = useState(0);

  const effectiveRoles = useMemo(
    () => {
      void legacySessionTick;
      return resolveEffectiveRoles(
        auth?.effectiveRoles ?? [],
        auth?.activeRole ?? null,
        auth?.appRoles ?? [],
      );
    },
    [auth?.effectiveRoles, auth?.activeRole, auth?.appRoles, legacySessionTick],
  );

  const config = useMemo(
    () => normalizeModuleAccessConfig(moduleAccess),
    [moduleAccess],
  );

  // در حین refresh ماتریس، moduleAccess قبلی را نگه دار تا write UI چشمک نزند / گیر نکند
  const permissionsReady = Boolean(auth?.user) && moduleAccess !== null;
  /** تا نقش مؤثر مشخص نشود ready نگو — وگرنه effectiveRoles=[] همه مسیرها را none می‌کند */
  const ready = permissionsReady && effectiveRoles.length > 0;

  useEffect(() => {
    const onLegacySessionReady = () => {
      setLegacySessionTick((n) => n + 1);
    };
    const onLaunchConfigReady = () => {
      setLegacySessionTick((n) => n + 1);
    };
    window.addEventListener('internship:legacy-session-ready', onLegacySessionReady);
    window.addEventListener('internship:launch-config-ready', onLaunchConfigReady);
    return () => {
      window.removeEventListener('internship:legacy-session-ready', onLegacySessionReady);
      window.removeEventListener('internship:launch-config-ready', onLaunchConfigReady);
    };
  }, []);

  useEffect(() => {
    if (!auth?.user) return;
    let cancelled = false;
    const closed: HqAnalyticsReportGrant = { enabled: false, closedPresentation: 'hidden', maxDepth: 'summary' };
    const failClosed = (): HqAnalyticsEffectiveAccess => ({
      unrestricted: false,
      actor: 'denied',
      reports: Object.fromEntries(HQ_ANALYTICS_ACCESS_REPORTS.map((report) => [report, closed])) as HqAnalyticsEffectiveAccess['reports'],
    });
    void fetchHqAnalyticsAccessEffective()
      .then((data) => {
        if (!cancelled) publishAnalyticsAccess(data);
      })
      .catch(() => {
        if (!cancelled) publishAnalyticsAccess(failClosed());
      });
    return () => {
      cancelled = true;
    };
  }, [auth?.user, legacySessionTick]);

  useEffect(() => {
    const api: InternshipModuleAccessWindowApi = {
      ready,
      config,
      effectiveRoles,
      filterNavItems(items, legacyRoleKey) {
        const merged = mergeFlatNavigationWithAccessCatalog(items, legacyRoleKey);
        const launchDecorated = decorateLaunchPhaseOnNavItems(merged, legacyRoleKey);
        const skipFilter = !permissionsReady;
        return filterNavigationNodesByModuleAccess(launchDecorated, config, effectiveRoles, {
          legacyRoleKey,
          skipFilter,
        });
      },
      canAccessRoute(route, legacyRoleKey) {
        if (!ready) return true;
        const roleKey = String(legacyRoleKey || '').trim();
        // نقش legacy هنوز ست نشده — fail-open تا bootstrap تمام شود
        if (!roleKey) return true;
        const normalized = String(route || '').split('?')[0];
        // تا لود شدن config HQ، با hardcoded ناقص مسیر را قفل نکن
        const launchCfgReady = Boolean(readLaunchConfigFromWindow());
        if (
          launchCfgReady &&
          normalized &&
          !isLegacyRouteLaunched(roleKey, normalized)
        ) {
          return false;
        }
        return canAccessLegacyRoute(route, config, effectiveRoles, roleKey);
      },
      canWriteRoute(route, legacyRoleKey) {
        if (!ready) return false;
        const moduleId = legacyRouteToModuleId(route, effectiveRoles, legacyRoleKey);
        if (!moduleId) return true;
        return canWriteModule(moduleId, config, effectiveRoles);
      },
      fallbackRoute(legacyRoleKey) {
        return fallbackLegacyRouteForRole(legacyRoleKey, config, effectiveRoles);
      },
      moduleIdForRoute(route, legacyRoleKey) {
        return legacyRouteToModuleId(route, effectiveRoles, legacyRoleKey);
      },
    };

    (window as unknown as { __INTERNSHIP_MODULE_ACCESS_API__?: InternshipModuleAccessWindowApi }).__INTERNSHIP_MODULE_ACCESS_API__ =
      api;

    window.dispatchEvent(new CustomEvent(READY_EVENT));
  }, [ready, permissionsReady, config, effectiveRoles]);

  return null;
}

export function moduleAccessLevelForNavItem(
  node: NavItemLike,
  legacyRoleKey: string,
): 'none' | 'read' | 'write' | 'unmapped' {
  const api = (window as unknown as { __INTERNSHIP_MODULE_ACCESS_API__?: InternshipModuleAccessWindowApi })
    .__INTERNSHIP_MODULE_ACCESS_API__;
  if (!api?.ready) return 'unmapped';
  const moduleId = resolveNavigationModuleId(node, api.effectiveRoles, legacyRoleKey);
  if (!moduleId) return 'unmapped';
  return resolveModuleAccessLevel(moduleId, api.config, api.effectiveRoles);
}
