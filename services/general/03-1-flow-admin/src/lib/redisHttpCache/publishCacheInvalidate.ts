import Redis from 'ioredis';

const HTTP_CACHE_VERSION = 'v1';

let client: Redis | null | undefined;

function getClient(): Redis | null {
  const url =
    String(process.env.REDIS_URL ?? '').trim() ||
    String(process.env.SESSION_REDIS_URL ?? '').trim() ||
    '';
  if (!url) return null;
  if (client != null) return client;
  client = new Redis(url, { maxRetriesPerRequest: 2, enableReadyCheck: true });
  client.on('error', (err) => {
    console.warn('[flow-admin-redis]', (err as Error).message);
  });
  return client;
}

async function redisDelKeys(keys: string[]): Promise<void> {
  const r = getClient();
  if (!r || keys.length === 0) return;
  try {
    await r.del(...keys.filter(Boolean));
  } catch {
    /* noop */
  }
}

async function redisDelByPrefix(prefix: string): Promise<void> {
  const r = getClient();
  const p = String(prefix ?? '').trim();
  if (!r || !p) return;
  try {
    let cursor = '0';
    do {
      const [next, keys] = await r.scan(cursor, 'MATCH', `${p}*`, 'COUNT', 128);
      cursor = next;
      if (keys.length > 0) await r.del(...keys);
    } while (cursor !== '0');
  } catch {
    /* noop */
  }
}

function formSpecPrefix(workspaceId: string, formKey: string): string {
  const ws = String(workspaceId ?? '').trim();
  const key = String(formKey ?? '').trim();
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:`;
}

export async function invalidateFormSpecHttpCache(workspaceId: string, formKey: string): Promise<void> {
  await redisDelByPrefix(formSpecPrefix(workspaceId, formKey));
}

export async function invalidateFlowSpecHttpCache(workspaceId: string, flowKey: string): Promise<void> {
  const ws = String(workspaceId ?? '').trim();
  const fk = String(flowKey ?? '').trim();
  const key = `fr:${HTTP_CACHE_VERSION}:ws:${ws}:flow:${fk}:q:published`;
  await redisDelKeys([key]);
}
