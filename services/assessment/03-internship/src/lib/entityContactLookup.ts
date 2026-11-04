import {
  getBaseEntityInternalClient,
  type ExpertLookupRole,
  type PersonBrief,
} from './baseEntityInternalClient.js';
import {
  beCellphonesCacheKey,
  beExpertPersonIdsCacheKey,
  beOrganLocalIdsCacheKey,
  beOrganNamesCacheKey,
  bePersonBriefsCacheKey,
  beSchoolPathsForManagersCacheKey,
} from './redisHttpCache/internshipCacheKeys.js';
import {
  ttlBeExpertLookupSeconds,
  ttlBeOrganPathsSeconds,
  ttlBePersonBriefsSeconds,
  ttlBePersonContactsSeconds,
} from './redisHttpCache/ttl.js';
import { cacheBeLookup } from './redisBeLookupCache.js';

export type { PersonBrief };

const client = () => getBaseEntityInternalClient();

export async function findCellphonesForPersonIds(personIds: string[]): Promise<string[]> {
  const ids = [...new Set(personIds.map((id) => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) return [];
  return cacheBeLookup(beCellphonesCacheKey(ids), ttlBePersonContactsSeconds(), () =>
    client().findCellphonesForPersonIds(ids),
  );
}

export async function fetchPersonBriefsByRandIds(
  personIds: string[],
): Promise<Map<string, PersonBrief>> {
  const ids = [...new Set(personIds.map((id) => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) return new Map();
  const record = await cacheBeLookup(bePersonBriefsCacheKey(ids), ttlBePersonBriefsSeconds(), async () => {
    const map = await client().fetchPersonBriefsByRandIds(ids);
    return Object.fromEntries(map.entries());
  });
  return new Map(Object.entries(record ?? {}));
}

export async function resolveSchoolOrgPathsForManagers(
  managerPersonIds: string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(managerPersonIds.map((id) => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) return new Map();
  const record = await cacheBeLookup(beSchoolPathsForManagersCacheKey(ids), ttlBePersonBriefsSeconds(), async () => {
    const map = await client().resolveSchoolOrgPathsForManagers(ids);
    return Object.fromEntries(map.entries());
  });
  return new Map(Object.entries(record ?? {}));
}

export async function resolveSchoolOrgPathForManager(managerPersonId: string): Promise<string | null> {
  const map = await resolveSchoolOrgPathsForManagers([managerPersonId]);
  return map.get(String(managerPersonId || '').trim()) || null;
}

export async function fetchOrganLocalIdsByPaths(orgPaths: string[]): Promise<Map<string, string>> {
  const paths = [...new Set(orgPaths.map((p) => String(p || '').trim()).filter(Boolean))];
  if (!paths.length) return new Map();
  const record = await cacheBeLookup(beOrganLocalIdsCacheKey(paths), ttlBeOrganPathsSeconds(), async () => {
    const map = await client().fetchOrganLocalIdsByPaths(paths);
    return Object.fromEntries(map.entries());
  });
  return new Map(Object.entries(record ?? {}));
}

export async function fetchOrganNamesByPaths(orgPaths: string[]): Promise<Map<string, string>> {
  const paths = [...new Set(orgPaths.map((p) => String(p || '').trim()).filter(Boolean))];
  if (!paths.length) return new Map();
  const record = await cacheBeLookup(beOrganNamesCacheKey(paths), ttlBeOrganPathsSeconds(), async () => {
    const map = await client().fetchOrganNamesByPaths(paths);
    return Object.fromEntries(map.entries());
  });
  return new Map(Object.entries(record ?? {}));
}

export async function findExpertPersonIds(
  role: ExpertLookupRole,
  schoolOrgPath: string,
): Promise<string[]> {
  const path = String(schoolOrgPath || '').trim();
  if (!path) return [];
  return cacheBeLookup(beExpertPersonIdsCacheKey(role, path), ttlBeExpertLookupSeconds(), () =>
    client().findExpertPersonIds(role, path),
  );
}

export function devFallbackNotifyPhone(): string {
  const raw = String(process.env.INTERNSHIP_NOTIFY_DEV_FALLBACK_PHONE || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('98') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('9') && digits.length === 10) return `0${digits}`;
  return /^09\d{9}$/.test(digits) ? digits : '';
}
