/**
 * قرارداد داده برای «امتیاز فرم» (سقف خط، سقف گروه، extension در form_specs) — جنرال، بدون نام دامنهٔ خاص.
 */

export type ScoringCriterionInputUnit =
  | 'DISCRETE'
  | 'DAY'
  | 'MONTH'
  | 'HOUR_WEEK'
  | 'GPA_TENTH'
  | 'CUSTOM';

export interface ScoringCriterionDef {
  id: string;
  sectionId: string;
  labelFa: string;
  pointsPerUnit: number;
  maxUnits?: number;
  maxLinePoints?: number;
  inputUnit: ScoringCriterionInputUnit;
  attachmentMaxBytes?: number;
  /** حداکثر تعداد فایل پیوست برای همین معیار (پس از بارگذاری موفق) */
  attachmentMaxFiles?: number;
  /**
   * مانند ویژگی accept در input فایل، جدا با ویرگول؛ مثال: `.pdf,image/jpeg,image/png`
   * اگر نباشد، مصرف‌کنندهٔ UI می‌تواند پیش‌فرض خود را بگذارد.
   */
  attachmentAccept?: string;
  documentRequired?: boolean;
  fillsFromInquiry?: boolean;
  manualEntryAllowed?: boolean;
  inquiryFlagKey?: string;
  inquirySubjectRole?: 'student' | 'father' | 'mother' | 'auto';
  inquiryMatchMode?: 'flag' | 'percentTier' | 'jbzChildPercentTier';
  inquiryTierBasis?:
    | 'janbaazChild'
    | 'janbaazGrandchild'
    | 'azadehGrandchild'
    | 'shahidOrJanbaazGrandchild';
  inquiryPercentMin?: number;
  inquiryPercentMax?: number;
  inquiryLocked?: boolean;
  visibleWhen?: {
    hideWhenGradeIn?: number[];
  };
}

export interface ScoringCapGroupDef {
  id: string;
  criterionIds: readonly string[];
  maxTotal: number;
}

export interface ScoringReferenceImageDef {
  src: string;
  alt?: string;
  captionFa?: string;
}

/** همان بلوک داخل `spec.extensions` — کانونیک: `formScoring`؛ نام قدیمی: `shahedScoring` */
export interface FormScoringSpecExtension {
  schemaVersion: number;
  title?: string;
  description?: string;
  sourceNote?: string;
  documentPolicy?: {
    maxAttachmentBytes?: number;
    requireDocumentWhenQuantityPositive?: boolean;
  };
  criteria: readonly ScoringCriterionDef[];
  capGroups: readonly ScoringCapGroupDef[];
  referenceImages?: readonly ScoringReferenceImageDef[];
  sectionLabels?: Readonly<Record<string, string>>;
}

export interface ScoringCriterionRowState {
  quantity: number;
  linePoints?: number;
  attachmentIds?: string[];
  source?: 'INQUIRY' | 'SELF' | 'STAFF';
}

export interface ScoringFormState {
  specSchemaVersion: number;
  rows: Record<string, ScoringCriterionRowState>;
}
