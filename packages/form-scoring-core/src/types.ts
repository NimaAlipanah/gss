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
  /** شناسهٔ ردیف در سامانهٔ قبلی (پس از import) */
  legacySourceId?: number;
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
  /** مقدار از استعلام بنیاد (وضعیت ایثارگری / سهمیه) */
  fillsFromInquiry?: boolean;
  /** والد می‌تواند در ویزارد مقدار را وارد کند (پیش‌فرض: true) */
  manualEntryAllowed?: boolean;
  /** کلید فیلد پاسخ استعلام (مثلاً isShdChild) — برای پر کردن خودکار quantity */
  inquiryFlagKey?: string;
  /** موضوع استعلام پیش‌فرض؛ auto = اولین نقش دارای مقدار در پاسخ استعلام */
  inquirySubjectRole?: 'student' | 'father' | 'mother' | 'auto';
  /**
   * flag = فیلد بولی/عددی در پاسخ استعلام بنیاد؛
   * percentTier = بازهٔ درصد از استعلام بنیاد؛
   * formDataField = مقدار از فیلدهای form_data (سیدا/هدایت پایه دهم)
   * @deprecated jbzChildPercentTier — از percentTier + inquiryTierBasis استفاده کنید
   */
  inquiryMatchMode?: 'flag' | 'percentTier' | 'jbzChildPercentTier' | 'formDataField';
  /**
   * منبع form_data برای inquiryMatchMode=formDataField (سیدا / هدایت تحصیلی).
   * در UI ستاد به‌صورت داینامیک مثل فیلدهای بنیاد قابل انتخاب است.
   */
  inquirySource?:
    | 'sidaGpa'
    | 'sidaGuidanceScore'
    | 'sidaGuidancePriorityA'
    | 'sidaGuidancePriorityB';
  /** مبنای درصد برای percentTier (پیش‌فرض: فرزند جانباز) */
  inquiryTierBasis?:
    | 'janbaazChild'
    | 'janbaazGrandchild'
    | 'azadehGrandchild'
    | 'shahidOrJanbaazGrandchild';
  /** حد پایین درصد (شامل) */
  inquiryPercentMin?: number;
  /** حد بالای درصد (غیرشامل؛ خالی = بدون سقف) */
  inquiryPercentMax?: number;
  /**
   * @deprecated معادل fillsFromInquiry=true و manualEntryAllowed=false
   * فقط برای اسپک‌های قدیمی نگه داشته شده.
   */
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
    /** پیش‌فرض تعداد فایل برای ردیف‌های دارای پیوست */
    defaultAttachmentMaxFiles?: number;
    /** پیش‌فرض accept (مثل input[type=file]) */
    defaultAttachmentAccept?: string;
  };
  criteria: readonly ScoringCriterionDef[];
  capGroups: readonly ScoringCapGroupDef[];
  referenceImages?: readonly ScoringReferenceImageDef[];
  /** برچسب نمایشی بخش‌ها (کلید = sectionId) — مثلاً از import JSON قدیمی */
  sectionLabels?: Readonly<Record<string, string>>;
  /** متن‌های چاپ/PDF فرم کاغذی رسمی (رصد، کارتابل) */
  paperForm?: ShahedPaperFormPrintConfig;
}

/** پیکربندی چاپ فرم کاغذی امتیاز شاهد — همهٔ برچسب‌ها از JSON اسپک */
export interface ShahedPaperFormPrintConfig {
  formTitle?: string;
  officeLine1?: string;
  officeLine2?: string;
  /**
   * خط سازمان ثابت — فقط وقتی نام استان پرونده در دسترس نباشد.
   * برای چاپ چنداستانی از استان پرونده استفاده شود؛ تهران را به‌صورت سراسری hardcode نکنید.
   */
  organizationLine?: string;
  /** الگوی ساخت خط سازمان از `{provinceName}` وقتی استان پرونده مشخص است */
  provinceTemplate?: string;
  /** متغیر {academicYear} */
  tableBannerTemplate?: string;
  fieldLabels?: {
    studentName?: string;
    nationalId?: string;
    fatherName?: string;
    grade?: string;
    gender?: string;
    /** برچسب «نوع سهمیه استعلامی» در بلوک مشخصات فردی چاپ */
    inquiryQuotaType?: string;
    district?: string;
    school?: string;
  };
  finalScoreLabel?: string;
  approvalText?: string;
  columns?: {
    row?: string;
    criterion?: string;
    score?: string;
    sideNote?: string;
  };
  row01?: {
    criterion?: string;
    dynamicNote?: string;
    maxScore?: number;
  };
  /** یادداشت حاشیهٔ چاپ — کلید = capGroup.id */
  capGroupSideNotes?: Readonly<Record<string, string>>;
  totalRowLabel?: string;
  footerNote?: string;
  /** ردیف آخر صفحهٔ اول (شمارهٔ ردیف spec، مثلاً row_24) */
  page1LastRowId?: string;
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
