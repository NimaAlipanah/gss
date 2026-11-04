import type { BasePalette } from '../../types';
import type { NodeSettings } from '../../types';
import { getNestedValue, convertPersianDigits } from '../DynamicFormRenderer/validation';
import { buildThemeTemplateData } from './expandPresentationTemplate';

function parseStatNumberFromPresentationValue(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  let s = String(value ?? '').trim();
  if (!s) return 0;
  s = convertPersianDigits(s).replace(/[^\d.-]/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function isValidStackedBarColor(color: string): boolean {
  const s = color.trim();
  if (!s || s === 'transparent') return false;
  if (/\{\{/.test(s)) return false;
  return true;
}

function presentationStyleValues(
  values: Record<string, unknown>,
  palette: BasePalette,
): Record<string, unknown> {
  const themeData = buildThemeTemplateData(palette);
  return { ...values, ...themeData };
}

function resolvePresentationStyleToken(
  raw: unknown,
  values: Record<string, unknown>,
): string {
  if (raw == null) return '';
  if (typeof raw !== 'string') return String(raw).trim();
  let current = raw.trim();
  for (let pass = 0; pass < 8; pass += 1) {
    if (!/\{\{\s*([^}]+?)\s*\}\}/.test(current)) break;
    const next = current.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, rawKey: string) => {
      const key = rawKey.trim();
      const v =
        Object.prototype.hasOwnProperty.call(values, key)
          ? values[key as keyof typeof values]
          : getNestedValue(values, key);
      if (v === null || v === undefined) return '';
      return String(v);
    });
    if (next === current) break;
    current = next.trim();
  }
  return current;
}

function resolveSegmentWidth(
  widthToken: unknown,
  values: Record<string, unknown>,
): number {
  const styleValues = values;
  let resolved = resolvePresentationStyleToken(widthToken, styleValues);
  let widthNum = parseStatNumberFromPresentationValue(resolved);
  if (widthNum > 0) return widthNum;

  for (const match of String(widthToken ?? '').matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)) {
    const path = match[1]?.trim();
    if (!path) continue;
    widthNum = parseStatNumberFromPresentationValue(getNestedValue(values, path));
    if (widthNum > 0) return widthNum;
  }
  return 0;
}

function resolveSegmentColor(
  colorToken: unknown,
  values: Record<string, unknown>,
  palette: BasePalette,
): string {
  const styleValues = presentationStyleValues(values, palette);
  let resolved = resolvePresentationStyleToken(colorToken, styleValues);
  if (isValidStackedBarColor(resolved)) return resolved;

  const themeMatch = String(colorToken ?? '').match(/theme\.color\.(\w+)/);
  if (themeMatch?.[1]) {
    const fromTheme = styleValues[`theme.color.${themeMatch[1]}`];
    if (typeof fromTheme === 'string' && isValidStackedBarColor(fromTheme)) return fromTheme;
  }
  return '';
}

function countTemplateSegmentSlots(values: Record<string, unknown>): number {
  let max = 0;
  for (let i = 1; i <= 7; i += 1) {
    if (values[`seg${i}_width`] != null || values[`seg${i}_color`] != null) {
      max = i;
    }
  }
  return max;
}

export type StackedBarRenderSegment = {
  width: string;
  widthNum: number;
  color: string;
  opacity: number;
};

export function buildStackedBarRenderSegments(
  cfg: NodeSettings['stackedBar'] | undefined,
  values: Record<string, unknown>,
  palette: BasePalette,
): StackedBarRenderSegment[] {
  const cfgSegments = cfg?.segments ?? [];
  const slotCount = Math.max(cfgSegments.length, countTemplateSegmentSlots(values));
  if (slotCount <= 0) return [];

  const parsed = Array.from({ length: slotCount }, (_, index) => {
    const cfgSeg = cfgSegments[index];
    const widthToken = values[`seg${index + 1}_width`] ?? cfgSeg?.widthFrom;
    const colorToken = values[`seg${index + 1}_color`] ?? cfgSeg?.color;
    if (widthToken == null && colorToken == null) return null;

    const widthNum = resolveSegmentWidth(widthToken, values);
    const color = resolveSegmentColor(colorToken, values, palette);
    if (!isValidStackedBarColor(color) || !Number.isFinite(widthNum) || widthNum <= 0) {
      return null;
    }
    return {
      widthNum,
      color,
      opacity: typeof cfgSeg?.opacity === 'number' ? cfgSeg.opacity : 1,
    };
  }).filter(
    (seg): seg is { widthNum: number; color: string; opacity: number } => seg != null,
  );

  const totalWidth = parsed.reduce((sum, seg) => sum + seg.widthNum, 0);
  if (totalWidth <= 0) return [];

  return [...parsed]
    .sort((a, b) => b.widthNum - a.widthNum)
    .map((seg) => ({
      widthNum: seg.widthNum,
      width: `${(seg.widthNum / totalWidth) * 100}%`,
      color: seg.color,
      opacity: seg.opacity,
    }));
}
