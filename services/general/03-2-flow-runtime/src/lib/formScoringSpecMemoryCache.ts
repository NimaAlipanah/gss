/**
 * کش درون‌حافظهٔ بلوک formScoring داخل extensions — اسپک به‌ندرت عوض می‌شود.
 */

const DEFAULT_TTL_MS = Number(process.env.FORM_SCORING_SPEC_CACHE_TTL_MS || 300_000);

type Entry = { at: number; block: unknown };

const cache = new Map<string, Entry>();

function cacheKey(
  workspaceId: string,
  formKey: string,
  flowKey: string,
  version: number | 'latest',
): string {
  const fk = String(flowKey ?? '').trim() || '_global';
  return `${workspaceId}::${formKey}::${fk}::${version}`;
}

export function getCachedFormScoringSpecBlock(
  workspaceId: string,
  formKey: string,
  flowKey: string,
  version: number | 'latest',
): unknown | undefined {
  const key = cacheKey(workspaceId, formKey, flowKey, version);
  const e = cache.get(key);
  if (!e) return undefined;
  if (Date.now() - e.at > DEFAULT_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return e.block;
}

export function setCachedFormScoringSpecBlock(
  workspaceId: string,
  formKey: string,
  flowKey: string,
  version: number | 'latest',
  block: unknown | null,
): void {
  cache.set(cacheKey(workspaceId, formKey, flowKey, version), { at: Date.now(), block });
}

export function invalidateFormScoringSpecMemoryCache(workspaceId: string, formKey: string): void {
  const prefix = `${workspaceId}::${formKey}::`;
  for (const k of cache.keys()) {
    if (k.startsWith(prefix)) cache.delete(k);
  }
}
