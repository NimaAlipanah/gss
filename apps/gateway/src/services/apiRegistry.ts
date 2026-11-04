import { sequelize } from '../config/database';
import { QueryTypes } from 'sequelize';
import { pathToPattern } from '../config/pathPatterns';
import {
  decideRegistryDbAction,
  type RegistryCacheEntry,
} from './apiRegistryPolicy';

export type { RegistryDbAction, RegistryCacheEntry } from './apiRegistryPolicy';
export { decideRegistryDbAction } from './apiRegistryPolicy';

export interface GatewayApiRow {
  id: number;
  path: string;
  method: string;
  is_enabled: boolean;
  last_seen_at?: Date | string | null;
}

/** حداقل فاصلهٔ نوشتن last_seen برای هر path+method (پیش‌فرض ۵ دقیقه). */
const LAST_SEEN_WRITE_INTERVAL_MS = Math.max(
  5_000,
  Number(process.env.GATEWAY_API_REGISTRY_LAST_SEEN_MS || 5 * 60 * 1000) || 5 * 60 * 1000
);

/** حداکثر کهنگی کش is_enabled (پیش‌فرض ۳۰ ثانیه) — برای واکنش به disable/enable ادمین. */
const IS_ENABLED_CACHE_TTL_MS = Math.max(
  1_000,
  Number(process.env.GATEWAY_API_REGISTRY_CACHE_MS || 30_000) || 30_000
);

const cache = new Map<string, RegistryCacheEntry>();

function cacheKey(pathPattern: string, methodUpper: string): string {
  return `${methodUpper}\0${pathPattern}`;
}

function lastSeenIsFresh(lastSeenAt: Date | string | null | undefined, now: number): boolean {
  if (lastSeenAt == null) return false;
  const ts = lastSeenAt instanceof Date ? lastSeenAt.getTime() : Date.parse(String(lastSeenAt));
  if (!Number.isFinite(ts)) return false;
  return now - ts < LAST_SEEN_WRITE_INTERVAL_MS;
}

async function selectApi(
  pathPattern: string,
  methodUpper: string
): Promise<GatewayApiRow | null> {
  const rows = await sequelize.query<GatewayApiRow>(
    `SELECT id, path, method, is_enabled, last_seen_at
     FROM gateway_apis
     WHERE path = :path AND method = :method
     LIMIT 1`,
    {
      replacements: { path: pathPattern, method: methodUpper },
      type: QueryTypes.SELECT,
    }
  );
  const row = Array.isArray(rows) ? rows[0] : (rows as unknown as GatewayApiRow);
  return row ?? null;
}

/**
 * ثبت/به‌روز کردن با نوشتن last_seen فقط اگر از آخرین آپدیت بیش از interval گذشته باشد.
 * حتی اگر چند instance همزمان upsert بزنند، ردیف‌های پرتکرار کمتر WAL می‌نویسند.
 */
async function upsertApi(
  pathPattern: string,
  methodUpper: string
): Promise<GatewayApiRow | null> {
  const minIntervalSecs = Math.max(1, Math.floor(LAST_SEEN_WRITE_INTERVAL_MS / 1000));
  const rows = await sequelize.query<GatewayApiRow>(
    `INSERT INTO gateway_apis (path, method, is_enabled, first_seen_at, last_seen_at, created_at, updated_at)
     VALUES (:path, :method, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT (path, method) DO UPDATE SET
       last_seen_at = CASE
         WHEN gateway_apis.last_seen_at < CURRENT_TIMESTAMP - make_interval(secs => :minIntervalSecs)
         THEN EXCLUDED.last_seen_at
         ELSE gateway_apis.last_seen_at
       END,
       updated_at = CASE
         WHEN gateway_apis.last_seen_at < CURRENT_TIMESTAMP - make_interval(secs => :minIntervalSecs)
         THEN EXCLUDED.updated_at
         ELSE gateway_apis.updated_at
       END
     RETURNING id, path, method, is_enabled`,
    {
      replacements: {
        path: pathPattern,
        method: methodUpper,
        minIntervalSecs,
      },
      type: QueryTypes.SELECT,
    }
  );
  const row = Array.isArray(rows) ? rows[0] : (rows as unknown as GatewayApiRow);
  return row ?? null;
}

/**
 * هر API که از گیت‌وی فراخوانی می‌شود در جدول gateway_apis ثبت یا به‌روز می‌شود.
 * مسیر با پارامتر به الگو نرمال می‌شود.
 * - is_enabled برای بلاک/عبور (با کش کوتاه)
 * - last_seen_at با throttle در حافظه + شرط SQL (جلوگیری از قفل ردیف زیر بار)
 */
export async function ensureApiAndGet(
  path: string,
  method: string
): Promise<{ is_enabled: boolean }> {
  const methodUpper = (method || 'GET').toUpperCase();
  const pathPattern = pathToPattern(path);
  const key = cacheKey(pathPattern, methodUpper);
  const now = Date.now();
  const cached = cache.get(key);
  const action = decideRegistryDbAction(cached, now, {
    lastSeenIntervalMs: LAST_SEEN_WRITE_INTERVAL_MS,
    enabledCacheTtlMs: IS_ENABLED_CACHE_TTL_MS,
  });

  if (action === 'cache_hit' && cached) {
    return { is_enabled: cached.is_enabled };
  }

  if (action === 'select' && cached) {
    const row = await selectApi(pathPattern, methodUpper);
    if (row) {
      cache.set(key, {
        is_enabled: Boolean(row.is_enabled),
        lastSeenWrittenAt: cached.lastSeenWrittenAt,
        enabledCachedAt: now,
      });
      return { is_enabled: Boolean(row.is_enabled) };
    }
    // ردیف ناپدید شده → upsert
  }

  // قبل از write: اگر ردیف هست و last_seen در DB تازه است، فقط بخوان
  // (چند replica بدون کش مشترک هم روی همان ردیف قفل نمی‌زنند)
  const existing = await selectApi(pathPattern, methodUpper);
  if (existing && lastSeenIsFresh(existing.last_seen_at, now)) {
    const enabled = Boolean(existing.is_enabled);
    cache.set(key, {
      is_enabled: enabled,
      lastSeenWrittenAt: now,
      enabledCachedAt: now,
    });
    return { is_enabled: enabled };
  }

  const row = await upsertApi(pathPattern, methodUpper);
  if (!row) {
    return { is_enabled: true };
  }
  const enabled = Boolean(row.is_enabled);
  cache.set(key, {
    is_enabled: enabled,
    lastSeenWrittenAt: now,
    enabledCachedAt: now,
  });
  return { is_enabled: enabled };
}

/** فقط برای تست واحد. */
export function __resetApiRegistryCacheForTests(): void {
  cache.clear();
}

export function __getApiRegistryIntervalsForTests(): {
  lastSeenWriteIntervalMs: number;
  isEnabledCacheTtlMs: number;
} {
  return {
    lastSeenWriteIntervalMs: LAST_SEEN_WRITE_INTERVAL_MS,
    isEnabledCacheTtlMs: IS_ENABLED_CACHE_TTL_MS,
  };
}
