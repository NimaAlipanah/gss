/**
 * فازبندی لانچ — هم‌تراز با legacy-prototype/helper/config/launchPhases.js
 */

import type { InternshipLaunchPhasesDocument } from './api/hqRuntime';

export const CURRENT_LAUNCH_PHASE = 'location_registration' as const;
export const UNLAUNCHED_NAV_VISIBILITY = 'dimmed' as const;

export const IMPLIED_LAUNCH_CHILD_ROUTES: Record<string, string | string[]> = {
  'timing-approvals-detail': 'timing-approvals',
  'timing-permission-create': 'timing-permission',
  'class-classification': 'classes',
  'class-detail': 'classes',
  'admin-staff-assignment': 'hr',
  'admin-staff-assignment-form': 'admin-staff-assignment',
  'reports-create': 'reports',
  'reports-detail': ['reports', 'reports-review', 'reports-list'],
  'centers-detail': 'centers',
  'centers-experiences-queue': 'centers',
  'experiences-review': 'centers',
  'course-experience': ['location', 'centers'],
  experiences: ['location', 'centers'],
};

const HARDCODED_LAUNCHED_ROUTES_BY_PHASE: Record<string, Record<string, string[]>> = {
  location_registration: {
    manager: [
      'dashboard',
      'location-review',
      'students-directory',
      'classes',
      'class-classification',
      'class-detail',
      'hr',
      'admin-staff-assignment',
      'admin-staff-assignment-form',
      'reports-review',
      'reports-detail',
      'timing-permission',
      'timing-permission-create',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'certificate-issue',
      'grades',
      'action-feedback',
    ],
    region_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'admin-staff-region-review',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    province_expert: [
      'dashboard',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    hq: [
      'dashboard',
      'timing-approvals',
      'timing-approvals-detail',
      'workflows/hq-analytics',
      'workflows/permit-monitoring',
      'workflows/permit-verify',
      'workflows/hq-runtime',
      'workflows/hq-impersonate',
      'workflows/hq-role-access',
      'workflows/hq-reset',
      'workflows/hq-users',
      'centers',
      'centers-detail',
      'survey-results',
      'reports-list',
      'reports-detail',
      'action-feedback',
    ],
    student: ['dashboard', 'location', 'reports', 'reports-create', 'reports-detail', 'experiences', 'certificate'],
    supervisor: ['dashboard', 'reports-review', 'reports-detail'],
    workshop_expert: ['dashboard', 'reports-review', 'reports-detail'],
  },
};

function readLaunchConfigFromWindow(): InternshipLaunchPhasesDocument | null {
  if (typeof window === 'undefined') return null;
  const cfg = (window as unknown as { __INTERNSHIP_LAUNCH_CONFIG__?: InternshipLaunchPhasesDocument })
    .__INTERNSHIP_LAUNCH_CONFIG__;
  if (!cfg?.currentLaunchPhase) return null;
  return cfg;
}

function launchedRoutesForRole(roleKey: string): string[] {
  const cfg = readLaunchConfigFromWindow();
  const phaseKey = cfg?.currentLaunchPhase ?? CURRENT_LAUNCH_PHASE;
  const phaseRoutes =
    cfg?.launchedRoutesByPhase?.[phaseKey] ?? HARDCODED_LAUNCHED_ROUTES_BY_PHASE[phaseKey];
  return phaseRoutes?.[roleKey] ?? ['dashboard'];
}

/** برای پل moduleAccess — همان منطق legacy isRouteLaunched */
export function isLegacyRouteLaunched(roleKey: string, route: string): boolean {
  const normalized = String(route || '').split('?')[0]!;
  if (!normalized) return true;
  if (
    normalized === 'workflows/hq-analytics' &&
    (roleKey === 'hq' || roleKey === 'region_expert' || roleKey === 'province_expert')
  ) {
    return true;
  }
  const routes = launchedRoutesForRole(roleKey);
  if (routes.includes('*')) return true;
  if (routes.includes(normalized)) return true;
  const parentRoute = IMPLIED_LAUNCH_CHILD_ROUTES[normalized];
  if (Array.isArray(parentRoute)) {
    return parentRoute.some((p) => routes.includes(p));
  }
  return !!(parentRoute && routes.includes(parentRoute));
}

export function isRouteLaunched(roleKey: string, route: string): boolean {
  return isLegacyRouteLaunched(roleKey, route);
}

export interface LaunchNavItem {
  path: string;
  label: string;
  icon: string;
  launchDisabled?: boolean;
  launchHint?: string;
}

export function sortNavItemsActiveFirst<T extends { launchDisabled?: boolean }>(items: T[]): T[] {
  const active: T[] = [];
  const disabled: T[] = [];
  for (const item of items) {
    if (item.launchDisabled) disabled.push(item);
    else active.push(item);
  }
  return [...active, ...disabled];
}

export function decorateNavItemsForLaunch(roleKey: string, items: LaunchNavItem[]): LaunchNavItem[] {
  const visibility = readLaunchConfigFromWindow()?.unlaunchedNavVisibility ?? UNLAUNCHED_NAV_VISIBILITY;
  const result = items.reduce<LaunchNavItem[]>((acc, item) => {
    const routeKey = item.path.replace(/^\//, '');
    if (isRouteLaunched(roleKey, routeKey)) {
      acc.push(item);
      return acc;
    }
    if (visibility === 'hidden') return acc;
    acc.push({
      ...item,
      launchDisabled: true,
      launchHint: 'به‌زودی — در فاز بعدی فعال می‌شود',
    });
    return acc;
  }, []);
  return sortNavItemsActiveFirst(result);
}
