import Redis from 'ioredis';

let client: Redis | null | undefined;

function resolveRedisUrl(): string {
  return (
    String(process.env.REDIS_URL ?? '').trim() ||
    String(process.env.SESSION_REDIS_URL ?? '').trim() ||
    ''
  );
}

export function isHttpRedisCacheEnabled(): boolean {
  return resolveRedisUrl().length > 0;
}

export function getHttpRedisClient(): Redis | null {
  const url = resolveRedisUrl();
  if (!url) return null;
  if (client != null) return client;
  const c = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });
  c.on('error', (err) => {
    console.warn('[flow-runtime-redis]', (err as Error).message);
  });
  client = c;
  return client;
}
