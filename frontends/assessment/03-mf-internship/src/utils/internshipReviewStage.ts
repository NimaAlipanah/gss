import type { InternshipFlowCatalogDto } from '../api/internship';
import type { ReviewStageKey } from '../utils/internshipFlowCatalogAccess';
import {
  FALLBACK_REVIEW_STAGE_LABEL,
  resolveReviewStage,
  reviewStageFromStageNumber as reviewStageFromStageNumberCatalog,
} from '../utils/internshipFlowCatalogAccess';

/** مرحلهٔ workflow آیتم (۱=منطقه، ۲=استان، ۳=ستاد) → کلید legacy */
export function reviewStageKeyFromStageNumber(
  stage: number,
  catalog?: InternshipFlowCatalogDto | null,
): ReviewStageKey | null {
  const fromCatalog = reviewStageFromStageNumberCatalog(catalog, stage);
  if (fromCatalog?.legacyKey) return fromCatalog.legacyKey;
  const n = Number(stage);
  if (n === 1) return 'region';
  if (n === 2) return 'province';
  if (n === 3) return 'hq';
  return null;
}

export function reviewStageKeyFromRole(
  role: string | null | undefined,
  catalog?: InternshipFlowCatalogDto | null,
): ReviewStageKey | null {
  const r = String(role || '').trim();
  if (catalog && r) {
    for (const stage of catalog.reviewStages) {
      if (stage.legacyKey && (r === stage.legacyKey || r.includes(stage.legacyKey))) {
        return stage.legacyKey;
      }
      if (stage.flowRole && r.toUpperCase().includes(stage.flowRole.replace('_', '').toLowerCase())) {
        return stage.legacyKey ?? null;
      }
    }
  }
  if (r === 'region_expert' || r.includes('region')) return 'region';
  if (r === 'province_expert' || r.includes('province')) return 'province';
  if (r === 'hq' || r.includes('hq')) return 'hq';
  return null;
}

export function resolveReviewStageKey(input: {
  reviewStage?: ReviewStageKey | null;
  itemStage?: number | null;
  role?: string | null;
  catalog?: InternshipFlowCatalogDto | null;
}): ReviewStageKey | null {
  if (input.reviewStage) return input.reviewStage;
  if (input.itemStage != null) {
    const fromItem = reviewStageKeyFromStageNumber(Number(input.itemStage), input.catalog);
    if (fromItem) return fromItem;
  }
  return reviewStageKeyFromRole(input.role, input.catalog);
}

export function reviewStageLabel(
  stage: ReviewStageKey | null | undefined,
  catalog?: InternshipFlowCatalogDto | null,
): string {
  if (!stage) return '';
  const fromCatalog = resolveReviewStage(catalog, stage);
  if (fromCatalog?.label) return fromCatalog.label;
  return FALLBACK_REVIEW_STAGE_LABEL[stage];
}

/** @deprecated — از reviewStageLabel(catalog) استفاده کنید */
export const REVIEW_STAGE_LABEL = FALLBACK_REVIEW_STAGE_LABEL;
