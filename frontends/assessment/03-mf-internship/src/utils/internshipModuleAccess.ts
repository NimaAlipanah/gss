import {
  INTERNSHIP_ACCESS_MODULES,
  moduleById,
  type InternshipAccessModule,
  type InternshipModuleAccessLevel,
  type InternshipRoleScope,
} from '../config/internshipAccessCatalog';
import { orgPathTier } from '../roles';

export type InternshipModuleAccessConfig = {
  byRoleSpec: Record<string, Record<string, InternshipModuleAccessLevel>>;
};

export const MODULE_ACCESS_READ_ONLY_MESSAGE_FA =
  'دسترسی شما به این بخش فقط مشاهده است و امکان ثبت یا تغییر وجود ندارد.';
export const INTERNSHIP_APP_MANAGER_SPEC = 'apps.internship.roles.app-manager';
export const HQ_INTERNSHIP_APP_MANAGER_IR2O2 = `${INTERNSHIP_APP_MANAGER_SPEC}@IR2O2`;
export const HQ_ROLE_ACCESS_MODULE_ID = 'hq_role_access';
export const SCHOOL_ADMIN_ROLE_SPEC = 'roles.admin';

/** نقش‌هایی که از UI مدیریت دسترسی قابل ویرایش نیستند */
export const PROTECTED_MODULE_ACCESS_ROLE_SPECS = [INTERNSHIP_APP_MANAGER_SPEC] as const;

const LEGACY_ROLE_TO_SCOPE: Record<string, InternshipRoleScope> = {
  manager: 'school',
  region_expert: 'region',
  province_expert: 'province',
  hq: 'hq',
  student: 'student',
  supervisor: 'supervisor',
  workshop_expert: 'supervisor',
};

export function normalizeModuleAccessConfig(
  config: InternshipModuleAccessConfig | null | undefined,
): InternshipModuleAccessConfig {
  if (!config?.byRoleSpec) return { byRoleSpec: {} };
  return { byRoleSpec: { ...config.byRoleSpec } };
}

export function parseRoleNotation(entry: string): { roleSpec: string; organPath: string | null } | null {
  const s = String(entry || '').trim();
  if (!s) return null;
  const atIdx = s.indexOf('@');
  if (atIdx === -1) return { roleSpec: s, organPath: null };
  return { roleSpec: s.slice(0, atIdx).trim(), organPath: s.slice(atIdx + 1).trim() || null };
}

export function roleSpecFromNotation(notation: string): string {
  return parseRoleNotation(notation)?.roleSpec ?? String(notation || '').trim();
}

export function isProtectedModuleAccessRoleSpec(roleSpec: string): boolean {
  return PROTECTED_MODULE_ACCESS_ROLE_SPECS.includes(
    roleSpec as (typeof PROTECTED_MODULE_ACCESS_ROLE_SPECS)[number],
  );
}

export function isRoleAccessCatalogNotation(name: string): boolean {
  const spec = roleSpecFromNotation(name).toLowerCase();
  if (spec === SCHOOL_ADMIN_ROLE_SPEC) return true;
  return spec.includes('apps.internship.roles.') || spec.includes('internship.roles.');
}

/** سطح سازمانی نقش از notation کامل IAM */
export function inferRoleScopeFromIamNotation(name: string): InternshipRoleScope | 'unknown' {
  const spec = roleSpecFromNotation(name).toLowerCase();
  const path = parseRoleNotation(name)?.organPath ?? '';

  if (spec.includes('app-manager')) return 'hq';
  if (spec === SCHOOL_ADMIN_ROLE_SPEC) {
    if (!path) return 'school';
    const tier = orgPathTier(path);
    if (tier === 'school') return 'school';
    if (tier === 'hq') return 'hq';
    if (tier === 'province') return 'province';
    if (tier === 'region') return 'region';
    return 'school';
  }
  if (spec.includes('province-expert') || spec.includes('province_expert')) return 'province';
  if (spec.includes('region-expert') || spec.includes('region_expert')) return 'region';
  if (spec.includes('.hq') || spec.endsWith('.hq')) return 'hq';
  if (spec.includes('supervisor')) return 'supervisor';
  if (spec.includes('workshop-expert') || spec.includes('workshop_expert')) return 'supervisor';
  if (spec.includes('student')) return 'student';
  if (spec.includes('manager') || spec.includes('principal') || spec.includes('admin')) return 'school';
  return 'unknown';
}

export function isInternshipAppManager(effectiveRoles: string[]): boolean {
  return effectiveRoles.some((r) => {
    const spec = roleSpecFromNotation(r).toLowerCase();
    const path = parseRoleNotation(r)?.organPath ?? '';
    if (!spec.includes('app-manager')) return false;
    return !path || path.startsWith('IR2O2');
  });
}

export function isInternshipHqExpert(effectiveRoles: string[]): boolean {
  return effectiveRoles.some((r) => {
    const spec = roleSpecFromNotation(r).toLowerCase();
    const path = parseRoleNotation(r)?.organPath ?? '';
    if (spec !== 'apps.internship.roles.hq') return false;
    return !path || path.startsWith('IR2O2');
  });
}

