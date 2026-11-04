/**
 * مقایسهٔ امتیازهای ارسالی با محاسبهٔ مجدد روی سرور (ضددستکاری).
 * کلیدهای payload (مثلاً shahedActivityScore) را از بیرون می‌گیریم تا پکیج دامنه‌محور نباشد.
 */

import { computeFormScoringTotal } from './computeScores.js';
import type { ScoringCriterionRowState, FormScoringSpecExtension } from './types.js';

export type ScoringScoreValidationIssue = {
  fieldId: string;
  fieldLabel: string;
  message: string;
  rule: string;
};

/** نام فیلدهای ریشه در `formData` / runtimeContext */
export interface FormScoringPayloadKeys {
  /** بلوک state، مثلاً `shahedScoring` */
  scoringBlock: string;
  activityScore: string;
  combinedScore: string;
  quotaType: string;
  documents?: string;
}

const EPS = 0.001;

function parseFormScoringExtension(raw: unknown): FormScoringSpecExtension | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const schemaVersion = Number(o.schemaVersion);
  if (!Number.isFinite(schemaVersion)) return null;
  if (!Array.isArray(o.criteria) || o.criteria.length === 0) return null;
  const capGroups = Array.isArray(o.capGroups) ? o.capGroups : [];
  return {
    schemaVersion,
    criteria: o.criteria as FormScoringSpecExtension['criteria'],
    capGroups: capGroups as FormScoringSpecExtension['capGroups'],
    referenceImages: o.referenceImages as FormScoringSpecExtension['referenceImages'],
    documentPolicy: o.documentPolicy as FormScoringSpecExtension['documentPolicy'],
  };
}

/** فقط ردیف‌های متناظر با criteria؛ مقادیر نامعتبر به ۰ تبدیل می‌شود. */
export function buildRowsForComputation(
  spec: FormScoringSpecExtension,
  formData: Record<string, unknown>,
  scoringBlockKey: string,
): Record<string, ScoringCriterionRowState> {
  const block = formData[scoringBlockKey];
  const rawRows =
    block && typeof block === 'object' && 'rows' in block && (block as { rows?: unknown }).rows
      ? (block as { rows: unknown }).rows
      : {};
  const rowsObj =
    rawRows && typeof rawRows === 'object' && !Array.isArray(rawRows)
      ? (rawRows as Record<string, unknown>)
      : {};

  const out: Record<string, ScoringCriterionRowState> = {};
  for (const c of spec.criteria) {
    const r = rowsObj[c.id];
    let quantity = 0;
    if (r && typeof r === 'object' && r !== null && 'quantity' in r) {
      const q = (r as { quantity?: unknown }).quantity;
      quantity = typeof q === 'number' ? q : Number(q);
      if (!Number.isFinite(quantity) || quantity < 0) quantity = 0;
    }
    const attachmentIds = (() => {
      if (!r || typeof r !== 'object' || r === null) return undefined;
      const a = (r as { attachmentIds?: unknown }).attachmentIds;
      return Array.isArray(a) ? (a as string[]) : undefined;
    })();
    const source = (() => {
      if (!r || typeof r !== 'object' || r === null) return undefined;
      const s = (r as { source?: unknown }).source;
      return s === 'INQUIRY' || s === 'SELF' || s === 'STAFF' ? s : undefined;
    })();
    out[c.id] = { quantity, attachmentIds, source };
  }
  return out;
}

export interface ValidateFormScoringComputedScoresOptions {
  keys: FormScoringPayloadKeys;
  /**
   * @deprecated امتیاز از جدول معیارهاست؛ `score` نوع سهمیه دیگر به جمع اضافه نمی‌شود.
   * پارامتر برای سازگاری فراخوان‌ها نگه داشته شده است.
   */
  quotaOptions: ReadonlyArray<{ id: string; score: number }>;
  /** برچسب برای پیام خطا؛ پیش‌فرض از نام کلید فیلد */
  labels?: Partial<Record<keyof FormScoringPayloadKeys, string>>;
}

/**
 * اگر `criteria` در اسپک خالی نباشد، امتیاز ارسالی باید با `computeFormScoringTotal` یکی باشد.
 * جمع نهایی = فقط امتیاز جدول (ردیف‌های استعلامی خودکار هم داخل همان جدول‌اند).
 */
export function validateFormScoringComputedScores(
  ext: unknown,
  formData: Record<string, unknown>,
  opts: ValidateFormScoringComputedScoresOptions,
): ScoringScoreValidationIssue[] {
  const errors: ScoringScoreValidationIssue[] = [];
  const spec = parseFormScoringExtension(ext);
  if (!spec) return errors;

  const { keys, labels } = opts;
  const rows = buildRowsForComputation(spec, formData, keys.scoringBlock);
  const { total: activityTotal } = computeFormScoringTotal(spec, rows);
  const combinedExpected = Math.round(activityTotal * 1000) / 1000;

  const submittedActivity = formData[keys.activityScore];
  const actLabel = labels?.activityScore ?? keys.activityScore;
  if (submittedActivity === undefined || submittedActivity === null) {
    errors.push({
      fieldId: keys.activityScore,
      fieldLabel: actLabel,
      message: 'امتیاز فعالیت ارسال نشده است',
      rule: 'formScoring.activityScoreRequired',
    });
  } else {
    const s = Number(submittedActivity);
    if (!Number.isFinite(s) || Math.abs(s - activityTotal) > EPS) {
      errors.push({
        fieldId: keys.activityScore,
        fieldLabel: actLabel,
        message: 'امتیاز فعالیت با محاسبهٔ سرور هم‌خوان نیست',
        rule: 'formScoring.activityScoreMismatch',
      });
    }
  }

  const submittedCombined = formData[keys.combinedScore];
  const combLabel = labels?.combinedScore ?? keys.combinedScore;
  if (submittedCombined === undefined || submittedCombined === null) {
    errors.push({
      fieldId: keys.combinedScore,
      fieldLabel: combLabel,
      message: 'امتیاز ترکیبی ارسال نشده است',
      rule: 'formScoring.combinedScoreRequired',
    });
  } else {
    const c = Number(submittedCombined);
    if (!Number.isFinite(c) || Math.abs(c - combinedExpected) > EPS) {
      errors.push({
        fieldId: keys.combinedScore,
        fieldLabel: combLabel,
        message: 'امتیاز ترکیبی با محاسبهٔ سرور هم‌خوان نیست',
        rule: 'formScoring.combinedScoreMismatch',
      });
    }
  }

  return errors;
}

/**
 * هم‌تراز با اعتبارسنجی سرور: امتیاز نهایی فقط از جدول معیارها.
 * `quotaOptions` نادیده گرفته می‌شود (دیگر پایهٔ هاردکد به جمع اضافه نمی‌شود).
 */
export function syncShahedComputedScoreFields(
  formData: Record<string, unknown>,
  spec: FormScoringSpecExtension,
  keys: FormScoringPayloadKeys,
  _quotaOptions: ReadonlyArray<{ id: string; score: number }>,
): Record<string, unknown> {
  const rows = buildRowsForComputation(spec, formData, keys.scoringBlock);
  const { total: activityTotal } = computeFormScoringTotal(spec, rows);
  const activity = Math.round(activityTotal * 1000) / 1000;
  return {
    ...formData,
    [keys.activityScore]: activity,
    [keys.combinedScore]: activity,
    shahedScore: activity,
  };
}
