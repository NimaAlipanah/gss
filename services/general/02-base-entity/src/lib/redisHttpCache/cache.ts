import type { Response } from 'express';
import { getHttpRedisClient } from './client.js';

export type CacheGetOrSetResult<T> = {
  value: T;
  fromCache: boolean;
};

export function parseTtlSeconds(raw: string | undefined, fallback: number): number {
  const n = Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), 86_400);
}

export function ttlGeneralHttpCacheSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_GENERAL_SEC, 1800);
}

export function ttlPreregStudentFamilySeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_PRERG_STUDENT_FAMILY_SEC, ttlGeneralHttpCacheSeconds());
}

/** کش نقش‌های eligible بر اساس StudentProfileScope (login / سوییچ نقش کارورزی) */
export function ttlStudentProfileScopeRolesSeconds(): number {
  return parseTtlSeconds(process.env.HTTP_CACHE_TTL_SCOPE_ROLES_SEC, 900);
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const r = getHttpRedisClient();
  if (!r) return null;
  try {
    const raw = await r.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function redisSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const r = getHttpRedisClient();
  if (!r || ttlSeconds < 1) return;
  try {
    await r.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    /* noop */
  }
}

export async function redisDelKeys(keys: string[]): Promise<void> {
  const r = getHttpRedisClient();
  if (!r || keys.length === 0) return;
  try {
    await r.del(...keys.filter(Boolean));
  } catch {
    /* noop */
  }
}

export async function redisDelByPrefix(prefix: string): Promise<void> {
  const r = getHttpRedisClient();
  const p = String(prefix ?? '').trim();
  if (!r || !p) return;
  try {
    let cursor = '0';
    do {
      const [next, keys] = await r.scan(cursor, 'MATCH', `${p}*`, 'COUNT', 128);
      cursor = next;
      if (keys.length > 0) await r.del(...keys);
    } while (cursor !== '0');
  } catch {
    /* noop */
  }
}

export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
  options?: { bypass?: boolean },
): Promise<CacheGetOrSetResult<T>> {
  if (options?.bypass) {
    return { value: await loader(), fromCache: false };
  }
  const cached = await redisGetJson<T>(key);
  if (cached !== null) {
    return { value: cached, fromCache: true };
  }
  const value = await loader();
  void redisSetJson(key, value, ttlSeconds);
  return { value, fromCache: false };
}

export function setHttpCacheHeader(res: Response, fromCache: boolean): void {
  if (String(process.env.HTTP_CACHE_DEBUG_HEADER ?? '1').trim() === '0') return;
  res.setHeader('X-Http-Cache', fromCache ? 'HIT' : 'MISS');
}
