import {
  FORM_SCORING_STATE_BLOCK_KEY,
  LEGACY_FORM_SCORING_STATE_BLOCK_KEY,
  mergeFormScoringStateBlocks,
} from './extensionBlock.js';

export const SHAHED_DUPLICATE_DOCUMENT_NAME_ERROR_FA =
  'فایل تکراری با نام یکسان بارگذاری شده است. فایل‌های پیوست برای هر بخش باید متفاوت باشند.';

function readScoringRowsFromFormData(formData: Record<string, unknown>): Record<string, unknown> {
  const block = mergeFormScoringStateBlocks(
    formData[FORM_SCORING_STATE_BLOCK_KEY],
    formData[LEGACY_FORM_SCORING_STATE_BLOCK_KEY],
  );
  const rows = block.rows;
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return {};
  return { ...(rows as Record<string, unknown>) };
}

/** شناسهٔ مدارکی که در `attachmentIds` ردیف‌های امتیاز به آن‌ها ارجاع شده */
export function collectShahedScoringAttachmentIds(formData: Record<string, unknown>): Set<string> {
  const rows = readScoringRowsFromFormData(formData);
  const ids = new Set<string>();
  for (const row of Object.values(rows)) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const aids = (row as { attachmentIds?: unknown }).attachmentIds;
    if (!Array.isArray(aids)) continue;
    for (const id of aids) {
      const s = String(id ?? '').trim();
      if (s) ids.add(s);
    }
  }
  return ids;
}

function shahedDocumentIdSet(formData: Record<string, unknown>): Set<string> {
  const raw = Array.isArray(formData.shahedDocuments) ? formData.shahedDocuments : [];
  const ids = new Set<string>();
  for (const d of raw) {
    if (!d || typeof d !== 'object') continue;
    const id = String((d as { id?: string }).id ?? '').trim();
    if (id) ids.add(id);
  }
  return ids;
}

/** حذف `attachmentIds` که به مدرک حذف‌شده یا موجود نیست اشاره می‌کنند */
export function scrubDanglingShahedAttachmentIds(
  formData: Record<string, unknown>,
): Record<string, unknown> {
  const knownDocIds = shahedDocumentIdSet(formData);
  const existingBlock = mergeFormScoringStateBlocks(
    formData[FORM_SCORING_STATE_BLOCK_KEY],
    formData[LEGACY_FORM_SCORING_STATE_BLOCK_KEY],
  );
  const rows = readScoringRowsFromFormData(formData);
  let touched = false;
  const nextRows: Record<string, unknown> = { ...rows };
  for (const [rid, row] of Object.entries(rows)) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const aids = Array.isArray((row as { attachmentIds?: unknown }).attachmentIds)
      ? (row as { attachmentIds: unknown[] }).attachmentIds
      : [];
    const normalized = aids.map((x) => String(x ?? '').trim()).filter(Boolean);
    const filtered = normalized.filter((id) => knownDocIds.has(id));
    if (filtered.length === normalized.length) continue;
    touched = true;
    const nextRow: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    if (filtered.length > 0) nextRow.attachmentIds = filtered;
    else delete nextRow.attachmentIds;
    nextRows[rid] = nextRow;
  }
  if (!touched) return formData;
  const block = { ...existingBlock, rows: nextRows };
  return {
    ...formData,
    [FORM_SCORING_STATE_BLOCK_KEY]: block,
    [LEGACY_FORM_SCORING_STATE_BLOCK_KEY]: block,
  };
}

/** پیوندهای معتبر یک ردیف (فقط idهایی که در `shahedDocuments` هستند) */
export function resolvedShahedAttachmentIdsForCriterion(
  formData: Record<string, unknown>,
  criterionId: string,
): string[] {
  const knownDocIds = shahedDocumentIdSet(formData);
  const row = readScoringRowsFromFormData(formData)[criterionId];
  if (!row || typeof row !== 'object' || Array.isArray(row)) return [];
  const aids = Array.isArray((row as { attachmentIds?: unknown }).attachmentIds)
    ? (row as { attachmentIds: unknown[] }).attachmentIds
    : [];
  return aids.map((x) => String(x ?? '').trim()).filter((id) => id && knownDocIds.has(id));
}

/** حذف رکوردهای `shahedDocuments` که به هیچ ردیف امتیازی وصل نیستند (پس از حذف ناقص UI/upsert) */
export function pruneUnreferencedShahedDocuments(
  formData: Record<string, unknown>,
): Record<string, unknown> {
  const scrubbed = scrubDanglingShahedAttachmentIds(formData);
  const raw = scrubbed.shahedDocuments;
  if (!Array.isArray(raw) || raw.length === 0) return scrubbed;
  const used = collectShahedScoringAttachmentIds(scrubbed);
  const pruned = raw.filter((d) => {
    if (!d || typeof d !== 'object') return false;
    const id = String((d as { id?: string }).id ?? '').trim();
    return id && used.has(id);
  });
  if (pruned.length === raw.length) return scrubbed;
  return { ...scrubbed, shahedDocuments: pruned };
}

/** یک‌جا: پیوندهای شکسته را بزند و مدارک یتیم را حذف کند */
export function normalizeShahedAttachmentState(
  formData: Record<string, unknown>,
): Record<string, unknown> {
  return pruneUnreferencedShahedDocuments(formData);
}

