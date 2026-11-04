import type { BasePalette, BasePaletteColor } from '../../types';
import type {
  PresentationNode,
  ExpandPresentationTemplateOptions,
  SubstitutePresentationPlaceholdersOptions,
} from '../../types';
import { getNestedValue } from '../DynamicFormRenderer/validation';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toPersianDigits(value: unknown): string {
  return String(value ?? '').replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

function looksLikeCssColor(value: string): boolean {
  const s = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return true;
  if (/^rgba?\(/i.test(s)) return true;
  if (/^hsla?\(/i.test(s)) return true;
  return false;
}

function formatPresentationPlaceholderValue(
  value: unknown,
  options?: SubstitutePresentationPlaceholdersOptions,
): string {
  if (value === null || value === undefined) return '';
  if (options?.usePersianDigits) {
    if (typeof value === 'number' && Number.isFinite(value)) return toPersianDigits(value);
    if (typeof value === 'string') {
      if (looksLikeCssColor(value)) return value;
      // نگه‌داشتن placeholderهای تودرتو (مثلاً {{schools.topSchools.0.name}}) — رقم ایندکس آرایه فارسی نشود
      if (/\{\{\s*[^}]+\s*\}\}/.test(value)) return value;
      const trimmed = value.trim();
      // اعداد خالص برای CSS (مثلاً عرض نوار پیشرفت «40%») لاتین بمانند
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
      return toPersianDigits(value);
    }
  }
  return String(value);
}

function paletteMain(c: BasePaletteColor | undefined): string {
  return c && typeof c.main === 'string' ? c.main : '';
}

function paletteMainWithFallback(
  c: BasePaletteColor | undefined,
  fallback: string,
): string {
  const main = paletteMain(c);
  return main.trim() !== '' ? main : fallback;
}

/**
 * مقادیر قابل استفاده در `{{theme.color.*}}` داخل اسپک پرزنتیشن (الگو و templateData).
 * با `palette` تم فعلی (مثلاً روشن/تاریک) پر می‌شود.
 */
export function buildThemeTemplateData(palette: BasePalette): Record<string, string> {
  const textPri = palette.text?.primary;
  const textSec = palette.text?.secondary;
  const primary = paletteMainWithFallback(palette.primary, '#1976d2');
  return {
    'theme.color.primary': primary,
    'theme.color.secondary': paletteMainWithFallback(palette.secondary, '#9c27b0'),
    'theme.color.error': paletteMainWithFallback(palette.error, '#d32f2f'),
    'theme.color.danger': paletteMainWithFallback(palette.error, '#d32f2f'),
    'theme.color.warning': paletteMainWithFallback(palette.warning, '#ed6c02'),
    'theme.color.success': paletteMainWithFallback(palette.success, '#2e7d32'),
    'theme.color.info': paletteMainWithFallback(palette.info, primary),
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

/** مقدار یک نگهدارنده: اول کلید تخت روی `data` (مثل `theme.color.primary`)، بعد مسیر نقطه‌ای (مثل `app.user.username`). */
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
  options?: SubstitutePresentationPlaceholdersOptions,
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, rawKey: string) => {
      const key = rawKey.trim();
      const v = resolvePresentationPlaceholderValue(data, key);
      if (v === null || v === undefined) return '';
      return formatPresentationPlaceholderValue(v, options);
    });
  }
  if (Array.isArray(value)) {
    return value.map((x) => substitutePresentationPlaceholders(x, data, options));
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o)) {
      out[k] = substitutePresentationPlaceholders(o[k], data, options);
    }
    return out;
  }
  return value;
}

/**
 * چندمرحله‌ای `substitutePresentationPlaceholders` روی درخت (مثلاً `templateData`) تا زنجیرهٔ
 * `{{district_school_occupancy_pct}}` → `{{schools.topSchools.0.occupancy}}` → `40` کامل شود.
 * برای `stateVariants` روی نودهای بازشدهٔ template لازم است.
 */
export function resolvePresentationPlaceholderTree(
  value: unknown,
  data: Record<string, unknown>,
  options?: SubstitutePresentationPlaceholdersOptions,
): unknown {
  let current = substitutePresentationPlaceholders(value, data, options);
  let guard = 0;
  while (presentationJsonStillHasPlaceholders(current) && guard < 12) {
    const next = substitutePresentationPlaceholders(current, data, options);
    if (JSON.stringify(next) === JSON.stringify(current)) break;
    current = next;
    guard += 1;
  }
  return current;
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
  const substituteOptions: SubstitutePresentationPlaceholdersOptions = {
    usePersianDigits: options?.usePersianDigits === true,
  };

  const cloned = deepClone(templateRoot);
  remapTemplateNodeIds(cloned, templateRootId, instanceId);
  let current = substitutePresentationPlaceholders(cloned, data, substituteOptions) as PresentationNode;
  let guard = 0;
  while (presentationJsonStillHasPlaceholders(current) && guard < 12) {
    const next = substitutePresentationPlaceholders(current, data, substituteOptions) as PresentationNode;
    if (JSON.stringify(next) === JSON.stringify(current)) break;
    current = next;
    guard += 1;
  }
  return current;
}
