import { QueryTypes } from 'sequelize';
import { ssoSequelize } from '../config/database';
import { parseRoleNotation } from './roleNotation';

export type AppRoleRowDto = {
  id: number;
  name: string;
  title: string | null;
  description: string | null;
};

type IamRoleNameRow = {
  name: string;
  title: string | null;
  description: string | null;
};

let iamRoleNamesCache: Map<string, IamRoleNameRow> | null = null;
let iamRoleNamesCacheAt = 0;
const IAM_ROLE_NAMES_CACHE_MS = 60_000;

function normalizeLookupKey(key: string): string {
  return String(key || '')
    .trim()
    .replace(/\u200c/g, '')
    .toLowerCase();
}

/** کلیدهای ممکن برای جستجو در iam_role_names — از مشخص تا branch کوتاه */
export function iamRoleNameLookupKeys(roleNotation: string): string[] {
  const full = String(roleNotation || '').trim();
  if (!full) return [];

  const parsed = parseRoleNotation(full);
  const roleSpec = (parsed?.roleSpec ?? full.split('@')[0]?.trim() ?? '').trim();
  if (!roleSpec) return [];

  const keys = new Set<string>();
  keys.add(roleSpec);

  const segments = roleSpec.split('.').filter(Boolean);
  const last = segments[segments.length - 1];
  if (last) keys.add(last);

  if (segments.length >= 2) {
    keys.add(segments.slice(-2).join('.'));
  }
  if (segments.length >= 3) {
    keys.add(segments.slice(-3).join('.'));
  }

  if (roleSpec.startsWith('roles.')) {
    const short = roleSpec.slice('roles.'.length);
    if (short) keys.add(short);
  }

  return Array.from(keys).filter(Boolean);
}

export function isWeakEnglishRoleTitle(title: string | null | undefined): boolean {
  const t = String(title ?? '').trim();
  if (!t) return true;
  if (/^[\x00-\x7F0-9\s._-]+$/.test(t)) return true;
  return false;
}

function pickIamRoleNameRow(
  roleNotation: string,
  byKey: Map<string, IamRoleNameRow>,
): IamRoleNameRow | null {
  for (const key of iamRoleNameLookupKeys(roleNotation)) {
    const row = byKey.get(normalizeLookupKey(key));
    if (row?.title?.trim()) return row;
  }
  return null;
}

export function resolveRoleDisplayTitle(
  roleNotation: string,
  roleRowTitle: string | null | undefined,
  roleRowDescription: string | null | undefined,
  iamByKey: Map<string, IamRoleNameRow>,
): { title: string | null; description: string | null } {
  const rowTitle = String(roleRowTitle ?? '').trim();
  const iamRow = pickIamRoleNameRow(roleNotation, iamByKey);

  let title: string | null = null;
  if (rowTitle && !isWeakEnglishRoleTitle(rowTitle)) {
    title = rowTitle;
  } else if (iamRow?.title?.trim()) {
    title = iamRow.title.trim();
  } else if (rowTitle) {
    title = rowTitle;
  }

  const rowDesc = String(roleRowDescription ?? '').trim();
  const iamDesc = String(iamRow?.description ?? '').trim();
  let description: string | null = rowDesc || iamDesc || null;
  if (description === 'iam_apps.related_roles' && iamDesc) {
    description = iamDesc;
  }

  return { title, description };
}

export async function loadIamRoleNamesMap(force = false): Promise<Map<string, IamRoleNameRow>> {
  const now = Date.now();
  if (!force && iamRoleNamesCache && now - iamRoleNamesCacheAt < IAM_ROLE_NAMES_CACHE_MS) {
    return iamRoleNamesCache;
  }

  const rows = await ssoSequelize.query<IamRoleNameRow>(
    `SELECT name, title, description FROM iam_role_names ORDER BY name ASC`,
    { type: QueryTypes.SELECT },
  );

  const map = new Map<string, IamRoleNameRow>();
  for (const row of rows ?? []) {
    const name = String(row.name ?? '').trim();
    if (!name) continue;
    map.set(normalizeLookupKey(name), {
      name,
      title: row.title ?? null,
      description: row.description ?? null,
    });
  }

  iamRoleNamesCache = map;
  iamRoleNamesCacheAt = now;
  return map;
}

export async function enrichAppRolesWithIamTitles(roles: AppRoleRowDto[]): Promise<AppRoleRowDto[]> {
  if (!roles.length) return roles;
  const iamByKey = await loadIamRoleNamesMap();
  return roles.map((role) => {
    const resolved = resolveRoleDisplayTitle(role.name, role.title, role.description, iamByKey);
    return {
      ...role,
      title: resolved.title,
      description: resolved.description,
    };
  });
}

/** برای تست — پاک کردن cache در-memory */
export function resetIamRoleNamesCacheForTests(): void {
  iamRoleNamesCache = null;
  iamRoleNamesCacheAt = 0;
}