export function shahedDocumentsAttachedInScoring(
  formData: Record<string, unknown>,
): Array<{ id?: string; originalName?: string | null }> {
  const raw = Array.isArray(formData.shahedDocuments) ? formData.shahedDocuments : [];
  const used = collectShahedScoringAttachmentIds(formData);
  return raw.filter((d) => {
    if (!d || typeof d !== 'object') return false;
    const id = String((d as { id?: string }).id ?? '').trim();
    return id && used.has(id);
  }) as Array<{ id?: string; originalName?: string | null }>;
}

/** تکراری نام فقط بین مدارک واقعاً پیوست‌شده (نه یتیم‌های باقی‌مانده در آرایه) */
export function findDuplicateAttachedShahedDocumentOriginalNames(
  formData: Record<string, unknown>,
): string[] {
  return findDuplicateShahedDocumentOriginalNames(shahedDocumentsAttachedInScoring(formData));
}

/**
 * تکراری نام در هر `sectionId` جداگانه — هم‌خوان با پیام «برای هر بخش».
 */
export function findDuplicateAttachedShahedDocumentOriginalNamesBySection(
  formData: Record<string, unknown>,
  resolveSectionId: (criterionId: string) => string | undefined,
): string[] {
  const attachedById = new Map(
    shahedDocumentsAttachedInScoring(formData).map((d) => [String(d.id ?? '').trim(), d]),
  );
  const rows = readScoringRowsFromFormData(formData);
  const bySection = new Map<string, Array<{ originalName?: string | null }>>();

  for (const [criterionId, row] of Object.entries(rows)) {
    const sectionId = String(resolveSectionId(criterionId) ?? '').trim();
    if (!sectionId) continue;
    const aids = Array.isArray((row as { attachmentIds?: unknown }).attachmentIds)
      ? (row as { attachmentIds: unknown[] }).attachmentIds
      : [];
    for (const aid of aids) {
      const doc = attachedById.get(String(aid ?? '').trim());
      if (!doc) continue;
      const list = bySection.get(sectionId) ?? [];
      list.push(doc);
      bySection.set(sectionId, list);
    }
  }

  const dupes = new Set<string>();
  for (const list of bySection.values()) {
    for (const name of findDuplicateShahedDocumentOriginalNames(list)) {
      dupes.add(name);
    }
  }
  return [...dupes].sort((a, b) => a.localeCompare(b, 'fa'));
}

export function shahedDocumentsAttachedInSection(
  formData: Record<string, unknown>,
  criteria: ReadonlyArray<{ id: string; sectionId: string }>,
  sectionId: string,
): Array<{ originalName?: string | null }> {
  const sectionCriterionIds = new Set(
    criteria.filter((c) => c.sectionId === sectionId).map((c) => c.id),
  );
  const attachedById = new Map(
    shahedDocumentsAttachedInScoring(formData).map((d) => [String(d.id ?? '').trim(), d]),
  );
  const rows = readScoringRowsFromFormData(formData);
  const out: Array<{ originalName?: string | null }> = [];
  const seen = new Set<string>();

  for (const [criterionId, row] of Object.entries(rows)) {
    if (!sectionCriterionIds.has(criterionId)) continue;
    const aids = Array.isArray((row as { attachmentIds?: unknown }).attachmentIds)
      ? (row as { attachmentIds: unknown[] }).attachmentIds
      : [];
    for (const aid of aids) {
      const id = String(aid ?? '').trim();
      if (!id || seen.has(id)) continue;
      const doc = attachedById.get(id);
      if (!doc) continue;
      seen.add(id);
      out.push(doc);
    }
  }
  return out;
}

/** نام فایل برای مقایسهٔ تکراری — بدون حساسیت به حروف، فقط نام پایه */
export function normalizeShahedDocumentOriginalName(name: string): string {
  const raw = String(name ?? '').trim();
  if (!raw) return '';
  const base = raw.replace(/\\/g, '/').split('/').pop() ?? raw;
  return base.trim().toLowerCase();
}

export function findDuplicateShahedDocumentOriginalNames(
  docs: ReadonlyArray<{ originalName?: string | null }>,
): string[] {
  const counts = new Map<string, { display: string; count: number }>();
  for (const d of docs) {
    const display = String(d.originalName ?? '').trim();
    const key = normalizeShahedDocumentOriginalName(display);
    if (!key) continue;
    const prev = counts.get(key);
    if (prev) prev.count += 1;
    else counts.set(key, { display: display || key, count: 1 });
  }
  const dupes: string[] = [];
  for (const { display, count } of counts.values()) {
    if (count >= 2) dupes.push(display);
  }
  return dupes.sort((a, b) => a.localeCompare(b, 'fa'));
}

export function shahedDocumentNameConflictsWithExisting(
  existing: ReadonlyArray<{ originalName?: string | null }>,
  candidateName: string,
): boolean {
  const key = normalizeShahedDocumentOriginalName(candidateName);
  if (!key) return false;
  return existing.some(
    (d) => normalizeShahedDocumentOriginalName(String(d.originalName ?? '')) === key,
  );
}
