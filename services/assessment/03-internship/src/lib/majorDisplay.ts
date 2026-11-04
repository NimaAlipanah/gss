import { getMajorLabelsByIds } from './majorInternshipCatalogRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const NUMERIC_MAJOR_ID = /^\d+$/;

/** نمایش «عنوان / کد» برای رشته‌های سیدا؛ بدون عنوان واقعی → «رشته {کد}» */
export function formatMajorCodeWithTitle(majorId: string, title?: string | null): string {
  const id = str(majorId);
  if (!id) return '';
  if (!NUMERIC_MAJOR_ID.test(id)) return id;
  const t = str(title);
  const fallback = `رشته ${id}`;
  if (!t || t === id || t === fallback) return fallback;
  if (t.includes(id)) return t;
  return `${t} / ${id}`;
}

export async function resolveMajorDisplaysByIds(
  majorIds: string[],
): Promise<Record<string, string>> {
  const numericIds = [...new Set(majorIds.map(str).filter((id) => NUMERIC_MAJOR_ID.test(id)))];
  if (!numericIds.length) return {};
  const labels = await getMajorLabelsByIds(numericIds);
  const out: Record<string, string> = {};
  for (const id of numericIds) {
    out[id] = formatMajorCodeWithTitle(id, labels[id]);
  }
  return out;
}

export function applyMajorDisplay(rawMajor: string, displaysById: Record<string, string>): string {
  const id = str(rawMajor);
  if (!id) return '';
  return displaysById[id] ?? formatMajorCodeWithTitle(id, null);
}
