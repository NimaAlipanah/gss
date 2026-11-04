import type { ReactNode } from "react";
import type { FieldDataSourceConfig, FormSubmitServiceRef, FormSubmitServiceRefOrMany } from './dataServiceCallTypes';
import type { ConditionObject, ConditionGroup } from './conditionTypes'


// Enhanced validation configuration
export interface FormFieldValidation {
    rules?: ValidationRule[];
    /** تک‌قانون از spec (مثل type: 'phone' یا type: 'postalCode') */
    type?: ValidationType;
    message?: string;
    // Legacy support
    min?: number;
    max?: number;
    pattern?: string;
}

// Enhanced field definition
export interface FormField {
    id: string;
    type: string;
    label: string;
    description?: string;
    placeholder?: string;

    // Basic state
    required?: boolean;
    readonly?: boolean;
    disabled?: boolean;
    hidden?: boolean;

    // Default value (static). Ignored when defaultValueSource is set.
    defaultValue?: unknown;

    /**
     * Where the initial value comes from: context (key path from host) or api (one-time fetch).
     * When set, the field is typically readonly and filled from that source.
     */
    defaultValueSource?: DefaultValueSourceConfig;

    // Options for select/radio/checkbox-group (static). Ignored when dataSource is set.
    options?: Array<string | { value: string; label: string; disabled?: boolean; group?: string }>;

    /**
     * API-driven options: fetch from gateway endpoint. When set, options (if any) are used only as fallback until load.
     * Params can depend on form values for dependent dropdowns.
     */
    dataSource?: FieldDataSourceConfig;

    // Validation
    validation?: FormFieldValidation;

    // Input configuration
    /** نوع native روی `<input>` وقتی نوع فیلد منطقی `text` است (مثلاً `color` از `x-ui.inputType` در اسکیما). */
    inputType?: string;
    inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'url' | 'decimal' | 'search' | 'none';
    maxLength?: number;
    minLength?: number;
    dir?: 'ltr' | 'rtl' | 'auto';
    autoComplete?: string;
    autoFocus?: boolean;

    // Layout
    layout?: 'horizontal' | 'vertical';
    width?: 'full' | 'half' | 'third' | 'quarter' | 'auto';

    // Number specific
    min?: number | string;
    max?: number | string;
    step?: number;

    // Textarea specific
    rows?: number;
    maxRows?: number;

    // Date specific (type: 'date')
    calendar?: 'shamsi' | 'miladi';
    shamsiYearMin?: number;
    shamsiYearMax?: number;

    // Select specific
    multiple?: boolean;
    searchable?: boolean;
    clearable?: boolean;
    groupBy?: string;

    // File specific
    accept?: string;
    maxSize?: number;
    maxFiles?: number;
    fileConstraints?: {
        maxBytes?: number;
        maxFiles?: number;
        accept?: string[];
    };

    // Slider/Rating specific
    marks?: boolean | Array<{ value: number; label: string }>;
    track?: 'normal' | 'inverted' | false;
    precision?: number;

    // Advanced dependencies
    dependencies?: FieldDependency[];

    // Computed field (value calculated from other fields)
    computed?: {
        formula: string;
        dependencies: string[];
    };

    // Conditional validation
    validateWhen?: ConditionObject | ConditionGroup;

    // Custom render hint
    variant?: 'standard' | 'outlined' | 'filled';
    size?: 'small' | 'medium';
    color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';

    // Equipment row specific
    meta?: Record<string, unknown>;

    // Help text shown below the field
    helperText?: string;

    // Prefix/Suffix
    prefix?: string;
    suffix?: string;

    // Format display (for readonly)
    format?: 'number' | 'currency' | 'percent' | 'date' | 'datetime' | 'phone';
}

// Table column config (space_table)
export interface TableColumnConfig {
    id: string;
    label: string;
    type?: 'label' | 'number' | 'select' | 'text';
    align?: string;
    width?: string;
    min?: number;
    max?: number;
    step?: number;
    editable?: boolean;
    showButtons?: boolean;
    dependsOn?: string;
    options?: Array<{ label: string; value: string | number | boolean }>;
}

// Aggregation config (space_table footer row)
export interface TableAggregationConfig {
    id: string;
    title: string;
    op: 'sum';
    column: string;
}

