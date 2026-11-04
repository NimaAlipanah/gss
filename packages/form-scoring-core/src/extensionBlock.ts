/**
 * تشخیص بلوک امتیاز فرم داخل `spec.extensions`.
 * نام کانونیک: `formScoring` — نام قدیمی: `shahedScoring` (پیش‌ثبت‌نام شاهد).
 */

export const FORM_SCORING_SPEC_EXTENSION_KEY = 'formScoring' as const;
export const LEGACY_FORM_SCORING_SPEC_EXTENSION_KEY = 'shahedScoring' as const;
/** اسپک امتیاز شاهد به‌ازای flowKey — داخل `spec.extensions` فرم wizard_04b */
export const SHAHED_SCORING_BY_FLOW_EXTENSION_KEY = 'shahedScoringByFlow' as const;

function looksLikeFormScoringBlock(x: unknown): x is Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return 'schemaVersion' in o && Array.isArray(o.criteria);
}

/**
 * بلوک اسپک امتیاز را برمی‌گرداند؛ اول `formScoring`، در غیر این صورت `shahedScoring`.
 */
export function getFormScoringSpecBlockFromExtensions(extensions: unknown): unknown | null {
  if (!extensions || typeof extensions !== 'object' || Array.isArray(extensions)) return null;
  const ext = extensions as Record<string, unknown>;
  const primary = ext[FORM_SCORING_SPEC_EXTENSION_KEY];
  if (looksLikeFormScoringBlock(primary)) return primary;
  const legacy = ext[LEGACY_FORM_SCORING_SPEC_EXTENSION_KEY];
  if (looksLikeFormScoringBlock(legacy)) return legacy;
  return null;
}

/**
 * اسپک امتیاز برای یک فلو: اول `shahedScoringByFlow[flowKey]`، سپس بلوک سراسری formScoring/shahedScoring.
 */
export function getFormScoringSpecBlockForFlowFromExtensions(
  extensions: unknown,
  flowKey: string,
): unknown | null {
  const fk = String(flowKey ?? '').trim();
  if (fk && extensions && typeof extensions === 'object' && !Array.isArray(extensions)) {
    const byFlowRaw = (extensions as Record<string, unknown>)[SHAHED_SCORING_BY_FLOW_EXTENSION_KEY];
    if (byFlowRaw && typeof byFlowRaw === 'object' && !Array.isArray(byFlowRaw)) {
      const perFlow = (byFlowRaw as Record<string, unknown>)[fk];
      if (looksLikeFormScoringBlock(perFlow)) return perFlow;
    }
  }
  return getFormScoringSpecBlockFromExtensions(extensions);
}

/**
 * نام کلیدی که بلوک تحت آن در extensions ذخیره شده (برای ویرایش بدون جابه‌جایی ناخواسته).
 */
export function resolveFormScoringSpecExtensionKey(extensions: unknown): typeof FORM_SCORING_SPEC_EXTENSION_KEY | typeof LEGACY_FORM_SCORING_SPEC_EXTENSION_KEY | null {
  if (!extensions || typeof extensions !== 'object' || Array.isArray(extensions)) return null;
  const ext = extensions as Record<string, unknown>;
  const primary = ext[FORM_SCORING_SPEC_EXTENSION_KEY];
  if (looksLikeFormScoringBlock(primary)) return FORM_SCORING_SPEC_EXTENSION_KEY;
  const legacy = ext[LEGACY_FORM_SCORING_SPEC_EXTENSION_KEY];
  if (looksLikeFormScoringBlock(legacy)) return LEGACY_FORM_SCORING_SPEC_EXTENSION_KEY;
  return null;
}

/** کلید بلوک state ردیف‌ها در `formData` / runtimeContext */
export const FORM_SCORING_STATE_BLOCK_KEY = 'formScoring' as const;
/** کلید قدیمی (پیش‌ثبت‌نام شاهد) — برای خواندن ذخیرهٔ قبلی و آینه‌کردن هنگام ذخیره */
export const LEGACY_FORM_SCORING_STATE_BLOCK_KEY = 'shahedScoring' as const;

