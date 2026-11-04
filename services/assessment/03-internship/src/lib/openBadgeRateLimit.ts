import type { Request } from 'express';
import { getRedisClient, isRedisConfigured } from './redis.js';

export const OPEN_BADGE_RATE_LIMITED_FA = 'تعداد درخواست بیش از حد مجاز است.';
export const OPEN_BADGE_RATE_LIMITED_HTML_TITLE = 'لطفاً کمی بعد دوباره تلاش کنید';
export const OPEN_BADGE_RATE_LIMITED_HTML_MESSAGE =
  'تعداد درخواست‌های استعلام بیش از حد مجاز است. یک دقیقه دیگر دوباره تلاش کنید.';

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX = 60;
const REDIS_KEY_PREFIX = 'internship:open-badge:rl:v1:';

export type OpenBadgeRateLimitConfig = {
  windowMs?: number;
  max?: number;
  /**
   * auto: Redis مشترک اگر INTERNSHIP_REDIS_URL/… ست باشد، وگرنه حافظهٔ فرایند.
   * memory: فقط Map (تست / single-instance صریح).
   */
  store?: 'auto' | 'memory';
};

export type OpenBadgeRateLimiter = {
  /** true = سقف پر است → 429 */
  isLimited: (clientKey: string) => Promise<boolean>;
  reset: () => void;
};

function isPrivatePeer(ip: string): boolean {
  const host = ip.replace(/^::ffff:/, '');
  return (
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  );
}

/**
 * کلید کلاینت برای rate limit مسیر عمومی.
 *
 * Gateway (`apps/gateway` proxy با `xfwd: true` + `trust proxy`) peer واقعی را در
 * X-Forwarded-For می‌فرستد. فقط وقتی socket peer خصوصی است (پشت Gateway/LB) به
 * X-Forwarded-For / X-Real-IP اعتماد می‌کنیم تا spoof مستقیم به سرویس بی‌اثر بماند.
 */
export function openBadgeClientKey(req: Request): string {
  const peer = String(req.socket?.remoteAddress || '');
  if (peer && isPrivatePeer(peer)) {
    const forwarded = String(req.headers['x-forwarded-for'] || '')
      .split(',')[0]
      .trim();
    if (forwarded) return forwarded.slice(0, 80);
    const realIp = String(req.headers['x-real-ip'] || '').trim();
    if (realIp) return realIp.slice(0, 80);
  }
  return peer || String(req.ip || 'anonymous');
}

function createMemoryStore(windowMs: number, max: number): OpenBadgeRateLimiter {
  const buckets = new Map<string, number[]>();
  return {
    async isLimited(key: string): Promise<boolean> {
      const now = Date.now();
      const fresh = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
      if (fresh.length >= max) {
        buckets.set(key, fresh);
        return true;
      }
      fresh.push(now);
      buckets.set(key, fresh);
      if (buckets.size > 2000) {
        for (const [bucketKey, stamps] of buckets) {
          const live = stamps.filter((ts) => now - ts < windowMs);
          if (!live.length) buckets.delete(bucketKey);
        }
      }
      return false;
    },
    reset() {
      buckets.clear();
    },
  };
}

function createRedisBackedStore(windowMs: number, max: number): OpenBadgeRateLimiter {
  const memoryFallback = createMemoryStore(windowMs, max);
  return {
    async isLimited(key: string): Promise<boolean> {
      if (!isRedisConfigured()) {
        return memoryFallback.isLimited(key);
      }
      try {
        const redis = getRedisClient();
        const rkey = `${REDIS_KEY_PREFIX}${key}`;
        const count = await redis.incr(rkey);
        if (count === 1) {
          await redis.pexpire(rkey, windowMs);
        }
        return count > max;
      } catch (err) {
        console.warn(
          '[internship] open-badge rate limit Redis failed; using in-process fallback',
          (err as Error)?.message || err,
        );
        return memoryFallback.isLimited(key);
      }
    },
    reset() {
      memoryFallback.reset();
    },
  };
}

/**
 * Limiter پایدارتر برای مسیرهای عمومی Open Badge.
 * با Redis مشترک بین replicaها هم‌تراز می‌شود؛ بدون Redis در single-instance حافظه کافی است.
 */
export function createOpenBadgeRateLimiter(
  config: OpenBadgeRateLimitConfig = {},
): OpenBadgeRateLimiter {
  const windowMs = Math.max(1_000, Number(config.windowMs) || DEFAULT_WINDOW_MS);
  const max = Math.max(1, Number(config.max) || DEFAULT_MAX);
  const store = config.store || 'auto';
  if (store === 'memory') return createMemoryStore(windowMs, max);
  return createRedisBackedStore(windowMs, max);
}
