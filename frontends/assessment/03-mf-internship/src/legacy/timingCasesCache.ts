/**
 * Coalesces duplicate timing-permissions list fetches (kartabl / mine) within a short window.
 * `timingPermissions` and `approvalRequests` share the same upstream list.
 */

export type TimingCasesScope = 'kartabl' | 'mine';

type CacheRow<T> = {
  at: number;
  promise: Promise<T>;
};

const TIMING_CASES_TTL_MS = 30_000;
const cache = new Map<string, CacheRow<unknown>>();

export function timingCasesCacheKey(scope: TimingCasesScope, userKey: string): string {
  return `${scope}:${userKey}`;
}

type TimingCasesUserScope = {
  id?: string;
  role?: string;
  path?: string;
  __iamNotation?: string;
};

function timingCasesScopeFromUser(user: TimingCasesUserScope | null | undefined): string {
  const notation = String(user?.__iamNotation || '').trim();
  const path = String(user?.path || '').trim();
  return notation || path;
}

export function timingCasesUserKey(ctx: { state: Record<string, unknown> }): string {
  const user = ctx.state.currentUser as TimingCasesUserScope | null | undefined;
  const scope = timingCasesScopeFromUser(user);
  return `${String(user?.id || 'anon')}:${String(user?.role || '')}:${scope}`;
}

export async function coalesceTimingCasesFetch<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs = TIMING_CASES_TTL_MS,
): Promise<T> {
  const existing = cache.get(key);
  if (existing && Date.now() - existing.at < ttlMs) {
    return existing.promise as Promise<T>;
  }

  const promise = loader()
    .then((result) => {
      cache.set(key, { at: Date.now(), promise: Promise.resolve(result) });
      return result;
    })
    .catch((error) => {
      cache.delete(key);
      throw error;
    });

  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function invalidateTimingCasesCache(): void {
  cache.clear();
}

/** Share list cache with React Query pages and legacy gateway. */
export function timingCasesUserKeyFromWindow(): string {
  if (typeof window === 'undefined') return 'anon::';
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: TimingCasesUserScope } } };
  };
  const user = w.__INTERNSHIP__?.Store?.get?.()?.currentUser;
  const scope = timingCasesScopeFromUser(user);
  return `${String(user?.id || 'anon')}:${String(user?.role || '')}:${scope}`;
}
