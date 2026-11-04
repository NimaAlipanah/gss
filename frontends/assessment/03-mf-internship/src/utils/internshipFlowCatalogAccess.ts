import type { InternshipFlowCatalogDto, InternshipReviewStageDto, LegacyStageKey } from '../api/internship';

export type ReviewStageKey = LegacyStageKey;

function roleBranchSpec(notation: string): string {
  const s = String(notation || '').trim();
  const at = s.indexOf('@');
  return at >= 0 ? s.slice(0, at).trim() : s;
}

export function resolveReviewStage(
  catalog: InternshipFlowCatalogDto | null | undefined,
  stageParam: string,
): InternshipReviewStageDto | null {
  const key = String(stageParam || '').trim();
  if (!catalog || !key) return null;
  return (
    catalog.reviewStages.find((s) => s.nodeId === key) ||
    catalog.reviewStages.find((s) => s.flowRole === key) ||
    catalog.reviewStages.find((s) => s.legacyKey === key) ||
    catalog.reviewStages.find((s) => String(s.stageNumber) === key) ||
    null
  );
}

export function reviewStageFromFlowNode(
  catalog: InternshipFlowCatalogDto | null | undefined,
  nodeId: string | null | undefined,
): InternshipReviewStageDto | null {
  const id = String(nodeId || '').trim();
  if (!catalog || !id) return null;
  return catalog.reviewStages.find((s) => s.nodeId === id) ?? null;
}

export function reviewStageFromStageNumber(
  catalog: InternshipFlowCatalogDto | null | undefined,
  stageNumber: number,
): InternshipReviewStageDto | null {
  const n = Number(stageNumber);
  if (!catalog || !Number.isFinite(n) || n < 1) return null;
  return catalog.reviewStages.find((s) => s.stageNumber === n) ?? null;
}

function iamRoleToFlowRoleFromCatalog(
  catalog: InternshipFlowCatalogDto,
  notation: string,
): string | undefined {
  const spec = roleBranchSpec(notation);
  if (catalog.iamRoleBindings[spec]) return catalog.iamRoleBindings[spec];
  if (spec.startsWith('apps.internship.roles.')) {
    const leaf = spec.split('.').filter(Boolean).pop() || '';
    if (leaf === 'region-expert') return 'REGION_EXPERT';
    if (leaf === 'province-expert') return 'PROVINCE_EXPERT';
    if (leaf === 'hq') return 'HQ_EXPERT';
    if (leaf) return leaf.replace(/-/g, '_').toUpperCase();
  }
  return undefined;
}

export function isInternshipAppManagerSpec(spec: string): boolean {
  const s = String(spec || '').trim().toLowerCase();
  return s === 'apps.internship.roles.app-manager' || s.endsWith('.roles.app-manager');
}

export function reviewStagesForActiveRole(
  catalog: InternshipFlowCatalogDto | null | undefined,
  activeRole: string | null | undefined,
): InternshipReviewStageDto[] {
  if (!catalog || !activeRole) return [];
  const spec = roleBranchSpec(activeRole);
  if (isInternshipAppManagerSpec(spec)) {
    const hq = resolveReviewStage(catalog, 'hq');
    return hq ? [hq] : [];
  }
  const flowRole = iamRoleToFlowRoleFromCatalog(catalog, activeRole);
  if (!flowRole) return [];
  return catalog.reviewStages.filter((s) => s.flowRole === flowRole);
}

export function activeRoleCanAccessReviewStage(
  catalog: InternshipFlowCatalogDto | null | undefined,
  activeRole: string | null | undefined,
  stage: InternshipReviewStageDto,
): boolean {
  if (!catalog || !activeRole) return false;
  const spec = roleBranchSpec(activeRole);
  if (isInternshipAppManagerSpec(spec)) return stage.legacyKey === 'hq';
  const flowRole = iamRoleToFlowRoleFromCatalog(catalog, activeRole);
  return Boolean(flowRole && flowRole === stage.flowRole);
}

export function kartablStageLabel(
  stage: InternshipReviewStageDto,
  roleTitleBySpec?: Record<string, string>,
): string {
  for (const spec of stage.iamRoleSpecs) {
    const title = roleTitleBySpec?.[spec]?.trim();
    if (title) return title;
  }
  return stage.label;
}

export function reviewFormKeyForStage(
  catalog: InternshipFlowCatalogDto | null | undefined,
  stage: InternshipReviewStageDto | ReviewStageKey | null | undefined,
): string | undefined {
  if (!stage) return undefined;
  if (typeof stage === 'string') {
    return resolveReviewStage(catalog, stage)?.formKey;
  }
  return stage.formKey || (stage.legacyKey ? resolveReviewStage(catalog, stage.legacyKey)?.formKey : undefined);
}

/** @deprecated — fallback ثابت وقتی catalog هنوز بارگذاری نشده */
export const FALLBACK_REVIEW_FORM_KEY_BY_STAGE: Record<ReviewStageKey, string> = {
  region: 'internship.region.review.form.v1',
  province: 'internship.province.review.form.v1',
  hq: 'internship.hq-expert.review.form.v1',
};

export const FALLBACK_REVIEW_STAGE_LABEL: Record<ReviewStageKey, string> = {
  region: 'کارشناس منطقه',
  province: 'کارشناس استان',
  hq: 'کارشناس ستاد',
};
