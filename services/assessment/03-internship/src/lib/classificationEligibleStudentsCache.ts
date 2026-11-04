import {
  cacheGetOrSet,
  classificationEligibleStudentsCacheKey,
  invalidateClassificationEligibleStudentsCacheKeys,
} from './redisHttpCache/index.js';
import { ttlClassificationEligibleStudentsSeconds } from './redisHttpCache/ttl.js';

type MemEntry<T> = { expiresAt: number; value: T };

const memByKey = new Map<string, MemEntry<unknown[]>>();
const memBySchoolPrefix = new Map<string, Set<string>>();

function memTtlMs(): number {
  return ttlClassificationEligibleStudentsSeconds() * 1000;
}

function trackMemKey(schoolOrgPath: string, key: string): void {
  const school = String(schoolOrgPath ?? '').trim();
  if (!school) return;
  let keys = memBySchoolPrefix.get(school);
  if (!keys) {
    keys = new Set<string>();
    memBySchoolPrefix.set(school, keys);
  }
  keys.add(key);
}

function readMem<T>(key: string): T | null {
  const hit = memByKey.get(key);
  if (!hit) return null;
  if (Date.now() >= hit.expiresAt) {
    memByKey.delete(key);
    return null;
  }
  return hit.value as T;
}

function writeMem(key: string, schoolOrgPath: string, value: unknown[]): void {
  memByKey.set(key, { expiresAt: Date.now() + memTtlMs(), value });
  trackMemKey(schoolOrgPath, key);
}

export async function getClassificationEligibleStudentsCached<T>(
  input: {
    schoolOrgPath: string;
    coursePermissionId: string;
    excludeOperationalClassId?: string;
  },
  loader: () => Promise<T[]>,
  options?: { bypass?: boolean },
): Promise<{ value: T[]; fromCache: boolean }> {
  const key = classificationEligibleStudentsCacheKey(input);
  if (options?.bypass) {
    const value = await loader();
    writeMem(key, input.schoolOrgPath, value);
    return { value, fromCache: false };
  }

  const memHit = readMem<T[]>(key);
  if (memHit) {
    return { value: memHit, fromCache: true };
  }

  const { value, fromCache } = await cacheGetOrSet(key, ttlClassificationEligibleStudentsSeconds(), loader, options);
  writeMem(key, input.schoolOrgPath, value);
  return { value, fromCache };
}

/** پس از ذخیره/ویرایش کلاس — eligible-students همان مدرسه stale می‌شود. */
export async function invalidateClassificationEligibleStudentsCache(
  schoolOrgPath: string,
): Promise<void> {
  const school = String(schoolOrgPath ?? '').trim();
  if (!school) return;

  const keys = memBySchoolPrefix.get(school);
  if (keys) {
    for (const key of keys) memByKey.delete(key);
    memBySchoolPrefix.delete(school);
  }

  await invalidateClassificationEligibleStudentsCacheKeys(school);
}
