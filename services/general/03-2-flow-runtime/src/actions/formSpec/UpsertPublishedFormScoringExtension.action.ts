import {
  getFormScoringSpecBlockForFlowFromExtensions,
  SHAHED_SCORING_BY_FLOW_EXTENSION_KEY,
} from '../../form-scoring-core/index.js';
import { invalidateFormScoringSpecMemoryCache } from '../../lib/formScoringSpecMemoryCache.js';
import { invalidateFormSpecHttpCache } from '../../lib/formSpecRedisCache.js';
import { formSpecRepository } from '../../repositories/index.js';

export const PREREG_SHAHED_SCORING_FORM_KEY = 'pre_registration.wizard_04b_shahed_scoring';

function looksLikeFormScoringSpec(x: unknown): boolean {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return 'schemaVersion' in o && Array.isArray(o.criteria) && (o.criteria as unknown[]).length > 0;
}

export async function upsertPublishedFormScoringExtension(input: {
  workspaceId: string;
  formKey: string;
  /** اگر باشد فقط زیر `extensions.shahedScoringByFlow[flowKey]` — بدون بازنویسی اسپک فلوهای دیگر */
  flowKey?: string;
  scoringSpec: unknown;
}): Promise<{ success: boolean; error?: string; formSpecId?: string }> {
  const { workspaceId, formKey, scoringSpec } = input;
  const preregFlowKey = String(input.flowKey ?? '').trim();
  if (!looksLikeFormScoringSpec(scoringSpec)) {
    return { success: false, error: 'اسپک امتیاز نامعتبر است' };
  }

  const row = await formSpecRepository.findLatestPublished(workspaceId, formKey);
  if (!row) {
    return { success: false, error: 'فرم منتشرشده یافت نشد' };
  }

  const specBody =
    row.spec && typeof row.spec === 'object' && !Array.isArray(row.spec)
      ? ({ ...(row.spec as Record<string, unknown>) } as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const extensions =
    specBody.extensions && typeof specBody.extensions === 'object' && !Array.isArray(specBody.extensions)
      ? ({ ...(specBody.extensions as Record<string, unknown>) } as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  if (preregFlowKey) {
    const cur = extensions[SHAHED_SCORING_BY_FLOW_EXTENSION_KEY];
    const byFlow =
      cur && typeof cur === 'object' && !Array.isArray(cur)
        ? ({ ...(cur as Record<string, unknown>) } as Record<string, unknown>)
        : ({} as Record<string, unknown>);
    byFlow[preregFlowKey] = scoringSpec;
    extensions[SHAHED_SCORING_BY_FLOW_EXTENSION_KEY] = byFlow;
  } else {
    extensions.formScoring = scoringSpec;
    extensions.shahedScoring = scoringSpec;
  }
  specBody.extensions = extensions;

  const [n] = await formSpecRepository.update(row.id, { spec: specBody });
  if (n === 0) {
    return { success: false, error: 'به‌روزرسانی فرم ناموفق بود' };
  }

  await invalidateFormSpecHttpCache(workspaceId, formKey);
  invalidateFormScoringSpecMemoryCache(workspaceId, formKey);

  const verify = preregFlowKey
    ? getFormScoringSpecBlockForFlowFromExtensions(extensions, preregFlowKey)
    : getFormScoringSpecBlockForFlowFromExtensions(extensions, '');
  if (!verify) {
    return { success: false, error: 'اسپک پس از ذخیره قابل خواندن نیست' };
  }

  return { success: true, formSpecId: row.id };
}
