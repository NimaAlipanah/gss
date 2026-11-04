import type { VocationalPathResolver } from './filter.js';
import type { OrganSida2Criteria } from './organSida2Scope.js';

export type HttpVocationalResolverOptions = {
  baseEntityBaseUrl: string;
  internalSecret?: string;
  fetchFn?: typeof fetch;
  chunkSize?: number;
  sida2Criteria?: OrganSida2Criteria;
};

export type HttpOrganSida2ScopeResolverOptions = {
  baseEntityBaseUrl: string;
  internalSecret?: string;
  fetchFn?: typeof fetch;
  chunkSize?: number;
  sida2Criteria: OrganSida2Criteria;
};

function normalizeBaseUrl(url: string): string {
  return String(url || '')
    .trim()
    .replace(/\/+$/, '');
}

function resolveInternalSecret(explicit?: string): string {
  const v = String(explicit ?? '').trim();
  if (v) return v;
  return (
    String(process.env.BASE_ENTITY_INTERNAL_SECRET ?? '').trim() ||
    String(process.env.INTERNAL_API_SECRET ?? '').trim() ||
    ''
  );
}

export function createHttpOrganSida2ScopePathResolver(
  opts: HttpOrganSida2ScopeResolverOptions,
): VocationalPathResolver {
  const base = normalizeBaseUrl(opts.baseEntityBaseUrl);
  const fetchFn = opts.fetchFn ?? fetch;
  const chunkSize = opts.chunkSize ?? 48;
  const internalSecret = resolveInternalSecret(opts.internalSecret);
  const sida2 = opts.sida2Criteria;

  return async (paths: string[]) => {
    const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    const out = new Set<string>();
    if (!base || unique.length === 0 || !sida2.length) return out;
    if (!internalSecret) {
      throw new Error('organ-sida2-scope/check-paths requires BASE_ENTITY_INTERNAL_SECRET');
    }

    for (let i = 0; i < unique.length; i += chunkSize) {
      const chunk = unique.slice(i, i + chunkSize);
      const res = await fetchFn(`${base}/api/v1/base-entity/internal/lookup/organ-sida2-scope/check-paths`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Internal-Secret': internalSecret,
        },
        body: JSON.stringify({ paths: chunk, sida2 }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: Record<string, boolean>;
        message?: string;
      } | null;
      if (!res.ok || !json?.ok || !json.data) {
        throw new Error(json?.message || `base-entity organ-sida2-scope failed (HTTP ${res.status})`);
      }
      for (const path of chunk) {
        if (json.data[path] === true) out.add(path);
      }
    }

    return out;
  };
}

export function createHttpVocationalPathResolver(
  opts: HttpVocationalResolverOptions,
): VocationalPathResolver {
  if (opts.sida2Criteria?.length) {
    return createHttpOrganSida2ScopePathResolver({
      baseEntityBaseUrl: opts.baseEntityBaseUrl,
      internalSecret: opts.internalSecret,
      fetchFn: opts.fetchFn,
      chunkSize: opts.chunkSize,
      sida2Criteria: opts.sida2Criteria,
    });
  }
  const base = normalizeBaseUrl(opts.baseEntityBaseUrl);
  const fetchFn = opts.fetchFn ?? fetch;
  const chunkSize = opts.chunkSize ?? 48;
  const internalSecret = resolveInternalSecret(opts.internalSecret);

  return async (paths: string[]) => {
    const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    const out = new Set<string>();
    if (!base || unique.length === 0) return out;

    for (let i = 0; i < unique.length; i += chunkSize) {
      const chunk = unique.slice(i, i + chunkSize);

      if (internalSecret) {
        const res = await fetchFn(`${base}/api/v1/base-entity/internal/lookup/vocational-check`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Internal-Secret': internalSecret,
          },
          body: JSON.stringify({ paths: chunk }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          data?: Record<string, boolean>;
          message?: string;
        } | null;
        if (!res.ok || !json?.ok || !json.data) {
          throw new Error(
            json?.message || `base-entity internal vocational-check failed (HTTP ${res.status})`,
          );
        }
        for (const path of chunk) {
          if (json.data[path] === true) out.add(path);
        }
        continue;
      }

      const qs = encodeURIComponent(chunk.join(','));
      const url = `${base}/api/v1/base-entity/organs/vocational-check?paths=${qs}`;
      const res = await fetchFn(url, { method: 'GET', headers: { Accept: 'application/json' } });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: Record<string, boolean>;
      } | null;
      if (!res.ok || !json?.ok || !json.data) {
        throw new Error(`base-entity vocational-check failed (HTTP ${res.status})`);
      }
      for (const path of chunk) {
        if (json.data[path] === true) out.add(path);
      }
    }

    return out;
  };
}
