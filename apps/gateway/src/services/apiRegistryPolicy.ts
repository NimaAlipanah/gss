export type RegistryCacheEntry = {
  is_enabled: boolean;
  /** آخرین باری که last_seen را در DB نوشتیم (یا از upsert خواندیم). */
  lastSeenWrittenAt: number;
  /** آخرین باری که is_enabled را از DB گرفتیم. */
  enabledCachedAt: number;
};

export type RegistryDbAction = 'cache_hit' | 'select' | 'upsert';

/**
 * تصمیم مسیر داغ رجیستری: بدون DB / فقط SELECT / upsert.
 */
export function decideRegistryDbAction(
  cached: RegistryCacheEntry | undefined,
  now: number,
  opts: { lastSeenIntervalMs: number; enabledCacheTtlMs: number }
): RegistryDbAction {
  if (!cached) return 'upsert';
  const lastSeenFresh = now - cached.lastSeenWrittenAt < opts.lastSeenIntervalMs;
  const enabledFresh = now - cached.enabledCachedAt < opts.enabledCacheTtlMs;
  if (lastSeenFresh && enabledFresh) return 'cache_hit';
  if (lastSeenFresh) return 'select';
  return 'upsert';
}
