import { redisDelByPrefix, redisDelKeys } from './cache.js';

const HTTP_CACHE_VERSION = 'v1';

export function formSpecRedisCacheKey(
  workspaceId: string,
  formKey: string,
  opts: { mode?: string; version?: number },
): string {
  const ws = String(workspaceId ?? '').trim();
  const key = String(formKey ?? '').trim();
  const mode = String(opts.mode ?? '').trim().toLowerCase();
  if (mode === 'latest' || mode === 'any') {
    return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:latest`;
  }
  if (opts.version != null && Number.isFinite(opts.version)) {
    return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:v${opts.version}`;
  }
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:published`;
}

function formSpecRedisCacheKeyPrefix(workspaceId: string, formKey: string): string {
  const ws = String(workspaceId ?? '').trim();
  const key = String(formKey ?? '').trim();
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:form:${key}:q:`;
}

export async function invalidateFormSpecHttpCache(workspaceId: string, formKey: string): Promise<void> {
  await redisDelByPrefix(formSpecRedisCacheKeyPrefix(workspaceId, formKey));
}

export function flowSpecRedisCacheKey(workspaceId: string, flowKey: string): string {
  const ws = String(workspaceId ?? '').trim();
  const fk = String(flowKey ?? '').trim();
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:flow:${fk}:q:published`;
}

/** کش لیست legacy GET /flowspecs (بدون بدنهٔ spec) */
export function flowSpecListRedisCacheKey(
  workspaceId: string,
  status: string,
  domain: string,
): string {
  const ws = String(workspaceId ?? '').trim();
  const st = String(status ?? '').trim() || 'any';
  const dom = String(domain ?? '').trim() || 'any';
  return `fr:${HTTP_CACHE_VERSION}:ws:${ws}:flowspec-list:${st}:${dom}`;
}
