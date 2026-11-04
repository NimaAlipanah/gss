/**
 * یک ورودیٔ `submitService.query`: نام پارامتر (مسیر یا query در invoke) و مقدار
 * (می‌تواند قالب مثل `{{ fields.fieldId.value }}` باشد).
 */
export type FormSubmitServiceQueryEntry = {
  name: string;
  value: string;
};

/**
 * بلوک `submitService` روی سکشن فرم — ویزارد (قبل از مرحله بعد) یا ثبت نهایی.
 *
 * - یا **`method` + `api`** (مسیر کامل HTTP)
 * - یا **`name` + `controller` + `action`** نسبت به import سرویس محصول
 */
export interface FormSubmitServiceRef {
  /** همان `services[].name` در import سرویس */
  name?: string;
  controller?: string;
  action?: string;
  method?: string;
  api?: string;
  query?: Record<string, string> | FormSubmitServiceQueryEntry[];
  requiredParamKeys?: string[];
}

/** یک یا چند بلوک submitService برای batch invoke. */
export type FormSubmitServiceRefOrMany = FormSubmitServiceRef | FormSubmitServiceRef[];
