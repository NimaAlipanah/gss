import {
  modulesForRoleAccessMatrix,
  type InternshipAccessModule,
  type InternshipRoleScope,
} from '../config/internshipAccessCatalog';
import type { NavItemLike } from './internshipModuleAccess';

const LEGACY_ROLE_TO_SCOPE: Record<string, InternshipRoleScope> = {
  manager: 'school',
  region_expert: 'region',
  province_expert: 'province',
  hq: 'hq',
  student: 'student',
  supervisor: 'supervisor',
  workshop_expert: 'supervisor',
};

function normalizeRouteKey(route: string): string {
  return String(route || '')
    .split('?')[0]!
    .replace(/^\/+/, '')
    .toLowerCase();
}

function nodeRouteKey(node: NavItemLike): string {
  return normalizeRouteKey(String(node.route || ''));
}

function nodeModuleKey(node: NavItemLike): string {
  return String(node.id || '').trim().toLowerCase();
}

export function catalogModuleToNavigationNode(mod: InternshipAccessModule): NavItemLike | null {
  const route = mod.legacyRoutes?.[0];
  if (!route) return null;
  return {
    id: mod.id,
    label: mod.label,
    icon: mod.icon,
    route,
  };
}

/** ماژول‌هایی که در ماتریس hq-role-access برای این نقش لِگاسی قابل تنظیم‌اند */
export function resolveCatalogModulesForLegacyStaff(legacyRole: string): InternshipAccessModule[] {
  const scope = LEGACY_ROLE_TO_SCOPE[legacyRole];
  return scope ? modulesForRoleAccessMatrix(scope) : [];
}

/**
 * آیتم‌های کاتالوگ ماتریس دسترسی را به منوی سایدبار اضافه می‌کند تا فیلتر moduleAccess
 * همان چیزی را نشان دهد که در hq-role-access تنظیم شده است.
 */
export function mergeFlatNavigationWithAccessCatalog(
  items: NavItemLike[],
  legacyRole: string,
): NavItemLike[] {
  if (!legacyRole || legacyRole === 'student') return items;

  const catalogModules = resolveCatalogModulesForLegacyStaff(legacyRole);
  if (!catalogModules.length) return items;

  const existingRoutes = new Set<string>();
  const existingIds = new Set<string>();

  for (const node of items) {
    const rk = nodeRouteKey(node);
    if (rk) existingRoutes.add(rk);
    const ik = nodeModuleKey(node);
    if (ik) existingIds.add(ik);
  }

  const additions: NavItemLike[] = [];
  for (const mod of catalogModules) {
    const routes = (mod.legacyRoutes || []).map(normalizeRouteKey).filter(Boolean);
    // اگر هر مسیر ماژول از قبل در منو هست (مثلاً hr)، آیتم تکراری با مسیر اول (مثلاً staff-assignment) نساز
    if (routes.some((rk) => existingRoutes.has(rk))) continue;
    const node = catalogModuleToNavigationNode(mod);
    if (!node) continue;
    const rk = nodeRouteKey(node);
    const ik = nodeModuleKey(node);
    if ((rk && existingRoutes.has(rk)) || (ik && existingIds.has(ik))) continue;
    additions.push(node);
    if (rk) existingRoutes.add(rk);
    if (ik) existingIds.add(ik);
  }

  if (!additions.length) return items;

  const hqInsertIdx = items.findIndex((n) => String(n.route || '').startsWith('workflows/hq-'));
  if (hqInsertIdx >= 0) {
    return [...items.slice(0, hqInsertIdx), ...additions, ...items.slice(hqInsertIdx)];
  }

  const dashIdx = items.findIndex((n) => n.route === 'dashboard');
  const insertAt = dashIdx >= 0 ? dashIdx + 1 : 0;
  return [...items.slice(0, insertAt), ...additions, ...items.slice(insertAt)];
}
