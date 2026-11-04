import { getFormScoringSpecBlockForFlowFromExtensions } from '../form-scoring-core/index.js';
import {
  getCachedFormScoringSpecBlock,
  setCachedFormScoringSpecBlock,
} from '../lib/formScoringSpecMemoryCache.js';

function looksLikeFormScoringSpec(x: unknown): x is Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return 'schemaVersion' in o && Array.isArray(o.criteria) && (o.criteria as unknown[]).length > 0;
}

/**
 * بلوک formScoring از extensions فرم منتشرشده — با کش درون‌حافظه (پیش‌فرض ۵ دقیقه).
 */
export function resolveFormScoringSpecBlockFromFormSpec(
  formSpecExtensions: unknown,
  cacheKey?: {
    workspaceId: string;
    formKey: string;
    flowKey: string;
    version: number | 'latest';
  },
): unknown | null {
  const flowKey = String(cacheKey?.flowKey ?? '').trim();
  if (cacheKey) {
    const hit = getCachedFormScoringSpecBlock(
      cacheKey.workspaceId,
      cacheKey.formKey,
      flowKey,
      cacheKey.version,
    );
    if (hit !== undefined) {
      return hit && looksLikeFormScoringSpec(hit) ? hit : null;
    }
  }

  const block = getFormScoringSpecBlockForFlowFromExtensions(formSpecExtensions, flowKey);
  const resolved = looksLikeFormScoringSpec(block) ? block : null;

  if (cacheKey) {
    setCachedFormScoringSpecBlock(
      cacheKey.workspaceId,
      cacheKey.formKey,
      flowKey,
      cacheKey.version,
      resolved,
    );
  }

  return resolved;
}
