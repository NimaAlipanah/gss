import { createHash } from 'node:crypto';
import { redisDelByPrefix, redisDelKeys } from './cache.js';
import {
  normalizeStudentProfileScope,
  type StudentProfileScope,
} from '../studentProfileScope.js';

const HTTP_CACHE_VERSION = 'v1';

export function preregStudentFamilyRedisKey(natcode: string): string {
  const nat = String(natcode ?? '').replace(/\D/g, '');
  return `be:${HTTP_CACHE_VERSION}:prereg-student-family:${nat}`;
}

export async function invalidatePreregStudentFamilyHttpCache(...nationalCodes: string[]): Promise<void> {
  const keys = nationalCodes
    .map((c) => String(c ?? '').replace(/\D/g, ''))
    .filter((nat) => nat.length >= 8)
    .map((nat) => preregStudentFamilyRedisKey(nat));
  await redisDelKeys([...new Set(keys)]);
}

function personAddressesByNatRedisKey(natcode: string): string {
  const nat = String(natcode ?? '').replace(/\D/g, '');
  return `be:${HTTP_CACHE_VERSION}:person-addresses-by-nat:${nat}`;
}

export async function invalidatePersonAddressesByNatHttpCache(...nationalCodes: string[]): Promise<void> {
  const keys = nationalCodes
    .map((c) => String(c ?? '').replace(/\D/g, ''))
    .filter((nat) => nat.length >= 8)
    .map((nat) => personAddressesByNatRedisKey(nat));
  await redisDelKeys([...new Set(keys)]);
}

export async function invalidatePreregPersonHttpCaches(...nationalCodes: string[]): Promise<void> {
  await invalidatePreregStudentFamilyHttpCache(...nationalCodes);
  await invalidatePersonAddressesByNatHttpCache(...nationalCodes);
}

export function studentProfileScopeCacheToken(scope: StudentProfileScope): string {
  const n = normalizeStudentProfileScope(scope);
  const payload = JSON.stringify({
    academicYear: n.academicYear,
    branch: n.branch,
    meta: n.meta ?? [],
    sida2: n.organ?.sida2 ?? [],
  });
  return createHash('sha256').update(payload).digest('hex').slice(0, 24);
}

export function studentProfileScopeRolesRedisKey(personId: string, scopeToken: string): string {
  const id = String(personId ?? '').trim();
  const token = String(scopeToken ?? '').trim();
  return `be:${HTTP_CACHE_VERSION}:scope-roles:${id}:${token}`;
}

/** بعد از تغییر upro.person_organ_profiles برای یک شخص */
export async function invalidateStudentProfileScopeRoleCacheForPerson(
  ...personRandIds: string[]
): Promise<void> {
  const ids = [...new Set(personRandIds.map((id) => String(id ?? '').trim()).filter(Boolean))];
  for (const id of ids) {
    await redisDelByPrefix(`be:${HTTP_CACHE_VERSION}:scope-roles:${id}:`);
  }
}

export function organHierarchyRedisKey(query: {
  parentPath?: string;
  userPath?: string;
  userLevel?: string;
  vocationalOnly?: boolean;
}): string {
  const parentPath = String(query.parentPath ?? '').trim();
  const userPath = String(query.userPath ?? '').trim();
  const userLevel = String(query.userLevel ?? '').trim();
  const vocationalOnly = query.vocationalOnly ? 'voc' : 'all';
  const effectivePath =
    parentPath ||
    userPath ||
    (userLevel === 'hq' || userLevel === '0' ? 'IR2O2' : '');
  return `be:${HTTP_CACHE_VERSION}:org-hierarchy:${effectivePath}:${userLevel}:${vocationalOnly}`;
}