// Section definition
export interface FormSection {
    id: string;
    title: string;
    subtitle?: string;
    description?: string;
    type?: string;
    fields: FormField[];
    // Section-level visibility
    showWhen?: ConditionObject | ConditionGroup;
    // Collapsible section
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    // Section layout
    columns?: 1 | 2 | 3 | 4;
    // space_table: row definitions with label and defaults
    tableColumns?: TableColumnConfig[];
    rows?: Array<{ id: string; label?: string; defaults?: Record<string, unknown> }>;
    aggregations?: TableAggregationConfig[];
    // grouped_asset_tables: array of group configs
    groups?: Array<{ id: string; title?: string; tableColumns?: unknown[]; rows?: unknown[] }>;
    // equipment_table: validate that existing + supply_loan + supply_purchase === needed per row
    rowSumValidation?: { message?: string };
    submitService?: FormSubmitServiceRefOrMany;
}

// Form specification
export interface FormSpec {
    key: string;
    name: string;
    description?: string;
    sections: FormSection[];
    decisions?: string[];
    // Form-level settings
    settings?: {
        validateOnChange?: boolean;
        validateOnBlur?: boolean;
        showRequiredIndicator?: boolean;
        requiredIndicator?: string;
        dir?: 'ltr' | 'rtl';
        size?: 'small' | 'medium';
        formMode?: 'single' | 'wizard';
        wizardNextLabel?: string;
        wizardSubmitLabel?: string;
        /** نمایش هدر Paper (عنوان h5) — برای فرم inline در صفحه spec معمولاً false */
        showHeader?: boolean;
        /** Paper بدون سایه/پس‌زمینه */
        flatPaper?: boolean;
        reviewActionsLayout?: 'default' | 'footer-bar';
    };
    /** پیکربندی kindهای تخصصی فرم (مثلاً `rowRepeater` برای `row-repeater`) */
    extensions?: Record<string, unknown>;
}

/** میزبان ادیتور نوتیشن نقش را رندر می‌کند (مثلاً در ادیتور اسپک رانتایم). */
export type RoleNotationRendererProps = {
    value: string;
    onChange: (notation: string) => void;
    disabled: boolean;
    skipOrganPath: boolean;
};

// Component props
export interface DynamicFormRendererProps {
    spec: FormSpec;
    values?: Record<string, unknown>;
    onChange?: (fieldId: string, value: unknown) => void;
    onBatchChange?: (changes: Record<string, unknown>) => void;
    onValidate?: (errors: Record<string, string>) => void;
    onFieldBlur?: (fieldId: string, value: unknown) => void;
    onFieldFocus?: (fieldId: string) => void;
    readonly?: boolean;
    errors?: Record<string, string>;
    showDescriptions?: boolean;
    validateOnChange?: boolean;
    validateOnBlur?: boolean;
    showValidationStatus?: boolean;
    disabled?: boolean;
    loading?: boolean;
    /** Base URL for dataSource requests (e.g. gateway). Omit for same-origin. */
    dataSourceBaseUrl?: string;
    /** Optional auth headers for dataSource fetch. */
    dataSourceGetAuthHeaders?: () => Record<string, string>;
    /**
     * Context object for fields with defaultValueSource.type === 'context'.
     * Host provides e.g. { currentSchool: { localId: 'x', name: 'y' }, user: {...} } so
     * a field with defaultValueSource: { type: 'context', key: 'currentSchool.localId' } gets that value.
     */
    defaultValueContext?: Record<string, unknown>;
    /**
     * Extra values merged into dependency / condition evaluation (before `values`).
     * Use for nested forms whose fields' `dependencies` reference sibling keys on a parent object
     * (e.g. `kind`) that are not part of this renderer's `values`.
     */
    valueEvaluationContext?: Record<string, unknown>;
    /**
     * رندر فیلدهای `type: 'roleNotation'`. در صورت نبود، پیام راهنما نشان داده می‌شود.
     */
    renderRoleNotation?: (props: RoleNotationRendererProps) => ReactNode;
    fileUploadBaseUrl?: string;
    fileUploadPersonRandId?: string;
    fileUploadBucket?: string;
    fileUploadGetHeaders?: () => Record<string, string>;
}

// Number input component with stepper and editable text field
export interface NumberInputProps {
    value: number | string;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    disabled?: boolean;
    error?: boolean;
    size?: 'small' | 'medium';
}

/** دکمه‌های تصمیم برای نودهای بررسی (مثلاً تأیید سنجش / رد / برگشت) */
export interface ReviewAction {
    decision: string;
    label: string;
    color?: 'primary' | 'success' | 'error' | 'warning' | 'inherit';
    variant?: 'contained' | 'outlined' | 'text';
    size?: 'small' | 'medium' | 'large';
    disabled?: boolean;
}