export function canEditConsentLocationTemplate(effectiveRoles: string[]): boolean {
  return isInternshipAppManager(effectiveRoles) || isInternshipHqExpert(effectiveRoles);
}

export function canManageHqRoleAccess(effectiveRoles: string[]): boolean {
  return isInternshipAppManager(effectiveRoles);
}

function normalizeLegacyRoute(route: string): string {
  return String(route || '')
    .trim()
    .replace(/^\/+/, '')
    .split('?')[0];
}

function legacyRouteMatchesModule(legacyRoute: string, mod: InternshipAccessModule): boolean {
  const norm = normalizeLegacyRoute(legacyRoute);
  if (!norm) return false;
  for (const r of mod.legacyRoutes) {
    const base = normalizeLegacyRoute(r);
    if (norm === base || norm.startsWith(`${base}/`)) return true;
  }
  return false;
}

function scopesFromEffectiveRoles(effectiveRoles: string[], legacyRoleKey?: string): Set<InternshipRoleScope> {
  const scopes = new Set<InternshipRoleScope>();
  if (legacyRoleKey && LEGACY_ROLE_TO_SCOPE[legacyRoleKey]) {
    scopes.add(LEGACY_ROLE_TO_SCOPE[legacyRoleKey]!);
  }
  for (const notation of effectiveRoles) {
    const spec = roleSpecFromNotation(notation).toLowerCase();
    if (spec.includes('app-manager') || spec.includes('.hq')) scopes.add('hq');
    if (spec === 'roles.admin' || spec.includes('principal') || spec.includes('manager')) scopes.add('school');
    if (spec.includes('region-expert') || spec.includes('region_expert')) scopes.add('region');
    if (spec.includes('province-expert') || spec.includes('province_expert')) scopes.add('province');
    if (spec.includes('supervisor')) scopes.add('supervisor');
    if (spec.includes('student')) scopes.add('student');
  }
  return scopes;
}

/** legacy route → module id (با اولویت اسکوپ نقش) */
export function legacyRouteToModuleId(
  legacyRoute: string,
  effectiveRoles: string[] = [],
  legacyRoleKey?: string,
): string | null {
  const matching = INTERNSHIP_ACCESS_MODULES.filter((mod) => legacyRouteMatchesModule(legacyRoute, mod));
  if (!matching.length) return null;

  const scopes = scopesFromEffectiveRoles(effectiveRoles, legacyRoleKey);
  const scopePriority: InternshipRoleScope[] = ['hq', 'province', 'region', 'school', 'supervisor', 'student'];

  if (scopes.size > 0) {
    for (const scope of scopePriority) {
      if (!scopes.has(scope)) continue;
      const mod = matching.find((m) => m.scope === scope);
      if (mod) return mod.id;
    }
  }

  return matching[0]?.id ?? null;
}

function resolveLevelForRoleSpec(
  config: InternshipModuleAccessConfig | null | undefined,
  roleSpec: string,
  moduleId: string,
): InternshipModuleAccessLevel | null {
  if (!config?.byRoleSpec) return null;
  const roleMap = config.byRoleSpec[roleSpec];
  if (!roleMap) return null;
  const level = roleMap[moduleId];
  if (level === 'none' || level === 'read' || level === 'write') return level;
  return null;
}

export function resolveModuleAccessLevel(
  moduleId: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
): InternshipModuleAccessLevel {
  if (!effectiveRoles.length) return 'none';

  const mod = moduleById(moduleId);

  if (moduleId === HQ_ROLE_ACCESS_MODULE_ID) {
    return canManageHqRoleAccess(effectiveRoles) ? 'write' : 'none';
  }

  /** ابزارهای HQ (opt-in) فقط با نقش فعال app-manager — نه از ماتریس roles.admin */
  if (mod?.scope === 'hq' && mod.optIn) {
    return isInternshipAppManager(effectiveRoles) ? 'write' : 'none';
  }

  if (isInternshipAppManager(effectiveRoles)) return 'write';

  let best: InternshipModuleAccessLevel = 'none';
  let configured = false;

  for (const notation of effectiveRoles) {
    const parsed = parseRoleNotation(notation);
    if (!parsed) continue;
    const level = resolveLevelForRoleSpec(config, parsed.roleSpec, moduleId);
    if (level === null) continue;
    configured = true;
    if (level === 'write') return 'write';
    if (level === 'read' && best === 'none') best = 'read';
  }

  if (!configured) {
    if (mod?.optIn) return 'none';
    return mod?.defaultReadOnly ? 'read' : 'write';
  }
  return best;
}

export function canViewModule(
  moduleId: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
): boolean {
  const level = resolveModuleAccessLevel(moduleId, config, effectiveRoles);
  return level === 'read' || level === 'write';
}

export function canWriteModule(
  moduleId: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
): boolean {
  return resolveModuleAccessLevel(moduleId, config, effectiveRoles) === 'write';
}

