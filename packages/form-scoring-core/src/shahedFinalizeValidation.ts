import { criterionRequiresRowAttachment, resolveCriterionEntryMode } from './criterionEntryMode.js';
import { filterFormScoringSpecForTargetGrade } from './shahedLegacyGradeVisibility.js';
import { alignInquiryTierBasisWithLabel } from './shahedInquiryCriterion.js';
import { resolvedShahedAttachmentIdsForCriterion } from './shahedDocumentDuplicateNames.js';
import {
  mergeFormScoringStateBlocks,
  FORM_SCORING_STATE_BLOCK_KEY,
  LEGACY_FORM_SCORING_STATE_BLOCK_KEY,
} from './extensionBlock.js';
import { resolveTargetGradeFromPreregFormData } from './preregFormGrade.js';
import {
  isShahedInquirySuccessfulForFinalize,
  isShahedScoringRowFromInquiry,
} from './shahedInquirySuccess.js';
import type { FormScoringSpecExtension } from './types.js';

export const SHAHED_FINALIZE_DOCUMENT_REQUIRED_FA =
  'برای مسیر شاهد، بارگذاری حداقل یک مدرک الزامی است.';

export const SHAHED_FINALIZE_SELF_DECLARATION_REQUIRED_FA =
  'تا زمانی که استعلام شاهد موفق نیست، باید گزینهٔ خوداظهاری/تکمیل مدارک را تایید کنید.';

function readScoringRowsFromFormData(
  formData: Record<string, unknown>,
): Record<string, { quantity?: unknown; source?: unknown }> {
  const block = mergeFormScoringStateBlocks(
    formData[FORM_SCORING_STATE_BLOCK_KEY],
    formData[LEGACY_FORM_SCORING_STATE_BLOCK_KEY],
  );
  const rows = block.rows;
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return {};
  return rows as Record<string, { quantity?: unknown; source?: unknown }>;
}

function rowQuantity(row: { quantity?: unknown } | undefined): number {
  const qRaw = row?.quantity;
  const q = typeof qRaw === 'number' ? qRaw : Number(qRaw);
  return Number.isFinite(q) ? q : 0;
}

function specForFormData(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
): FormScoringSpecExtension {
  const targetGrade = resolveTargetGradeFromPreregFormData(formData);
  const filtered = filterFormScoringSpecForTargetGrade(spec, targetGrade);
  return {
    ...filtered,
    criteria: filtered.criteria.map((c) => alignInquiryTierBasisWithLabel(c)),
  };
}

/** ردیف دستی مثبت — منبع INQUIRY معاف است */
export function hasPositiveManualShahedScoringRow(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
): boolean {
  const specForWizard = specForFormData(spec, formData);
  const rows = readScoringRowsFromFormData(formData);
  return specForWizard.criteria.some((c) => {
    if (!resolveCriterionEntryMode(c).manualEntryAllowed) return false;
    const row = rows[c.id];
    if (rowQuantity(row) <= 0) return false;
    if (isShahedScoringRowFromInquiry(row)) return false;
    return true;
  });
}

/** هم‌تراز validateShahedScoringWizardStep — فقط ردیف‌هایی که واقعاً پیوست می‌خواهند */
export function validateShahedFinalizeAttachmentRules(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
): string | null {
  const specForWizard = specForFormData(spec, formData);
  const rows = readScoringRowsFromFormData(formData);

  for (const c of specForWizard.criteria) {
    const q = rowQuantity(rows[c.id]);
    if (q <= 0) continue;
    if (!criterionRequiresRowAttachment(c, spec.documentPolicy)) continue;
    if (resolvedShahedAttachmentIdsForCriterion(formData, c.id).length < 1) {
      return SHAHED_FINALIZE_DOCUMENT_REQUIRED_FA;
    }
  }
  return null;
}

/**
 * خوداظهاری فقط وقتی استعلام خانوار موفق نیست و حداقل یک ردیف دستی مثبت وجود دارد.
 * ردیف‌های source=INQUIRY معاف‌اند.
 */
export function validateShahedFinalizeSelfDeclarationRules(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
): string | null {
  if (isShahedInquirySuccessfulForFinalize(formData)) return null;
  if (hasPositiveManualShahedScoringRow(spec, formData) && !Boolean(formData.shahedSelfDeclarationConfirmed)) {
    return SHAHED_FINALIZE_SELF_DECLARATION_REQUIRED_FA;
  }
  return null;
}

export function validateShahedFinalizeRulesWithSpec(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
): string | null {
  return (
    validateShahedFinalizeAttachmentRules(spec, formData) ??
    validateShahedFinalizeSelfDeclarationRules(spec, formData)
  );
}