function scoringRowQuantity(row: Record<string, unknown> | undefined): number {
  if (!row) return 0;
  const q = row.quantity;
  const n = typeof q === 'number' ? q : Number(q);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** ردیف «غنی‌تر» برای ادغام ذخیرهٔ ناقص (مثلاً upsert قبل از اتمام آپلود). */
export function mergeScoringRowStates(
  a: Record<string, unknown> | undefined,
  b: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const left = a && typeof a === 'object' && !Array.isArray(a) ? { ...a } : undefined;
  const right = b && typeof b === 'object' && !Array.isArray(b) ? { ...b } : undefined;
  if (!left) return right ?? { quantity: 0, source: 'SELF' };
  if (!right) return left;

  const q = Math.max(scoringRowQuantity(left), scoringRowQuantity(right));
  const sourceRaw = String(left.source ?? right.source ?? 'SELF').trim();
  const source = sourceRaw === 'INQUIRY' || sourceRaw === 'SELF' ? sourceRaw : 'SELF';
  const ids = new Set<string>();
  for (const row of [left, right]) {
    const aids = row.attachmentIds;
    if (!Array.isArray(aids)) continue;
    for (const id of aids) {
      const s = String(id ?? '').trim();
      if (s) ids.add(s);
    }
  }
  const out: Record<string, unknown> = { ...right, ...left, quantity: q, source };
  if (ids.size > 0) out.attachmentIds = [...ids];
  else delete out.attachmentIds;
  return out;
}

/** quantity از primary؛ attachmentIds فقط وقتی quantity>0 (اتحاد با secondary). */
export function mergeScoringRowStatesPreferPrimary(
  primary: Record<string, unknown> | undefined,
  secondary: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const left = primary && typeof primary === 'object' && !Array.isArray(primary) ? { ...primary } : undefined;
  const right = secondary && typeof secondary === 'object' && !Array.isArray(secondary) ? { ...secondary } : undefined;
  if (!left) return right ?? { quantity: 0, source: 'SELF' };
  if (!right) {
    const qOnly = scoringRowQuantity(left);
    if (qOnly <= 0) {
      const { attachmentIds: _, ...rest } = left;
      return { ...rest, quantity: 0, source: left.source ?? 'SELF' };
    }
    return left;
  }

  const q = scoringRowQuantity(left);
  const sourceRaw = String(left.source ?? right.source ?? 'SELF').trim();
  const source = sourceRaw === 'INQUIRY' || sourceRaw === 'SELF' ? sourceRaw : 'SELF';
  if (q <= 0) {
    const out: Record<string, unknown> = { ...right, ...left, quantity: 0, source };
    delete out.attachmentIds;
    return out;
  }

  const ids = new Set<string>();
  for (const row of [left, right]) {
    const aids = row.attachmentIds;
    if (!Array.isArray(aids)) continue;
    for (const id of aids) {
      const s = String(id ?? '').trim();
      if (s) ids.add(s);
    }
  }
  const out: Record<string, unknown> = { ...right, ...left, quantity: q, source };
  if (ids.size > 0) out.attachmentIds = [...ids];
  else delete out.attachmentIds;
  return out;
}

function readScoringRowsFromBlock(block: unknown): Record<string, unknown> {
  if (!block || typeof block !== 'object' || Array.isArray(block)) return {};
  const rows = (block as { rows?: unknown }).rows;
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return {};
  return { ...(rows as Record<string, unknown>) };
}

/** ادغام دو بلوک formScoring/shahedScoring — به‌ازای هر کلید ردیف، حالت غنی‌تر حفظ می‌شود. */
export function mergeFormScoringStateBlocks(primary: unknown, secondary: unknown): Record<string, unknown> {
  const a = primary && typeof primary === 'object' && !Array.isArray(primary) ? (primary as Record<string, unknown>) : {};
  const b = secondary && typeof secondary === 'object' && !Array.isArray(secondary) ? (secondary as Record<string, unknown>) : {};
  const mergedRows: Record<string, unknown> = { ...readScoringRowsFromBlock(b), ...readScoringRowsFromBlock(a) };
  for (const id of new Set([...Object.keys(readScoringRowsFromBlock(a)), ...Object.keys(readScoringRowsFromBlock(b))])) {
    mergedRows[id] = mergeScoringRowStates(
      readScoringRowsFromBlock(a)[id] as Record<string, unknown> | undefined,
      readScoringRowsFromBlock(b)[id] as Record<string, unknown> | undefined,
    );
  }
  const svRaw = a.specSchemaVersion ?? b.specSchemaVersion;
  const schemaVersion = typeof svRaw === 'number' ? svRaw : Number(svRaw);
  return {
    ...b,
    ...a,
    specSchemaVersion: Number.isFinite(schemaVersion) ? schemaVersion : svRaw,
    rows: mergedRows,
  };
}

/**
 * ادغام بلوک‌ها با اولویت quantity/منبع primary (معمولاً runtime والد).
 * برای ادغام با parent_cases تا «ندارد» + حذف مدرک روی سرور برگردانده نشود.
 */
export function mergeFormScoringStateBlocksPreferPrimary(
  primary: unknown,
  secondary: unknown,
): Record<string, unknown> {
  const a = primary && typeof primary === 'object' && !Array.isArray(primary) ? (primary as Record<string, unknown>) : {};
  const b = secondary && typeof secondary === 'object' && !Array.isArray(secondary) ? (secondary as Record<string, unknown>) : {};
  const mergedRows: Record<string, unknown> = { ...readScoringRowsFromBlock(b), ...readScoringRowsFromBlock(a) };
  for (const id of new Set([...Object.keys(readScoringRowsFromBlock(a)), ...Object.keys(readScoringRowsFromBlock(b))])) {
    mergedRows[id] = mergeScoringRowStatesPreferPrimary(
      readScoringRowsFromBlock(a)[id] as Record<string, unknown> | undefined,
      readScoringRowsFromBlock(b)[id] as Record<string, unknown> | undefined,
    );
  }
  const svRaw = a.specSchemaVersion ?? b.specSchemaVersion;
  const schemaVersion = typeof svRaw === 'number' ? svRaw : Number(svRaw);
  return {
    ...b,
    ...a,
    specSchemaVersion: Number.isFinite(schemaVersion) ? schemaVersion : svRaw,
    rows: mergedRows,
  };
}

/** formScoring و shahedScoring را هم‌تراز می‌کند؛ اگر هر دو باشند ادغام می‌شوند. */
export function coerceLegacyScoringBlockIntoPrimary(formData: Record<string, unknown>): Record<string, unknown> {
  const out = { ...formData };
  const cur = out[FORM_SCORING_STATE_BLOCK_KEY];
  const leg = out[LEGACY_FORM_SCORING_STATE_BLOCK_KEY];
  if (cur && typeof cur === 'object' && leg && typeof leg === 'object') {
    out[FORM_SCORING_STATE_BLOCK_KEY] = mergeFormScoringStateBlocks(cur, leg);
    return out;
  }
  if (cur && typeof cur === 'object') return out;
  if (leg && typeof leg === 'object') {
    out[FORM_SCORING_STATE_BLOCK_KEY] = leg;
  }
  return out;
}

/** پس از ویرایش UI روی `formScoring`، همان شیء را زیر کلید قدیمی هم می‌گذارد تا مصرف‌کننده‌های قدیمی نشکنند. */
export function mirrorScoringBlockToLegacyAlias(formData: Record<string, unknown>): Record<string, unknown> {
  const out = { ...formData };
  const b = out[FORM_SCORING_STATE_BLOCK_KEY];
  if (b && typeof b === 'object') {
    out[LEGACY_FORM_SCORING_STATE_BLOCK_KEY] = b;
  }
  return out;
}

/** پس از document-meta: پیوند شناسهٔ مدرک به ردیف معیار در formScoring/shahedScoring */
export function linkShahedDocumentToCriterionRow(
  formData: Record<string, unknown>,
  criterionId: string,
  docId: string,
): Record<string, unknown> {
  const cid = String(criterionId ?? '').trim();
  const did = String(docId ?? '').trim();
  if (!cid || !did) return formData;

  const fd = coerceLegacyScoringBlockIntoPrimary({ ...formData });
  const block = mergeFormScoringStateBlocks(
    fd[FORM_SCORING_STATE_BLOCK_KEY],
    fd[LEGACY_FORM_SCORING_STATE_BLOCK_KEY],
  );
  const rows = { ...readScoringRowsFromBlock(block) };
  const prev = rows[cid];
  const base =
    prev && typeof prev === 'object' && !Array.isArray(prev)
      ? (prev as Record<string, unknown>)
      : { quantity: 0, source: 'SELF' };
  const prevAids = Array.isArray(base.attachmentIds)
    ? (base.attachmentIds as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
    : [];
  const attachmentIds = [...new Set([...prevAids, did])];
  rows[cid] = mergeScoringRowStates(base, { attachmentIds, source: base.source ?? 'SELF' });
  const nextBlock = { ...block, rows };
  return mirrorScoringBlockToLegacyAlias({
    ...fd,
    [FORM_SCORING_STATE_BLOCK_KEY]: nextBlock,
  });
}

type ScoringCriterionIdRef = { id: string; legacySourceId?: number };

function legacyRowKeyCandidates(legacySourceId: number): string[] {
  const n = legacySourceId;
  return [`row_${String(n).padStart(2, '0')}`, `row_${n}`];
}

function pickRowStateForCriterion(
  oldRows: Record<string, unknown>,
  criterion: ScoringCriterionIdRef,
): Record<string, unknown> {
  let merged: Record<string, unknown> | undefined;
  const direct = oldRows[criterion.id];
  if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
    merged = mergeScoringRowStates(merged, direct as Record<string, unknown>);
  }
  const legacyId = criterion.legacySourceId;
  if (legacyId != null && Number.isFinite(legacyId)) {
    for (const key of legacyRowKeyCandidates(legacyId)) {
      const leg = oldRows[key];
      if (leg && typeof leg === 'object' && !Array.isArray(leg)) {
        merged = mergeScoringRowStates(merged, leg as Record<string, unknown>);
      }
    }
  }
  return merged ?? { quantity: 0, source: 'SELF' };
}

/**
 * قبل از submit: فقط ردیف‌های معیارهای اسپک فعلی + specSchemaVersion هم‌خوان با اسپک.
 * کلیدهای قدیمی row_XX حذف می‌شوند (در صورت legacySourceId از همان ردیف کپی می‌شود).
 */
export function normalizeFormScoringStateForSpec(
  formData: Record<string, unknown>,
  spec: { schemaVersion: number; criteria: ScoringCriterionIdRef[] },
): Record<string, unknown> {
  const fd = coerceLegacyScoringBlockIntoPrimary(formData);
  const block = fd[FORM_SCORING_STATE_BLOCK_KEY];
  const oldRows =
    block && typeof block === 'object' && !Array.isArray(block)
      ? (((block as { rows?: unknown }).rows ?? {}) as Record<string, unknown>)
      : {};
  const nextRows: Record<string, unknown> = {};
  for (const c of spec.criteria) {
    nextRows[c.id] = pickRowStateForCriterion(oldRows, c);
  }
  const nextBlock = {
    specSchemaVersion: spec.schemaVersion,
    rows: nextRows,
  };
  return mirrorScoringBlockToLegacyAlias({
    ...fd,
    [FORM_SCORING_STATE_BLOCK_KEY]: nextBlock,
  });
}
