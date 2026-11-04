/**
 * برچسب رشته‌های سیدا — از API سرویس کارورزی (جدول internship.major_internship_catalog).
 */
import { fetchMajorLabels } from '../api/sidaMajors';

const labelCache: Record<string, string> = {};

export function setSidaMajorLabelsCache(labels: Record<string, string>): void {
  Object.assign(labelCache, labels);
}

export function sidaMajorLabel(majorId: string): string {
  const id = String(majorId ?? '').trim();
  if (!id) return '';
  return labelCache[id] ?? `رشته ${id}`;
}

/** بارگذاری برچسب‌ها از دیتابیس و به‌روزرسانی کش */
export async function loadSidaMajorLabels(ids: string[]): Promise<Record<string, string>> {
  const labels = await fetchMajorLabels(ids);
  setSidaMajorLabelsCache(labels);
  return labels;
}
