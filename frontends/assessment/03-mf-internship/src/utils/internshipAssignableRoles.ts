import { getInternshipRoleDisplayLabel } from './internshipRoleDisplay';
import { orgPathTier } from '../roles';

export type OrganLevel = 'province' | 'district';

export interface AssignableRoleRow {
  id: number;
  name: string;
  title: string | null;
  description?: string | null;
}

const NON_ASSIGNABLE_FRAGMENTS = [
  'app-manager',
  'roles.student',
  'roles.admin',
  '.principal',
  'roles.principal',
  '.student',
  'supervisor',
  'workshop-expert',
  'workshop_expert',
];

/** شناسهٔ دامنه در IAM/UPRO — همان مقداری که به GET /profiles?branch_base=... پاس می‌شود. */
export const INTERNSHIP_PROFILE_BRANCH_BASE = 'internship';

export function matchesIamBranchBase(name: string, branchBase: string): boolean {
  const s = String(name || '').trim().toLowerCase();
  const slug = String(branchBase || '').trim().toLowerCase();
  if (!slug) return false;
  return s.startsWith(`apps.${slug}`) || s.startsWith(`${slug}.`);
}

export function isInternshipRoleNotation(name: string): boolean {
  return matchesIamBranchBase(name, INTERNSHIP_PROFILE_BRANCH_BASE);
}

export function isAssignableInternshipRole(name: string): boolean {
  if (!isInternshipRoleNotation(name)) return false;
  const spec = roleBranchSpec(name).toLowerCase();
  return !NON_ASSIGNABLE_FRAGMENTS.some((frag) => spec.includes(frag));
}

export function roleBranchSpec(name: string): string {
  const s = String(name || '').trim();
  const at = s.indexOf('@');
  return at >= 0 ? s.slice(0, at) : s;
}

export function roleOrganPathFromNotation(name: string): string | null {
  const at = String(name || '').indexOf('@');
  if (at < 0) return null;
  return String(name).slice(at + 1).trim() || null;
}

export function normalizeOrganPath(path: string | null | undefined): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

export const IAM_PROVINCE_LEVEL_PATH = 'IR2O2O(3)';
export const IAM_DISTRICT_LEVEL_PATH = 'IR2O2O(4)';

export function isIamLevelTemplatePath(path: string): boolean {
  const p = normalizeOrganPath(path);
  return /\(\d+\)$/.test(p);
}

function iamLevelPathForOrganLevel(level: OrganLevel): string {
  return level === 'province' ? IAM_PROVINCE_LEVEL_PATH : IAM_DISTRICT_LEVEL_PATH;
}

function roleMatchesOrganAssignment(roleName: string, organPath: string, level: OrganLevel): boolean {
  const rp = roleOrganPathFromNotation(roleName);
  if (!rp) return false;
  const normRolePath = normalizeOrganPath(rp);
  if (normRolePath === organPath) return true;
  return normRolePath === normalizeOrganPath(iamLevelPathForOrganLevel(level));
}

function isWeakEnglishTitle(title: string | null | undefined): boolean {
  const t = String(title || '').trim();
  if (!t) return true;
  return /^[\x00-\x7F0-9\s._-]+$/.test(t);
}

export function roleDisplayLabel(role: AssignableRoleRow): string {
  const t = role.title?.trim();
  if (t && !isWeakEnglishTitle(t)) return t;
  return getInternshipRoleDisplayLabel(role.name);
}

function pickBetterRole(a: AssignableRoleRow, b: AssignableRoleRow): AssignableRoleRow {
  const score = (r: AssignableRoleRow) => {
    let s = 0;
    if (roleOrganPathFromNotation(r.name)) s += 10;
    if (r.title?.trim() && !isWeakEnglishTitle(r.title)) s += 5;
    if (r.id > 0) s += 2;
    return s;
  };
  return score(b) > score(a) ? b : a;
}

function dedupeByDisplayLabel(roles: AssignableRoleRow[]): AssignableRoleRow[] {
  const byLabel = new Map<string, AssignableRoleRow>();
  for (const r of roles) {
    const label = roleDisplayLabel(r);
    const prev = byLabel.get(label);
    byLabel.set(label, prev ? pickBetterRole(prev, r) : r);
  }
  return Array.from(byLabel.values());
}

export function filterRolesForOrganAssignment(
  roles: AssignableRoleRow[],
  organPath: string | null | undefined,
  level: OrganLevel,
): AssignableRoleRow[] {
  const organ = normalizeOrganPath(organPath);
  if (!organ) return [];

  const tier = orgPathTier(organ);
  if (level === 'province' && tier !== 'province') return [];
  if (level === 'district' && tier !== 'region') return [];

  const pathBound = roles.filter((r) => {
    if (!isAssignableInternshipRole(r.name)) return false;
    return roleMatchesOrganAssignment(r.name, organ, level);
  });

  return dedupeByDisplayLabel(pathBound).sort((a, b) =>
    roleDisplayLabel(a).localeCompare(roleDisplayLabel(b), 'fa'),
  );
}

export function resolveUproBranch(roleName: string, _organPath?: string | null): string {
  return roleBranchSpec(String(roleName || '').trim());
}

export function filterProfilesForOrganScope<T extends { orPath?: string[] | null; or_path?: string[] | null }>(
  profiles: T[],
  organPath: string | null | undefined,
  level: OrganLevel,
): T[] {
  const organ = normalizeOrganPath(organPath);
  if (!organ) return [];
  return profiles.filter((p) => {
    const path = p.orPath ?? p.or_path ?? null;
    if (!Array.isArray(path) || path.length === 0) return false;
    const normSegments = path.map((seg) => normalizeOrganPath(seg));
    if (level === 'province') {
      return normSegments.length === 1 && normSegments[0] === organ;
    }
    return (
      (normSegments.length === 1 && normSegments[0] === organ) ||
      (normSegments.length >= 2 && normSegments[normSegments.length - 1] === organ)
    );
  });
}

/** یک نقش منطقی IAM (مثلاً region-expert) — چند ردیف با @path یا بدون title ادغام می‌شوند. */
export function dedupeInternshipAccessCatalogRoles(roles: AssignableRoleRow[]): AssignableRoleRow[] {
  const bySpec = new Map<string, AssignableRoleRow>();
  for (const row of roles) {
    const name = String(row.name || '').trim();
    if (!name) continue;
    const spec = roleBranchSpec(name).toLowerCase();
    if (!spec) continue;
    const existing = bySpec.get(spec);
    bySpec.set(spec, existing ? pickBetterRole(existing, row) : row);
  }
  return Array.from(bySpec.values()).sort((a, b) =>
    roleDisplayLabel(a).localeCompare(roleDisplayLabel(b), 'fa'),
  );
}

export function mergeAssignableRoles(
  ...sources: Array<AssignableRoleRow[] | undefined | null>
): AssignableRoleRow[] {
  const byName = new Map<string, AssignableRoleRow>();
  for (const list of sources) {
    if (!Array.isArray(list)) continue;
    for (const row of list) {
      const name = String(row.name || '').trim();
      if (!name || !isAssignableInternshipRole(name)) continue;
      const existing = byName.get(name);
      if (!existing) {
        byName.set(name, {
          id: row.id,
          name,
          title: row.title ?? null,
          description: row.description ?? null,
        });
        continue;
      }
      byName.set(name, pickBetterRole(existing, row));
    }
  }
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name, 'fa'));
}
