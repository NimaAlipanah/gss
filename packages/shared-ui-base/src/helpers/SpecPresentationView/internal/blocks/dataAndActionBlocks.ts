import type { PresentationNode, PresentationSubmitServiceRef, ChartKind, SxProps, Theme } from '../../../../types';
import { normalizeServiceRefs } from '../../../spec-runtime/normalizeServiceRefs';

export function parseSubmitServices(raw: unknown): PresentationSubmitServiceRef[] {
  const arr = normalizeServiceRefs(raw as Record<string, unknown> | null | undefined);
  const out: PresentationSubmitServiceRef[] = [];
  for (const o of arr) {
    const name = typeof o.name === 'string' ? o.name.trim() : '';
    const controller = typeof o.controller === 'string' ? o.controller.trim() : '';
    const action = typeof o.action === 'string' ? o.action.trim() : '';
    if (!name || !controller || !action) continue;
    out.push({ name, controller, action });
  }
  return out;
}

export function isRecordArray(data: unknown): data is Record<string, unknown>[] {
  return Array.isArray(data) && data.length > 0 && data.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x));
}


export function inferPresentationChartKind(node: PresentationNode): ChartKind {
  const t = node.settings?.chart?.type;
  if (t === 'bar' || t === 'line' || t === 'area' || t === 'pie') return t;
  const id = node.id.toLowerCase();
  if (id.includes('capacity') || id.includes('trend') || id.includes('line')) return 'line';
  return 'bar';
}

export function numericSeriesKeysFromSampleRow(
  sample: Record<string, unknown>,
  exclude: Set<string>,
): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(sample)) {
    if (exclude.has(k)) continue;
    if (typeof v === 'number' && !Number.isNaN(v)) {
      keys.push(k);
      continue;
    }
    if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) {
      keys.push(k);
    }
  }
  return keys;
}


export function resolveButtonLabelHref(
  node: PresentationNode,
  raw: unknown,
): { label: string; href?: string; navigateTo?: string } {
  const staticLabel = typeof node.content === 'string' ? node.content.trim() : '';
  const nodeLabel =
    typeof (node as { label?: unknown }).label === 'string'
      ? String((node as { label: string }).label).trim()
      : '';
  const staticHref = typeof node.href === 'string' ? node.href.trim() : '';
  const staticNavigateTo = typeof node.navigateTo === 'string' ? node.navigateTo.trim() : '';
  let label = staticLabel || nodeLabel || node.id;
  let href = staticHref !== '' && staticHref !== '#' ? staticHref : undefined;
  let navigateTo = staticNavigateTo !== '' && staticNavigateTo !== '#' ? staticNavigateTo : undefined;

  if (raw !== undefined && raw !== null) {
    if (typeof raw === 'string') {
      label = raw;
    } else if (typeof raw === 'object') {
      const o = raw as { label?: unknown; href?: unknown; navigateTo?: unknown };
      if (o.label != null) label = String(o.label);
      if (o.href != null) {
        const h = String(o.href).trim();
        href = h !== '' && h !== '#' ? h : undefined;
      }
      if (o.navigateTo != null) {
        const n = String(o.navigateTo).trim();
        navigateTo = n !== '' && n !== '#' ? n : undefined;
      }
    }
  }
  return { label, href, navigateTo };
}

export function resolveButtonIcon(node: PresentationNode, raw: unknown): string | undefined {
  const topIcon =
    typeof (node as { icon?: unknown }).icon === 'string'
      ? String((node as { icon: string }).icon).trim()
      : '';
  const staticIcon =
    typeof node.settings?.icon === 'string' ? node.settings.icon.trim() : '';
  if (raw !== undefined && raw !== null && typeof raw === 'object') {
    const o = raw as { icon?: unknown };
    if (o.icon != null) {
      const v = String(o.icon).trim();
      if (v) return v;
    }
  }
  return topIcon || staticIcon || undefined;
}

export function buttonNodeStyleSx(nodeStyle: Record<string, unknown> | undefined): SxProps<Theme> | undefined {
  if (!nodeStyle || typeof nodeStyle !== 'object') return undefined;
  return nodeStyle as SxProps<Theme>;
}


