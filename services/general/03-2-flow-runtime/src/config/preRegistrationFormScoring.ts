import type { FormScoringPayloadKeys } from '../form-scoring-core/index.js';

/**
 * دامنهٔ پیش‌ثبت‌نام — برچسب نوع سهمیه شاهد.
 * امتیاز از جدول معیارهاست؛ `score` عمداً ۰ است (دیگر به جمع اضافه نمی‌شود).
 */

export const PRE_REGISTRATION_QUOTA_OPTIONS = [
  { id: 'SHAHID_CHILD', name: 'فرزند شهید', score: 0 },
  { id: 'AZADEH_CHILD', name: 'فرزند آزاده', score: 0 },
  { id: 'JANBAAZ_70_PLUS', name: 'فرزند جانباز ۷۰٪ و بالاتر', score: 0 },
  { id: 'JANBAAZ_50_69', name: 'فرزند جانباز ۵۰-۶۹٪', score: 0 },
  { id: 'JANBAAZ_25_49', name: 'فرزند جانباز ۲۵-۴۹٪', score: 0 },
  { id: 'JANBAAZ_UNDER_25', name: 'فرزند جانباز زیر ۲۵٪', score: 0 },
  { id: 'SHAHID_SIBLING', name: 'خواهر/برادر شهید', score: 0 },
  { id: 'SHAHID_GRANDCHILD', name: 'نوه شهید', score: 0 },
  { id: 'JANBAAZ_GRANDCHILD', name: 'نوه جانباز', score: 0 },
  { id: 'RAZMANDEH_CHILD', name: 'فرزند رزمنده', score: 0 },
  { id: 'NON_SHAHED', name: 'غیر شاهد', score: 0 },
] as const;

export type PreRegistrationQuotaOptionId = (typeof PRE_REGISTRATION_QUOTA_OPTIONS)[number]['id'];

/** کلیدهای JSON در formData برای مسیر شاهد پیش‌ثبت‌نام (هم‌خوان با seed و UI) */
export const PRE_REGISTRATION_FORM_SCORING_KEYS: FormScoringPayloadKeys = {
  /** بلوک state ردیف‌های امتیاز — کانونیک؛ UI قدیمی ممکن است هنوز `shahedScoring` بخواند */
  scoringBlock: 'formScoring',
  activityScore: 'shahedActivityScore',
  combinedScore: 'shahedCombinedScore',
  quotaType: 'shahedQuotaType',
  documents: 'shahedDocuments',
};
