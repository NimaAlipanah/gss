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
/** یک یا چند بلوک submitService برای batch invoke. */
// export type FormSubmitServiceRefOrMany = FormSubmitServiceRef | FormSubmitServiceRef[];

/** @deprecated از `FormSubmitServiceRef` استفاده کنید. */
export type FormSectionSubmitServiceRef = FormSubmitServiceRef;


/**
 * یک ورودیٔ `submitService.query`: نام پارامتر (مسیر یا query در invoke) و مقدار
 * (می‌تواند قالب مثل `{{ fields.fieldId.value }}` باشد).
 */
// export type FormSubmitServiceQueryEntry = {
//     name: string;
//     value: string;
// };

/**
 * بلوک `submitService` روی سکشن فرم — ویزارد (قبل از مرحله بعد) یا ثبت نهایی.
 *
 * - یا **`method` + `api`** (مسیر کامل HTTP)
 * - یا **`name` + `controller` + `action`** نسبت به import سرویس محصول
 */
// export interface FormSubmitServiceRef {
//     /** همان `services[].name` در import سرویس */
//     name?: string;
//     controller?: string;
//     action?: string;
//     method?: string;
//     api?: string;
//     query?: Record<string, string> | FormSubmitServiceQueryEntry[];
//     requiredParamKeys?: string[];
// }




export type DataSourceMethod = 'GET' | 'POST';

/** Params sent to the endpoint. Can be static or a function of form values. */
export type DataSourceParams =
  | Record<string, unknown>
  | ((formValues: Record<string, unknown>) => Record<string, unknown>);


export interface DataSourceConfig {
  /** نام سرویس در import (canonical؛ alias قدیمی `serviceName` در دادهٔ قدیمی ممکن است). */
  name: string;
  controller: string;
  action: string;
  query?: Record<string, string> | Array<{ name: string; value: string }>;
  requiredParamKeys?: string[];
}


// export type DataSourceMethod = 'GET' | 'POST';

// /** Params sent to the endpoint. Can be static or a function of form values. */
// export type DataSourceParams =
//   | Record<string, unknown>
//   | ((formValues: Record<string, unknown>) => Record<string, unknown>);

/**
 * Configuration for fetching field options from an API.
 * Used when field.options is not provided or as override.
 *
 * @example Static params
 * { endpoint: 'exam/dictionary/implements-groups-courses', params: { type: 'report_type' } }
 *
 * @example Params from form values (dependent dropdown)
 * { endpoint: 'exam/centers', params: (formValues) => ({ regionId: formValues.regionId }) }
 *
 * @example Custom response mapping
 * { endpoint: '...', responsePath: 'Result.data', transform: (raw) => (raw as any)?.options ?? [] }
 */
export interface FieldDataSourceConfig {
  /** Gateway-relative path, e.g. "exam/dictionary/implements-groups-courses" or full path if baseUrl set */
  endpoint: string;
  /** Legacy alias for endpoint in some old specs. */
  url?: string;
  /** HTTP method. Default GET. Use POST when params are large or sensitive. */
  method?: DataSourceMethod;
  /**
   * Query/body params. If function, called with current form values so params can
   * depend on other fields (e.g. { type: 'report_type', categoryId: formValues.category }).
   */
  params?: DataSourceParams;
  /**
   * Key in each response item for option value. Default 'value' or 'id'.
   */
  valueKey?: string;
  /**
   * Key in each response item for option label. Default 'label' or 'title'.
   */
  labelKey?: string;
  /**
   * Optional: path in JSON response to the array (e.g. "data.options" or "Result.data").
   * If not set, response is treated as array or { data: array }.
   */
  responsePath?: string;
  /**
   * Optional transform of the raw response array before mapping to options.
   * Use to normalize API shape or filter (e.g. (arr) => arr?.options ?? []).
   */
  transform?: (raw: unknown) => Array<{ value?: string; label?: string; key?: string; title?: string; disabled?: boolean; group?: string }>;
  /**
   * Keys in the resolved query/body params that must be non-empty before fetching
   * (dependent selects). Passed through to the data-source hook.
   */
  requiredParamKeys?: string[];
}