export interface SubmitContext {
    decision?: string;
    /** سکشن فعال هنگام ثبت؛ `submitService` برای invoke نهایی از اسپک همان سکشن خوانده می‌شود. */
    section?: FormSection;
}

export interface DynamicFormWithSubmitProps {
    formSpec: FormSpec;
    initialValues?: Record<string, unknown>;
    /** در صورت استفاده از reviewActions، context.decision مقدار دکمهٔ انتخاب‌شده را دارد */
    onSubmit: (values: Record<string, unknown>, context?: SubmitContext) => Promise<{ ok: boolean; message?: string; errors?: Record<string, string> }>;
    onCancel?: () => void;
    onSaveDraft?: (values: Record<string, unknown>) => Promise<void>;
    onChange?: (values: Record<string, unknown>, isValid: boolean) => void;
    submitLabel?: string;
    cancelLabel?: string;
    saveDraftLabel?: string;
    nextLabel?: string;
    prevLabel?: string;
    readonly?: boolean;
    disabled?: boolean;
    loading?: boolean;
    showHeader?: boolean;
    showProgress?: boolean;
    validateOnChange?: boolean;
    validateOnBlur?: boolean;
    validateOnSubmit?: boolean;
    mode?: 'single' | 'wizard';
    autoSaveDraft?: boolean;
    autoSaveInterval?: number;
    showValidationSummary?: boolean;
    scrollToErrorOnSubmit?: boolean;
    confirmBeforeLeave?: boolean;
    /** دکمه‌های تصمیم برای نود بررسی (تأیید / رد / برگشت)؛ در صورت تنظیم، به‌جای یک دکمهٔ «ثبت» این دکمه‌ها نمایش داده می‌شوند */
    reviewActions?: ReviewAction[];
    /** Context for fields with defaultValueSource.type === 'context' (e.g. { currentSchool: { localId, name } }). */
    defaultValueContext?: Record<string, unknown>;
    /** Base URL for dataSource / defaultValueSource API requests. */
    dataSourceBaseUrl?: string;
    /** Auth headers for dataSource / defaultValueSource API. */
    dataSourceGetAuthHeaders?: () => Record<string, string>;
    /** بدون سایه و پس‌زمینه شفاف (مثلاً داخل Dialog) */
    flatPaper?: boolean;
    /**
     * در حالت wizard: قبل از رفتن به مرحلهٔ بعد (روی «مرحله بعد»).
     * `context.section` همان سکشن فعلی است؛ سرویس از `section.submitService` در اسپک تعیین می‌شود.
     */
    onWizardBeforeNext?: (
        fromStepIndex: number,
        values: Record<string, unknown>,
        context: { section: FormSection },
    ) => Promise<{ ok: boolean; message?: string; patchValues?: Record<string, unknown> }>;
}



export type ValidationType =
    | 'required'
    | 'minLength'
    | 'maxLength'
    | 'min'
    | 'max'
    | 'pattern'
    | 'email'
    | 'phone'
    | 'mobile'
    | 'nationalCode'
    | 'postalCode'
    | 'url'
    | 'numeric'
    | 'integer'
    | 'decimal'
    | 'positive'
    | 'negative'
    | 'nonNegative'
    | 'alpha'
    | 'alphaNumeric'
    | 'persianOnly'
    | 'englishOnly'
    | 'persianAlphaNumeric'
    | 'noWhitespace'
    | 'trimmed'
    | 'creditCard'
    | 'iban'
    | 'shebaNumber'
    | 'bankCard'
    | 'date'
    | 'dateAfter'
    | 'dateBefore'
    | 'dateRange'
    | 'time'
    | 'datetime'
    | 'ip'
    | 'ipv4'
    | 'ipv6'
    | 'mac'
    | 'uuid'
    | 'json'
    | 'hexColor'
    | 'slug'
    | 'username'
    | 'password'
    | 'strongPassword'
    | 'match'
    | 'notMatch'
    | 'equalTo'
    | 'notEqualTo'
    | 'oneOf'
    | 'noneOf'
    | 'unique'
    | 'arrayMinLength'
    | 'arrayMaxLength'
    /** هر آیتم آرایه (رشته از chipList) باید عدد معتبر باشد؛ rule.value: `'integer'` | `'number'` */
    | 'arrayItemsNumber'
    | 'fileSize'
    | 'fileType'
    | 'imageMaxDimensions'
    | 'custom';

