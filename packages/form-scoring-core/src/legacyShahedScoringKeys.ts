/**
 * شناسه‌های پایدار برای import درخت امتیاز شاهد (API قدیمی با id عددی).
 * الگو: shahed.section.{n} / shahed.criterion.{n} / shahed.cap.section.{n}
 */

export const SHAHED_DEFAULT_ATTACHMENT_ACCEPT =
  '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/*';

export const SHAHED_DEFAULT_ATTACHMENT_MAX_BYTES = 5_242_880;

export const SHAHED_DEFAULT_ATTACHMENT_MAX_FILES = 1;

export function shahedSectionIdFromLegacy(legacySectionId: number): string {
  return `shahed.section.${legacySectionId}`;
}

export function shahedCriterionIdFromLegacy(legacyRowId: number): string {
  return `shahed.criterion.${legacyRowId}`;
}

export function shahedCapGroupIdFromLegacySection(legacySectionId: number): string {
  return `shahed.cap.section.${legacySectionId}`;
}

/** شناسهٔ قدیمی legacy_row_* یا legacy_section_* را به شناسهٔ جدید نگاشت می‌کند (در غیر این صورت همان مقدار). */
export function normalizeShahedCriterionId(id: string): string {
  const m = /^legacy_row_(\d+)$/.exec(String(id ?? '').trim());
  if (m) return shahedCriterionIdFromLegacy(Number(m[1]));
  return String(id ?? '').trim();
}

export function normalizeShahedSectionId(sectionId: string): string {
  const m = /^legacy_section_(\d+)$/.exec(String(sectionId ?? '').trim());
  if (m) return shahedSectionIdFromLegacy(Number(m[1]));
  return String(sectionId ?? '').trim();
}
