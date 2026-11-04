/**
 * پر کردن ردیف‌های امتیاز شاهد از فیلدهای form_data (سیدا معدل؛ پایه دهم: +هدایت).
 * جدا از استعلام بنیاد — inquiryMatchMode = formDataField.
 */
import { resolveCriterionEntryMode } from './criterionEntryMode.js';
import type {
  FormScoringSpecExtension,
  ScoringCriterionDef,
  ScoringCriterionRowState,
} from './types.js';

export type ScoringInquiryFormDataSource =
  | 'sidaGpa'
  | 'sidaGuidanceScore'
  | 'sidaGuidancePriorityA'
  | 'sidaGuidancePriorityB';

export const SCORING_INQUIRY_FORM_DATA_SOURCE_CATALOG: ReadonlyArray<{
  value: ScoringInquiryFormDataSource;
  labelFa: string;
  helperFa: string;
  /** گروه UI ستاد: معدل سیدا یا هدایت تحصیلی */
  family: 'sidaGpa' | 'sidaGuidance';
}> = [
  {
    value: 'sidaGpa',
    labelFa: 'معدل سالانه / قبولی (سیدا)',
    helperFa: 'از معدل سالانه سیدا (sidaEducationAverage) — پایه دهم و میان‌پایه',
    family: 'sidaGpa',
  },
  {
    value: 'sidaGuidanceScore',
    labelFa: 'امتیاز عملکرد تحصیلی (نمون‌برگ هدایت)',
    helperFa: 'Score نمون‌برگ هدایت برای رشته انتخابی دانش‌آموز',
    family: 'sidaGuidance',
  },
  {
    value: 'sidaGuidancePriorityA',
    labelFa: 'اولویت الف هدایت (رشته انتخابی)',
    helperFa: 'اگر اولویت رشته انتخابی در هدایت «الف» باشد مقدار ۱',
    family: 'sidaGuidance',
  },
  {
    value: 'sidaGuidancePriorityB',
    labelFa: 'اولویت ب هدایت (رشته انتخابی)',
    helperFa: 'اگر اولویت رشته انتخابی در هدایت «ب» باشد مقدار ۱',
    family: 'sidaGuidance',
  },
];

export type SidaAcademicFillSnapshot = {
  /** معدل نهم؛ null = موجود نیست */
  gpa: number | null;
  /** نمره تراز نمون‌برگ؛ null = موجود نیست */
  tarazScore: number | null;
  /**
   * اولویت رشته انتخابی: 1=الف، 2=ب، 0=نامشخص/بدون اولویت.
   * null = هدایت یا رشته انتخابی هنوز resolve نشده (اتومات اعمال نشود).
   */
  majorPriorityCode: 0 | 1 | 2 | null;
};

export function criterionUsesFormDataField(c: ScoringCriterionDef): boolean {
  return String(c.inquiryMatchMode ?? '').trim() === 'formDataField';
}

export function parseScoringInquiryFormDataSource(
  raw: unknown,
): ScoringInquiryFormDataSource | null {
  const s = String(raw ?? '').trim();
  if (
    s === 'sidaGpa' ||
    s === 'sidaGuidanceScore' ||
    s === 'sidaGuidancePriorityA' ||
    s === 'sidaGuidancePriorityB'
  ) {
    return s;
  }
  return null;
}

export function quantityFromSidaAcademicSnapshot(
  source: ScoringInquiryFormDataSource,
  snap: SidaAcademicFillSnapshot,
): number | null {
  switch (source) {
    case 'sidaGpa':
      return snap.gpa != null && Number.isFinite(snap.gpa) ? snap.gpa : null;
    case 'sidaGuidanceScore':
      return snap.tarazScore != null && Number.isFinite(snap.tarazScore) ? snap.tarazScore : null;
    case 'sidaGuidancePriorityA':
      if (snap.majorPriorityCode == null) return null;
      return snap.majorPriorityCode === 1 ? 1 : 0;
    case 'sidaGuidancePriorityB':
      if (snap.majorPriorityCode == null) return null;
      return snap.majorPriorityCode === 2 ? 1 : 0;
    default:
      return null;
  }
}

export type ApplyFormDataFieldInquiryResult = {
  rows: Record<string, ScoringCriterionRowState>;
  /** معیارهایی که از snapshot مقدار گرفتند (حتی ۰ برای اولویت) */
  filledCriterionIds: string[];
  /** معیارهایی که mapping دارند ولی snapshot مقدار نداشت */
  missingCriterionIds: string[];
};

/**
 * ردیف‌های fillsFromInquiry + formDataField را از snapshot سیدا/هدایت پر می‌کند.
 * اگر مقدار null باشد ردیف را دست نمی‌زند (برای fallback دستی).
 */
export function applyFormDataFieldInquiryToScoringRows(
  spec: FormScoringSpecExtension,
  snap: SidaAcademicFillSnapshot,
  opts?: {
    existingRows?: Record<string, ScoringCriterionRowState>;
  },
): ApplyFormDataFieldInquiryResult {
  const outRows: Record<string, ScoringCriterionRowState> = {};
  const filledCriterionIds: string[] = [];
  const missingCriterionIds: string[] = [];

  for (const c of spec.criteria) {
    const mode = resolveCriterionEntryMode(c);
    if (!mode.fillsFromInquiry || !criterionUsesFormDataField(c)) continue;
    const source = parseScoringInquiryFormDataSource(c.inquirySource);
    if (!source) {
      missingCriterionIds.push(c.id);
      continue;
    }
    const quantity = quantityFromSidaAcademicSnapshot(source, snap);
    if (quantity == null) {
      missingCriterionIds.push(c.id);
      continue;
    }
    const prev = opts?.existingRows?.[c.id];
    outRows[c.id] = {
      ...(prev ?? {}),
      quantity,
      source: 'INQUIRY',
    };
    filledCriterionIds.push(c.id);
  }

  return { rows: outRows, filledCriterionIds, missingCriterionIds };
}

export function scoringSpecHasFormDataFieldCriteria(spec: FormScoringSpecExtension): boolean {
  return spec.criteria.some(
    (c) => resolveCriterionEntryMode(c).fillsFromInquiry && criterionUsesFormDataField(c),
  );
}