// Validation rule definition
export interface ValidationRule {
    type: ValidationType;
    value?: unknown;
    message?: string;
    // For custom validation
    validator?: (value: unknown, allValues: Record<string, unknown>) => boolean | string;
    // Conditional validation - only apply when condition is true
    applyWhen?: ConditionGroup | ConditionObject;
}






export type OptionItem = string | { value: string; label: string; disabled?: boolean; group?: string };

export interface FetchDataSourceOptions {
    baseUrl?: string;
    getAuthHeaders?: () => Record<string, string>;
}


// --- React hook (optional: only used when DynamicFormRenderer runs in React) ---
// Kept in same file so types stay in one place. Hook implementation in component or separate file if tree-shaking needed.

export interface UseDataSourceOptions extends FetchDataSourceOptions {
    /** When true, do not fetch until this becomes false (e.g. wait for dependent field). */
    enabled?: boolean;
    /** Return empty options when any of these param keys are missing/empty. */
    requiredParamKeys?: string[];
}

export type UseDataSourceResult = {
    options: OptionItem[];
    loading: boolean;
    error: Error | null;
    reload: () => void;
};



// Dependency effect configuration
export interface DependencyEffect {
    // Visibility
    visible?: boolean;

    // Enable/Disable
    enabled?: boolean;

    // Value manipulation
    setValue?: unknown;
    clearValue?: boolean;
    copyValueFrom?: string;

    // Make field required
    required?: boolean;

    // Dynamic min/max (can reference other fields with $fieldId)
    min?: number | string;
    max?: number | string;
    step?: number | string;

    // Dynamic options for select/radio
    options?: string[] | { value: string; label: string; disabled?: boolean }[];

    // Filter options based on condition
    filterOptions?: {
        sourceField: string;
        mapping?: Record<string, string[]>;
        includeValues?: unknown[];
        excludeValues?: unknown[];
        sortBy?: 'asc' | 'desc';
    };

    // Override validation rules
    validation?: ValidationRule[];
    addValidation?: ValidationRule[];
    removeValidation?: string[];

    // Custom CSS class
    className?: string;
    style?: Record<string, string | number>;

    // Custom error message
    errorMessage?: string;
    helperText?: string;

    // Label modification
    label?: string;
    labelSuffix?: string;

    // Placeholder
    placeholder?: string;

    // Reset to default
    resetToDefault?: boolean;

    // Compute value from formula
    computeValue?: {
        formula: 'sum' | 'average' | 'min' | 'max' | 'count' | 'concat' | 'custom';
        fields: string[];
        customFunction?: (fieldValues: Record<string, unknown>) => unknown;
        precision?: number;
        separator?: string;
    };
}

// Single dependency rule
export interface FieldDependency {
    // Unique identifier for this dependency
    id?: string;

    // Condition to trigger this dependency
    when: ConditionObject | ConditionGroup;

    // Effect to apply when condition is true
    then: DependencyEffect;

    // Optional: effect when condition is false
    else?: DependencyEffect;

    // Priority (higher = applied later, overrides lower priority)
    priority?: number;

    // Description for debugging
    description?: string;

    // Debounce time for value changes (ms)
    debounce?: number;

    // Run only once when condition becomes true
    runOnce?: boolean;
}

// Field state after applying dependencies
export interface FieldState {
    visible: boolean;
    enabled: boolean;
    required: boolean;
    min?: number;
    max?: number;
    step?: number;
    options?: string[] | { value: string; label: string; disabled?: boolean }[];
    validation?: ValidationRule[];
    className?: string;
    style?: Record<string, string | number>;
    errorMessage?: string;
    helperText?: string;
    label?: string;
    labelSuffix?: string;
    placeholder?: string;
    value?: unknown;
    shouldClearValue?: boolean;
    shouldResetToDefault?: boolean;
}

/** Context-based source: value = context[key path]. Host passes context prop. */
export interface DefaultValueSourceContext {
    type: 'context';
    /** Dot-separated path into the context object, e.g. "currentSchool.localId" or "user.name". */
    key: string;
}

/** API-based source: value = response at responsePath after one GET/POST. */
export interface DefaultValueSourceApi {
    type: 'api';
    endpoint: string;
    method?: 'GET' | 'POST';
    params?: Record<string, unknown>;
    /**
     * Path in the JSON response to the scalar value, e.g. "data.code" or "Result.data".
     * If omitted, the whole response is used as the value.
     */
    responsePath?: string;
}

