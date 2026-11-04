import type {
  PresentationLayout,
  PresentationLayoutChildRef,
  PresentationLayoutChildSlot,
  PresentationNode,
} from '../../../../types';
import { getNestedValue } from '../../../DynamicFormRenderer/validation';

/** همان قرارداد `showWhen` در فرم: مسیر با نقطه مثل `app.user.displayName`؛ کلید تخت هم کار می‌کند. */
export function getNodeValue(node: PresentationNode, values: Record<string, unknown>): unknown {
  return getNestedValue(values, node.id);
}

/** Child nodes; API/JSON may omit `components` — treat as empty array. */
export function getPresentationChildren(node: PresentationNode): PresentationNode[] {
  return node.components ?? [];
}

function isPresentationLayoutNested(slot: PresentationLayoutChildSlot): slot is PresentationLayout {
  const k = slot && typeof slot === 'object' && 'kind' in slot ? (slot as { kind: string }).kind : '';
  return k === 'grid' || k === 'stack' || k === 'split';
}

/**
 * ترتیب و فیلتر فرزندان با `layout.children` (ارجاع `{ id }` به `components`).
 * نودهای `components` که در لیست نیستند، در انتها به ترتیب اصلی اضافه می‌شوند.
 */
export function getOrderedPresentationChildren(node: PresentationNode): PresentationNode[] {
  const components = node.components ?? [];
  const slots = node.layout?.children;
  if (!slots?.length) {
    return components;
  }

  const byId = new Map(components.map((c) => [c.id, c] as const));
  const result: PresentationNode[] = [];
  const seen = new Set<string>();

  for (const slot of slots) {
    if (isPresentationLayoutNested(slot)) {
      continue;
    }
    if (slot && typeof slot === 'object' && 'type' in slot) {
      const n = slot as PresentationNode;
      result.push(n);
      seen.add(n.id);
      continue;
    }
    if (slot && typeof slot === 'object' && 'id' in slot) {
      const id = String((slot as { id: unknown }).id);
      const found = byId.get(id);
      if (found) {
        result.push(found);
        seen.add(id);
      }
    }
  }

  for (const c of components) {
    if (!seen.has(c.id)) {
      result.push(c);
    }
  }

  return result;
}

function isLayoutChildRef(slot: PresentationLayoutChildSlot): slot is PresentationLayoutChildRef {
  if (!slot || typeof slot !== 'object') return false;
  if ('kind' in slot || 'type' in slot) return false;
  return 'id' in slot;
}

/** برای `stack` افقی: `flex` هر اسلات `{ id, flex? }` برای `PresentationLayoutBox`. */
export function getLayoutChildFlexById(node: PresentationNode): Record<string, 'grow' | 'auto'> {
  const slots = node.layout?.children;
  if (!slots?.length) return {};
  const out: Record<string, 'grow' | 'auto'> = {};
  for (const slot of slots) {
    if (!isLayoutChildRef(slot)) continue;
    const id = String(slot.id);
    if (slot.flex === 'auto') out[id] = 'auto';
    else if (slot.flex === 'grow') out[id] = 'grow';
  }
  return out;
}
