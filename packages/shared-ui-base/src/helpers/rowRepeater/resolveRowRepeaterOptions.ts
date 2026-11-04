import type { RowRepeaterConfig, RowRepeaterSelectOption } from './types';

export function resolveContextKeyValue(
  hostContext: Record<string, unknown> | undefined,
  contextKey: string | undefined,
): number | null {
  if (!contextKey || !hostContext) return null;
  const raw = hostContext[contextKey];
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function resolveShiftOptions(config?: RowRepeaterConfig): RowRepeaterSelectOption[] {
  return Array.isArray(config?.shiftOptions) ? config.shiftOptions : [];
}

export function resolveGradeOptions(
  config: RowRepeaterConfig | undefined,
  hostContext?: Record<string, unknown>,
): RowRepeaterSelectOption[] {
  const catalog = Array.isArray(config?.gradeOptions) ? config.gradeOptions : [];
  if (catalog.length === 0) return [];

  const stageTypeId = resolveContextKeyValue(hostContext, config?.stageFilterContextKey);
  const sets = config?.stageGradeSets;
  if (stageTypeId == null || !sets || typeof sets !== 'object') return catalog;

  const allowed = sets[String(stageTypeId)];
  if (!Array.isArray(allowed) || allowed.length === 0) return catalog;

  const allowedSet = new Set(allowed.map((n) => String(n)));
  return catalog.filter((o) => allowedSet.has(String(o.value)));
}

export function formatFaDigits(value: string | number): string {
  const s = String(value ?? '');
  return s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)] ?? d);
}
