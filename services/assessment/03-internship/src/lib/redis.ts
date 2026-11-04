import { createHash } from 'node:crypto';
import Redis from 'ioredis';

let client: Redis | null = null;

/** همان Redis مشترک SSO/Gateway/پیش‌ثبت‌نام روی سرور */
export function redisUrl(): string {
  return (
    String(process.env.INTERNSHIP_REDIS_URL ?? '').trim() ||
    String(process.env.PREREG_REDIS_URL ?? '').trim() ||
    String(process.env.REDIS_URL ?? '').trim() ||
    String(process.env.SESSION_REDIS_URL ?? '').trim() ||
    'redis://localhost:6379'
  );
}

export function getRedisClient(): Redis {
  if (!client) {
    client = new Redis(redisUrl(), { maxRetriesPerRequest: null });
    client.on('error', (err) => {
      console.error('[internship-redis]', err.message || err);
    });
  }
  return client;
}

export async function closeRedisClient(): Promise<void> {
  const c = client;
  client = null;
  if (c) await c.quit().catch(() => c.disconnect());
}

export function isRedisConfigured(): boolean {
  return Boolean(
    String(process.env.INTERNSHIP_REDIS_URL ?? '').trim() ||
      String(process.env.PREREG_REDIS_URL ?? '').trim() ||
      String(process.env.REDIS_URL ?? '').trim() ||
      String(process.env.SESSION_REDIS_URL ?? '').trim(),
  );
}

/** توکن medu — کلید مشترک با پیش‌ثبت‌نام وقتی upstream یکسان است */
export function meduTokenRedisKey(baseUrl: string, username: string): string {
  const id = createHash('sha256')
    .update(`${baseUrl}|${username}`)
    .digest('hex')
    .slice(0, 16);
  return `prereg:medu:token:${id}`;
}

export function meduTokenLockRedisKey(baseUrl: string, username: string): string {
  return `${meduTokenRedisKey(baseUrl, username)}:lock`;
}
