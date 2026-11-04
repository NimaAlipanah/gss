import { formatOrganUnitCode } from './hqOrganUnitDisplay';

/** برچسب نمایشی مدرسه: «نام (کد local_id)» — فقط برای UI، نه مقایسهٔ business. */
export function formatSchoolNameWithLocalId(
  name?: string | null,
  localId?: string | null,
): string {
  const n = String(name ?? '').trim();
  const code = formatOrganUnitCode(localId) ?? String(localId ?? '').trim();
  if (n && code) return `${n} (${code})`;
  if (n) return n;
  if (code) return code;
  return '';
}

function normalizeOrgPathKey(path: string): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

export function lookupOrganLocalIdInMap(
  map: Record<string, string>,
  path: string | null | undefined,
): string {
  const key = normalizeOrgPathKey(String(path ?? ''));
  if (!key) return '';
  if (map[key]) return String(map[key]).trim();
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (normalizeOrgPathKey(k).toLowerCase() === lower) return String(v).trim();
  }
  return '';
}
