import { describe, expect, it } from 'vitest';
import { decideRegistryDbAction } from './apiRegistryPolicy';

describe('decideRegistryDbAction', () => {
  const opts = { lastSeenIntervalMs: 5 * 60_000, enabledCacheTtlMs: 30_000 };

  it('upserts when cache is empty', () => {
    expect(decideRegistryDbAction(undefined, 1_000_000, opts)).toBe('upsert');
  });

  it('returns cache_hit when both last_seen and is_enabled are fresh', () => {
    const now = 1_000_000;
    expect(
      decideRegistryDbAction(
        {
          is_enabled: true,
          lastSeenWrittenAt: now - 1_000,
          enabledCachedAt: now - 1_000,
        },
        now,
        opts
      )
    ).toBe('cache_hit');
  });

  it('selects when last_seen is fresh but is_enabled cache expired', () => {
    const now = 1_000_000;
    expect(
      decideRegistryDbAction(
        {
          is_enabled: true,
          lastSeenWrittenAt: now - 60_000,
          enabledCachedAt: now - 31_000,
        },
        now,
        opts
      )
    ).toBe('select');
  });

  it('upserts when last_seen throttle window elapsed', () => {
    const now = 1_000_000;
    expect(
      decideRegistryDbAction(
        {
          is_enabled: false,
          lastSeenWrittenAt: now - 5 * 60_000,
          enabledCachedAt: now - 1_000,
        },
        now,
        opts
      )
    ).toBe('upsert');
  });
});
