import type { VocationalPathResolver } from './vocational/index.js';
import { cacheGetOrSet, redisGetJson, redisSetJson, vocationalPathCacheKey } from './redisHttpCache/index.js';
import { ttlVocationalPathSeconds } from './redisHttpCache/ttl.js';
import { isRedisConfigured } from './redis.js';

/**
 * L1 in-memory (VocationalPathCache) + L2 Redis برای vocational-check بین replicaهای PM2.
 */
export function wrapVocationalResolverWithRedis(resolver: VocationalPathResolver): VocationalPathResolver {
  return async (paths: string[]) => {
    const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    const out = new Set<string>();
    if (unique.length === 0) return out;

    if (!isRedisConfigured()) {
      return resolver(unique);
    }

    const missing: string[] = [];
    const ttl = ttlVocationalPathSeconds();

    for (const path of unique) {
      const cached = await redisGetJson<{ vocational: boolean }>(vocationalPathCacheKey(path));
      if (cached && typeof cached.vocational === 'boolean') {
        if (cached.vocational) out.add(path);
        continue;
      }
      missing.push(path);
    }

    if (missing.length > 0) {
      const fromSource = await resolver(missing);
      for (const path of missing) {
        const vocational = fromSource.has(path);
        void redisSetJson(vocationalPathCacheKey(path), { vocational }, ttl);
        if (vocational) out.add(path);
      }
    }

    return out;
  };
}

/** کش get-or-set برای lookupهای batch base-entity */
export async function cacheBeLookup<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const { value } = await cacheGetOrSet(key, ttlSeconds, loader);
  return value;
}
