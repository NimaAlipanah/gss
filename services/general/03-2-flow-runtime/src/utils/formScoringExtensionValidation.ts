import { matchesAttachmentAccept } from '../form-scoring-core/index.js';

/**
 * اعتبارسنجی ساختاری بلوک extensions (مثلاً extensions.shahedScoring) — کلیدهای formData قابل پیکربندی.
 */

export type FormScoringStructureValidationError = {
  fieldId: string;
  fieldLabel: string;
  message: string;
  rule: string;
};

export interface FormScoringDataKeys {
  scoringBlock: string;
  documents?: string;
}

type CriterionMinimal = {
  id: string;
  maxUnits?: number;
  documentRequired?: boolean;
  attachmentMaxBytes?: number;
  attachmentMaxFiles?: number;
  attachmentAccept?: string;
};

type FormScoringExt = {
  schemaVersion: number;
  criteria?: unknown;
  capGroups?: unknown;
  documentPolicy?: {
    requireDocumentWhenQuantityPositive?: boolean;
    maxAttachmentBytes?: number;
  };
};

type RowState = {
  quantity?: unknown;
  attachmentIds?: unknown;
};

function formatMaxBytesForUserMessage(bytes: number): string {
  const kb = bytes / 1024;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    const m = Math.round(mb * 100) / 100;
    return `${m} مگابایت (حدود ${Math.round(kb)} کیلوبایت)`;
  }
  return `${Math.round(kb)} کیلوبایت`;
}

function isFormScoringExt(x: unknown): x is FormScoringExt {
  return typeof x === 'object' && x !== null && 'schemaVersion' in x;
}


/**
 * اگر criteria خالی باشد، اعتبارسنجی عمیق انجام نمی‌شود (فرم فقط نگه‌دارندهٔ UI).
 */
export function validateFormScoringExtensionStructure(
  ext: unknown,
  formData: Record<string, unknown>,
  keys: FormScoringDataKeys,
): FormScoringStructureValidationError[] {
  const errors: FormScoringStructureValidationError[] = [];
  if (!isFormScoringExt(ext)) return errors;

  const criteriaRaw = ext.criteria;
  if (!Array.isArray(criteriaRaw) || criteriaRaw.length === 0) return errors;

  const criteria = criteriaRaw as CriterionMinimal[];
  const requireDocWhenPositive = Boolean(ext.documentPolicy?.requireDocumentWhenQuantityPositive);
  const sb = keys.scoringBlock;

  const block = formData[sb];
  if (!block || typeof block !== 'object') {
    errors.push({
      fieldId: sb,
      fieldLabel: sb,
      message: 'دادهٔ بلوک امتیاز ارسال نشده است',
      rule: 'formScoring.scoringBlockRequired',
    });
    return errors;
  }

  const specVer = Number(ext.schemaVersion);
  const dataVer = Number((block as { specSchemaVersion?: unknown }).specSchemaVersion);
  if (Number.isFinite(specVer) && Number.isFinite(dataVer) && specVer !== dataVer) {
    errors.push({
      fieldId: sb,
      fieldLabel: sb,
      message: `نسخهٔ اسپک با فرم هم‌خوان نیست (${dataVer} ≠ ${specVer})`,
      rule: 'formScoring.schemaVersionMismatch',
    });
  }

  const rowsRaw = (block as { rows?: unknown }).rows;
  const rows =
    rowsRaw && typeof rowsRaw === 'object' && !Array.isArray(rowsRaw)
      ? (rowsRaw as Record<string, RowState>)
      : {};

  for (const c of criteria) {
    const row = rows[c.id];
    const q = row?.quantity;
    const quantity = typeof q === 'number' ? q : Number(q);
    if (!Number.isFinite(quantity) || quantity < 0) {
      errors.push({
        fieldId: `${sb}.rows.${c.id}`,
        fieldLabel: c.id,
        message: 'مقدار نامعتبر است',
        rule: 'formScoring.quantityInvalid',
      });
      continue;
    }
    if (c.maxUnits != null && quantity > c.maxUnits) {
      errors.push({
        fieldId: `${sb}.rows.${c.id}`,
        fieldLabel: c.id,
        message: `حداکثر مجاز ${c.maxUnits} است`,
        rule: 'formScoring.maxUnitsExceeded',
      });
    }
    const docIds = row?.attachmentIds;
    const nDocs = Array.isArray(docIds) ? docIds.length : 0;
    const needDoc =
      quantity > 0 && (requireDocWhenPositive || Boolean(c.documentRequired));
    if (needDoc && nDocs < 1) {
      errors.push({
        fieldId: `${sb}.rows.${c.id}`,
        fieldLabel: c.id,
        message: 'بارگذاری مدرک برای این ردیف الزامی است',
        rule: 'formScoring.documentRequired',
      });
    }
    const maxF = c.attachmentMaxFiles;
    if (maxF != null && Number.isFinite(maxF) && maxF >= 0 && nDocs > maxF) {
      errors.push({
        fieldId: `${sb}.rows.${c.id}`,
        fieldLabel: c.id,
        message: `حداکثر ${maxF} فایل برای این ردیف مجاز است`,
        rule: 'formScoring.attachmentMaxFilesExceeded',
      });
    }
  }

  const docsKey = keys.documents;
  if (docsKey) {
    const policyMaxB = ext.documentPolicy?.maxAttachmentBytes;
    for (const c of criteria) {
      const maxB =
        c.attachmentMaxBytes != null && Number.isFinite(Number(c.attachmentMaxBytes))
          ? Number(c.attachmentMaxBytes)
          : policyMaxB != null && Number.isFinite(Number(policyMaxB))
            ? Number(policyMaxB)
            : null;
      if (maxB == null) continue;
      const row = rows[c.id];
      const docIds = row?.attachmentIds;
      if (!Array.isArray(docIds) || docIds.length === 0) continue;
      const q = row?.quantity;
      const quantity = typeof q === 'number' ? q : Number(q);
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      const docs = (formData[docsKey] as unknown[]) || [];
      for (const id of docIds) {
        const doc = docs.find(
          (d) => typeof d === 'object' && d !== null && String((d as { id?: unknown }).id) === String(id),
        ) as { size?: unknown; mimeType?: unknown; originalName?: unknown } | undefined;
        const sz = doc?.size != null ? Number(doc.size) : undefined;
        if (sz != null && Number.isFinite(sz) && sz > maxB) {
          errors.push({
            fieldId: `${sb}.rows.${c.id}`,
            fieldLabel: c.id,
            message: `حجم مدرک از حد مجاز (${formatMaxBytesForUserMessage(maxB)}) بیشتر است`,
            rule: 'formScoring.attachmentMaxBytes',
          });
          break;
        }
        const accept = typeof c.attachmentAccept === 'string' ? c.attachmentAccept.trim() : '';
        if (accept.length > 0 && doc) {
          const mime = String(doc.mimeType ?? '').trim();
          const name = String(doc.originalName ?? '').trim();
          if (!matchesAttachmentAccept(mime, name, accept)) {
            errors.push({
              fieldId: `${sb}.rows.${c.id}`,
              fieldLabel: c.id,
              message: 'نوع یا پسوند مدرک با فرمت‌های مجاز این ردیف هم‌خوان نیست',
              rule: 'formScoring.attachmentAcceptMismatch',
            });
            break;
          }
        }
      }
    }
  }

  return errors;
}