export type DefaultValueSourceConfig = DefaultValueSourceContext | DefaultValueSourceApi;




/**
 * قرارداد JSON فرم سطح محصول / رانتایم (قبل از نگاشت به `FormSpec` داینامیک).
 * قبلاً همراه `FormSpecRenderer` اکسپورت می‌شد؛ اکنون فقط تایپ‌ها اینجا هستند.
 */

export type FormSpecFieldType = 'text' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'switch' | 'date';
export type FormSpecFieldWidth = 'full' | 'half' | 'third' | 'quarter' | 'auto';
export type FormSpecValidationRuleType =
    | 'required'
    | 'min'
    | 'max'
    | 'minLength'
    | 'maxLength'
    | 'pattern'
    | 'email'
    | 'mobile'
    | 'nationalCode';

export interface FormSpecValidationRule {
    type: FormSpecValidationRuleType;
    value?: unknown;
    message?: string;
}

export interface FormSpecValidation {
    rules?: FormSpecValidationRule[];
}

export interface FormSpecFieldOption {
    value: string | number | boolean;
    label: string;
    disabled?: boolean;
}

export interface FormSpecField {
    id: string;
    type: FormSpecFieldType;
    label: string;
    required?: boolean;
    placeholder?: string;
    description?: string;
    defaultValue?: unknown;
    readonly?: boolean;
    disabled?: boolean;
    width?: FormSpecFieldWidth;
    rows?: number;
    min?: number;
    max?: number;
    maxLength?: number;
    options?: FormSpecFieldOption[];
    validation?: FormSpecValidation;
}

export type FormSpecSubmitServiceRef = FormSubmitServiceRef;

/** @deprecated از `FormSpecSubmitServiceRef` یا `FormSubmitServiceRef` استفاده کنید. */
export type FormSpecDataServiceRef = FormSubmitServiceRef;

export interface FormSpecSection {
    id: string;
    title: string;
    subtitle?: string;
    description?: string;
    columns?: 1 | 2 | 3 | 4;
    fields: FormSpecField[];
    submitService?: FormSubmitServiceRef;
}

export interface FormSpecSettings {
    dir?: 'rtl' | 'ltr';
    validateOnBlur?: boolean;
    validateOnChange?: boolean;
    showRequiredIndicator?: boolean;
    requiredIndicator?: string;
    formMode?: 'single' | 'wizard';
    wizardNextLabel?: string;
    wizardSubmitLabel?: string;
    showHeader?: boolean;
    flatPaper?: boolean;
}

export interface FormSpecDefinition {
    key: string;
    name?: string;
    description?: string;
    sections: FormSpecSection[];
    decisions?: string[];
    settings?: FormSpecSettings;
    extensions?: Record<string, unknown>;
}

export interface FormSpecContainer {
    key: string;
    name?: string;
    description?: string;
    spec: FormSpecDefinition;
}

export type FormSpecValue = string | number | boolean | null | undefined;
export type FormSpecValues = Record<string, FormSpecValue>;
export type FormSpecErrors = Record<string, string>;
























// export type FormSpecFieldType = 'text' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'switch' | 'date';
// export type FormSpecFieldWidth = 'full' | 'half' | 'third' | 'quarter' | 'auto';
// export type FormSpecValidationRuleType =
//   | 'required'
//   | 'min'
//   | 'max'
//   | 'minLength'
//   | 'maxLength'
//   | 'pattern'
//   | 'email'
//   | 'mobile'
//   | 'nationalCode';

// export interface FormSpecValidationRule {
//   type: FormSpecValidationRuleType;
//   value?: unknown;
//   message?: string;
// }

// export interface FormSpecValidation {
//   rules?: FormSpecValidationRule[];
// }

// export interface FormSpecFieldOption {
//   value: string | number | boolean;
//   label: string;
//   disabled?: boolean;
// }

// export interface FormSpecField {
//   id: string;
//   type: FormSpecFieldType;
//   label: string;
//   required?: boolean;
//   placeholder?: string;
//   description?: string;
//   defaultValue?: unknown;
//   readonly?: boolean;
//   disabled?: boolean;
//   width?: FormSpecFieldWidth;
//   rows?: number;
//   min?: number;
//   max?: number;
//   maxLength?: number;
//   options?: FormSpecFieldOption[];
//   validation?: FormSpecValidation;
// }

