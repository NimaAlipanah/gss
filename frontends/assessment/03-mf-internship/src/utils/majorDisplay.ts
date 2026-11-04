import { loadSidaMajorLabels, sidaMajorLabel } from '../data/sidaMajorLabels';
import { toPersianDigits } from './persianDigits';

const NUMERIC_MAJOR_ID = /^\d+$/;

/** نمایش «عنوان / کد» برای رشته‌های سیدا؛ اگر عنوان نبود فقط کد */
export function formatMajorCodeWithTitle(majorId: string, title?: string | null): string {
  const id = String(majorId ?? '').trim();
  if (!id) return '';
  if (!NUMERIC_MAJOR_ID.test(id)) return id;
  const t = String(title ?? '').trim();
  if (!t || t === `رشته ${id}`) return toPersianDigits(id);
  if (t === id || t.includes(id)) return t;
  return `${t} / ${toPersianDigits(id)}`;
}

export function formatMajorDisplayValue(raw: string): string {
  const id = String(raw ?? '').trim();
  if (!id) return '';
  if (!NUMERIC_MAJOR_ID.test(id)) return raw;
  return formatMajorCodeWithTitle(id, sidaMajorLabel(id));
}

export async function ensureMajorDisplayLoaded(rawMajor: string): Promise<string> {
  const id = String(rawMajor ?? '').trim();
  if (!id) return '';
  if (!NUMERIC_MAJOR_ID.test(id)) return rawMajor;
  await loadSidaMajorLabels([id]);
  return formatMajorDisplayValue(id);
}