export function canAccessLegacyRoute(
  legacyRoute: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
  legacyRoleKey?: string,
): boolean {
  const route = String(legacyRoute || '').split('?')[0];
  // دیده شدن گزارش‌ها را سیاست زمان اجرا تعیین می‌کند، نه ماتریس opt-in.
  if (route === 'workflows/hq-analytics') return true;
  const moduleId = legacyRouteToModuleId(legacyRoute, effectiveRoles, legacyRoleKey);
  if (!moduleId) return true;
  return canViewModule(moduleId, config, effectiveRoles);
}

export function resolveNavigationModuleId(
  node: { id?: string; route?: string },
  effectiveRoles: string[],
  legacyRoleKey?: string,
): string | null {
  const route = String(node.route || '').split('?')[0];
  if (route) {
    const fromRoute = legacyRouteToModuleId(route, effectiveRoles, legacyRoleKey);
    if (fromRoute) return fromRoute;
  }
  const nodeId = String(node.id || '').trim();
  if (nodeId && moduleById(nodeId)) return nodeId;
  return nodeId || null;
}

export type NavItemLike = {
  route?: string;
  label?: string;
  icon?: string;
  id?: string;
  launchDisabled?: boolean;
  launchHint?: string;
  moduleAccessReadOnly?: boolean;
  query?: Record<string, string>;
  children?: NavItemLike[];
};

export function resolveRoleMatrixCellLevel(
  moduleId: string,
  roleModuleMap: Record<string, InternshipModuleAccessLevel>,
  config: InternshipModuleAccessConfig | null | undefined,
  roleNotation: string,
  roleSpec: string,
): InternshipModuleAccessLevel {
  const saved = roleModuleMap[moduleId];
  if (isProtectedModuleAccessRoleSpec(roleSpec)) {
    const defaults = buildDefaultAppManagerAccess();
    if (saved === 'read' || saved === 'write') return saved;
    return defaults[moduleId] ?? 'write';
  }
  return saved ?? resolveModuleAccessLevel(moduleId, config, roleNotation ? [roleNotation] : []);
}

export function sanitizeModuleAccessDraftForSave(
  draft: InternshipModuleAccessConfig,
  persisted: InternshipModuleAccessConfig | null | undefined,
): InternshipModuleAccessConfig {
  const next: InternshipModuleAccessConfig = {
    byRoleSpec: { ...draft.byRoleSpec },
  };
  for (const spec of PROTECTED_MODULE_ACCESS_ROLE_SPECS) {
    const defaults = buildDefaultAppManagerAccess();
    const persistedMap = persisted?.byRoleSpec?.[spec];
    next.byRoleSpec[spec] = { ...defaults, ...(persistedMap ?? {}) };
    for (const [moduleId, level] of Object.entries(defaults)) {
      if (level === 'write') next.byRoleSpec[spec]![moduleId] = 'write';
    }
  }
  return next;
}

export function filterNavigationNodesByModuleAccess<T extends NavItemLike>(
  nodes: T[],
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
  options?: { skipFilter?: boolean; legacyRoleKey?: string },
): T[] {
  if (options?.skipFilter) return nodes;
  return nodes
    .map((node) => {
      const route = String(node.route || '').split('?')[0];
      if (route === 'workflows/hq-analytics') return node;
      const id = resolveNavigationModuleId(node, effectiveRoles, options?.legacyRoleKey);
      if (!id || !moduleById(id)) return node;
      const level = resolveModuleAccessLevel(id, config, effectiveRoles);
      if (level === 'none') return null;
      if (level === 'read') {
        return { ...node, moduleAccessReadOnly: true, launchHint: node.launchHint || 'فقط مشاهده' };
      }
      return node;
    })
    .filter((n): n is T => n !== null);
}

export function firstAccessibleLegacyRoute(
  candidates: string[],
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
  legacyRoleKey?: string,
): string | null {
  for (const route of candidates) {
    if (canAccessLegacyRoute(route, config, effectiveRoles, legacyRoleKey)) return route;
  }
  return null;
}

export function fallbackLegacyRouteForRole(
  legacyRoleKey: string,
  config: InternshipModuleAccessConfig | null | undefined,
  effectiveRoles: string[],
): string {
  const byRole: Record<string, string[]> = {
    manager: ['timing-permission', 'workflows/permit-monitoring', 'dashboard'],
    region_expert: ['workflows/permit-monitoring', 'timing-approvals', 'dashboard'],
    province_expert: ['workflows/permit-monitoring', 'timing-approvals', 'dashboard'],
    hq: ['workflows/permit-monitoring', 'workflows/hq-runtime', 'timing-approvals', 'dashboard'],
    student: ['dashboard'],
    supervisor: ['dashboard'],
    workshop_expert: ['dashboard'],
  };
  return (
    firstAccessibleLegacyRoute(byRole[legacyRoleKey] ?? ['dashboard'], config, effectiveRoles, legacyRoleKey) ??
    'dashboard'
  );
}

export function buildDefaultAppManagerAccess(): Record<string, InternshipModuleAccessLevel> {
  const map: Record<string, InternshipModuleAccessLevel> = {};
  for (const mod of INTERNSHIP_ACCESS_MODULES) {
    map[mod.id] = 'write';
  }
  return map;
}
