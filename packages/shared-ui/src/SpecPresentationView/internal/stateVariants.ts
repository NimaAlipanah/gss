import { evaluateConditionGroup } from '../../DynamicFormRenderer/validation';
import type { PresentationNode, PresentationNodeStatePatch, PresentationNodeStateVariant } from '../presentationTypes';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepMergeRecord(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, patchValue] of Object.entries(patch)) {
    const baseValue = merged[key];
    if (isPlainObject(baseValue) && isPlainObject(patchValue)) {
      merged[key] = deepMergeRecord(baseValue, patchValue);
      continue;
    }
    merged[key] = patchValue;
  }
  return merged;
}

function mergeNodePatch(node: PresentationNode, patch: PresentationNodeStatePatch): PresentationNode {
  const nodeAsRecord = node as unknown as Record<string, unknown>;
  const patchAsRecord = patch as unknown as Record<string, unknown>;
  const merged = deepMergeRecord(nodeAsRecord, patchAsRecord);
  return merged as unknown as PresentationNode;
}

function getVariantPriority(variant: PresentationNodeStateVariant): number {
  return typeof variant.priority === 'number' ? variant.priority : 0;
}

function pickActiveStateVariant(
  variants: PresentationNodeStateVariant[],
  values: Record<string, unknown>,
): PresentationNodeStateVariant | undefined {
  let best: PresentationNodeStateVariant | undefined;
  let bestPriority = Number.NEGATIVE_INFINITY;
  for (const variant of variants) {
    if (!evaluateConditionGroup(variant.when, values)) {
      continue;
    }
    const priority = getVariantPriority(variant);
    if (best == null || priority > bestPriority) {
      best = variant;
      bestPriority = priority;
    }
  }
  return best;
}

export function applyPresentationNodeStateVariants(
  node: PresentationNode,
  values: Record<string, unknown>,
): PresentationNode {
  const variants = node.stateVariants;
  if (!Array.isArray(variants) || variants.length === 0) {
    return node;
  }
  const activeVariant = pickActiveStateVariant(variants, values);
  if (!activeVariant?.patch) {
    return node;
  }
  return mergeNodePatch(node, activeVariant.patch);
}
