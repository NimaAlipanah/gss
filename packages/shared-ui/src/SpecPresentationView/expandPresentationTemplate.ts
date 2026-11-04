import type { Palette, PaletteColor } from '@mui/material/styles';
import type { PresentationNode } from './presentationTypes';
import { getNestedValue } from '../DynamicFormRenderer/validation';

function paletteMain(c: PaletteColor | undefined): string {
  return c && typeof c.main === 'string' ? c.main : '';
}

/**
 * مقادیر قابل استفاده در `{{theme.color.*}}` داخل اسپک پرزنتیشن (الگو و templateData).
 * با `palette` تم فعلی (مثلاً روشن/تاریک) پر می‌شود.
 */
export function buildThemeTemplateData(palette: Palette): Record<string, string> {
  const textPri = palette.text?.primary;
  const textSec = palette.text?.secondary;
  return {
    'theme.color.primary': paletteMain(palette.primary),
    'theme.color.secondary': paletteMain(palette.secondary),
    'theme.color.error': paletteMain(palette.error),
    'theme.color.danger': paletteMain(palette.error),
    'theme.color.warning': paletteMain(palette.warning),
    'theme.color.success': paletteMain(palette.success),
    'theme.color.info': paletteMain(palette.info),
    'theme.color.text.primary': typeof textPri === 'string' ? textPri : String(textPri ?? ''),
    'theme.color.text.secondary': typeof textSec === 'string' ? textSec : String(textSec ?? ''),
    'theme.color.background.default': palette.background.default,
    'theme.color.background.paper': palette.background.paper,
    'theme.color.divider': typeof palette.divider === 'string' ? palette.divider : String(palette.divider ?? ''),
  };
}

function presentationJsonStillHasPlaceholders(value: unknown): boolean {
  const s = JSON.stringify(value);
  return /\{\{\s*[^}]+\s*\}\}/.test(s);
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function resolvePresentationPlaceholderValue(data: Record<string, unknown>, key: string): unknown {
  if (Object.prototype.hasOwnProperty.call(data, key)) {
    return data[key as keyof typeof data];
  }
  return getNestedValue(data, key);
}

/** همهٔ رشته‌های برگ را برای `{{کلید}}` با مقادیر `data` جایگزین می‌کند. */
export function substitutePresentationPlaceholders(
  value: unknown,
  data: Record<string, unknown>,
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, rawKey: string) => {
      const key = rawKey.trim();
      const v = resolvePresentationPlaceholderValue(data, key);
      if (v === null || v === undefined) return '';
      return String(v);
    });
  }
  if (Array.isArray(value)) {
    return value.map((x) => substitutePresentationPlaceholders(x, data));
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o)) {
      out[k] = substitutePresentationPlaceholders(o[k], data);
    }
    return out;
  }
  return value;
}

/** شناسه‌های نود و ارجاع‌های `layout.children` را از ریشهٔ الگو به `instanceId` نگاشت می‌کند. */
export function remapTemplateNodeIds(
  value: unknown,
  templateRootId: string,
  instanceId: string,
): void {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    for (const x of value) remapTemplateNodeIds(x, templateRootId, instanceId);
    return;
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.id === 'string') {
      const id = o.id;
      if (id === templateRootId) {
        o.id = instanceId;
      } else if (id.startsWith(`${templateRootId}_`)) {
        o.id = instanceId + id.slice(templateRootId.length);
      }
    }
    for (const k of Object.keys(o)) {
      remapTemplateNodeIds(o[k], templateRootId, instanceId);
    }
  }
}

export type ExpandPresentationTemplateOptions = {
  /** برای حل `{{theme.color.primary}}` و مشابه در templateData / الگو */
  palette?: Palette;
  /**
   * مقادیر زندهٔ همان ردیفی که به `SpecPresentationView` پاس داده شده (`values`) —
   * برای حل `{{ds_metric_prereg_count}}` و غیر بعد از جایگزینی از `templateData`.
   */
  rowValues?: Record<string, unknown>;
};

/**
 * از روی نود `type: template` و تعریف الگو، یک درخت `PresentationNode` آمادهٔ رندر می‌سازد.
 */
export function expandPresentationTemplateInstance(
  instance: PresentationNode,
  templateRoot: PresentationNode,
  options?: ExpandPresentationTemplateOptions,
): PresentationNode {
  const templateRootId = templateRoot.id;
  const instanceId = instance.id;
  const userData =
    instance.templateData && typeof instance.templateData === 'object'
      ? (instance.templateData as Record<string, unknown>)
      : {};

  const themeData = options?.palette ? buildThemeTemplateData(options.palette) : {};
  const rowValues = options?.rowValues && typeof options.rowValues === 'object' ? options.rowValues : {};
  /** ترتیب: تم → templateData اسپک → ردیف زنده (کلیدهای معیار مثل `ds_metric_*` از API/mock) */
  const data: Record<string, unknown> = { ...themeData, ...userData, ...rowValues };

  const cloned = deepClone(templateRoot);
  remapTemplateNodeIds(cloned, templateRootId, instanceId);
  let current = substitutePresentationPlaceholders(cloned, data) as PresentationNode;
  let guard = 0;
  while (presentationJsonStillHasPlaceholders(current) && guard < 12) {
    const next = substitutePresentationPlaceholders(current, data) as PresentationNode;
    if (JSON.stringify(next) === JSON.stringify(current)) break;
    current = next;
    guard += 1;
  }
  return current;
}
