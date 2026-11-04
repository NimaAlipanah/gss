import type { VocationalPathResolver } from './filter.js';

export type VocationalPathCacheOptions = {
  ttlMs?: number;
  maxEntries?: number;
};

type CacheEntry = { vocational: boolean; expiresAt: number };

export class VocationalPathCache {
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly map = new Map<string, CacheEntry>();

  constructor(opts?: VocationalPathCacheOptions) {
    this.ttlMs = opts?.ttlMs ?? 5 * 60 * 1000;
    this.maxEntries = opts?.maxEntries ?? 20_000;
  }

  wrap(resolver: VocationalPathResolver): VocationalPathResolver {
    return async (paths: string[]) => this.resolve(paths, resolver);
  }

  async resolve(paths: string[], resolver: VocationalPathResolver): Promise<Set<string>> {
    const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    const out = new Set<string>();
    const missing: string[] = [];
    const now = Date.now();

    for (const path of unique) {
      const hit = this.map.get(path);
      if (hit && hit.expiresAt > now) {
        if (hit.vocational) out.add(path);
        continue;
      }
      if (hit) this.map.delete(path);
      missing.push(path);
    }

    if (missing.length > 0) {
      const fromSource = await resolver(missing);
      for (const path of missing) {
        const vocational = fromSource.has(path);
        this.set(path, vocational);
        if (vocational) out.add(path);
      }
    }

    return out;
  }

  private set(path: string, vocational: boolean): void {
    if (this.map.size >= this.maxEntries) {
      const firstKey = this.map.keys().next().value;
      if (firstKey) this.map.delete(firstKey);
    }
    this.map.set(path, { vocational, expiresAt: Date.now() + this.ttlMs });
  }
}
