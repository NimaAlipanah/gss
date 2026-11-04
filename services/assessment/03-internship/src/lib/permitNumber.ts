import { currentShamsiYear } from './shamsiCalendar.js';

const GENERIC_ITEM_IDS = new Set(['case', 'item', 'default']);

function caseIdSegment(caseId: string): string {
  return String(caseId || '')
    .replace(/-/g, '')
    .slice(0, 8)
    .toUpperCase();
}

function itemIdSuffix(itemId: string): string | null {
  const raw = String(itemId || '').trim();
  if (!raw || GENERIC_ITEM_IDS.has(raw.toLowerCase())) return null;

  const normalized = raw.replace(/^case_item_/i, '').replace(/-/g, '');
  if (!normalized || GENERIC_ITEM_IDS.has(normalized.toLowerCase())) return null;

  const suffix =
    normalized.length <= 4 ? normalized.toUpperCase() : normalized.slice(-4).toUpperCase();
  if (!suffix || GENERIC_ITEM_IDS.has(suffix.toLowerCase())) return null;
  return suffix;
}

/** کد مجوز: INT-{سال شمسی}-{۸ کاراکتر اول caseId} [-{پسوند آیتم در صورت معنادار بودن}] */
export function buildInternshipPermitNumber(caseId: string, itemId?: string | null): string {
  const year = currentShamsiYear();
  const base = `INT-${year}-${caseIdSegment(caseId)}`;
  const suffix = itemId ? itemIdSuffix(itemId) : null;
  return suffix ? `${base}-${suffix}` : base;
}