// export type FormSpecSubmitServiceRef = FormSubmitServiceRef;

// /** @deprecated از `FormSpecSubmitServiceRef` یا `FormSubmitServiceRef` استفاده کنید. */
// export type FormSpecDataServiceRef = FormSubmitServiceRef;

// export interface FormSpecSection {
//   id: string;
//   title: string;
//   subtitle?: string;
//   description?: string;
//   columns?: 1 | 2 | 3 | 4;
//   fields: FormSpecField[];
//   submitService?: FormSubmitServiceRef;
// }

// export interface FormSpecSettings {
//   dir?: 'rtl' | 'ltr';
//   validateOnBlur?: boolean;
//   validateOnChange?: boolean;
//   showRequiredIndicator?: boolean;
//   requiredIndicator?: string;
//   formMode?: 'single' | 'wizard';
//   wizardNextLabel?: string;
//   wizardSubmitLabel?: string;
// }

// export interface FormSpecDefinition {
//   key: string;
//   name?: string;
//   description?: string;
//   sections: FormSpecSection[];
//   decisions?: string[];
//   settings?: FormSpecSettings;
// }

// export interface FormSpecContainer {
//   key: string;
//   name?: string;
//   description?: string;
//   spec: FormSpecDefinition;
// }

// export type FormSpecValue = string | number | boolean | null | undefined;
// export type FormSpecValues = Record<string, FormSpecValue>;
// export type FormSpecErrors = Record<string, string>;



/**
 * قرارداد JSON فرم سطح محصول / رانتایم (قبل از نگاشت به `FormSpec` داینامیک).
 * قبلاً همراه `FormSpecRenderer` اکسپورت می‌شد؛ اکنون فقط تایپ‌ها اینجا هستند.
 */

// export type FormSpecFieldType = 'text' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'switch' | 'date';
// export type FormSpecFieldWidth = 'full' | 'half' | 'third' | 'quarter' | 'auto';
// export type FormSpecValidationRuleType =
//   | 'required'
//   | 'min'
//   | 'max'
//   | 'minLength'
//   | 'maxLength'
//   | 'pattern'
//   | 'email'
//   | 'mobile'
//   | 'nationalCode';

// export interface FormSpecValidationRule {
//   type: FormSpecValidationRuleType;
//   value?: unknown;
//   message?: string;
// }

// export interface FormSpecValidation {
//   rules?: FormSpecValidationRule[];
// }

// export interface FormSpecFieldOption {
//   value: string | number | boolean;
//   label: string;
//   disabled?: boolean;
// }

// export interface FormSpecField {
//   id: string;
//   type: FormSpecFieldType;
//   label: string;
//   required?: boolean;
//   placeholder?: string;
//   description?: string;
//   defaultValue?: unknown;
//   readonly?: boolean;
//   disabled?: boolean;
//   width?: FormSpecFieldWidth;
//   rows?: number;
//   min?: number;
//   max?: number;
//   maxLength?: number;
//   options?: FormSpecFieldOption[];
//   validation?: FormSpecValidation;
// }

// export type FormSpecSubmitServiceRef = FormSubmitServiceRef;

// /** @deprecated از `FormSpecSubmitServiceRef` یا `FormSubmitServiceRef` استفاده کنید. */
// export type FormSpecDataServiceRef = FormSubmitServiceRef;

// export interface FormSpecSection {
//   id: string;
//   title: string;
//   subtitle?: string;
//   description?: string;
//   columns?: 1 | 2 | 3 | 4;
//   fields: FormSpecField[];
//   submitService?: FormSubmitServiceRef;
// }

// export interface FormSpecSettings {
//   dir?: 'rtl' | 'ltr';
//   validateOnBlur?: boolean;
//   validateOnChange?: boolean;
//   showRequiredIndicator?: boolean;
//   requiredIndicator?: string;
//   formMode?: 'single' | 'wizard';
//   wizardNextLabel?: string;
//   wizardSubmitLabel?: string;
// }

// export interface FormSpecDefinition {
//   key: string;
//   name?: string;
//   description?: string;
//   sections: FormSpecSection[];
//   decisions?: string[];
//   settings?: FormSpecSettings;
// }

// export interface FormSpecContainer {
//   key: string;
//   name?: string;
//   description?: string;
//   spec: FormSpecDefinition;
// }

// export type FormSpecValue = string | number | boolean | null | undefined;
// export type FormSpecValues = Record<string, FormSpecValue>;
// export type FormSpecErrors = Record<string, string>;
