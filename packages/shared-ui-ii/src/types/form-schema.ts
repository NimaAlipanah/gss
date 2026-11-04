/**
 * Advanced Form Schema Types
 * Supports: dependencies, validations, computed values, conditional visibility
 */

// Field Types
export type FieldType =
  | 'text'
  | 'number'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'time'
  | 'datetime'
  | 'file'
  | 'email'
  | 'tel'
  | 'url'
  | 'password'
  | 'hidden'
  | 'equipment_row'; // Special type for equipment table

// Comparison operators for conditions
export type ComparisonOperator =
  | 'eq' // equals
  | 'neq' // not equals
  | 'gt' // greater than
  | 'gte' // greater than or equal
  | 'lt' // less than
  | 'lte' // less than or equal
  | 'in' // in array
  | 'nin' // not in array
  | 'empty' // is empty/null/undefined
  | 'notEmpty' // is not empty
  | 'matches' // regex match
  | 'contains' // string contains
  | 'startsWith'
  | 'endsWith';

// Logical operators for combining conditions
export type LogicalOperator = 'and' | 'or';

// Single condition
export interface FieldCondition {
  field: string; // field id to check
  operator: ComparisonOperator;
  value?: unknown; // value to compare against (not needed for empty/notEmpty)
}

// Group of conditions with logical operator
export interface ConditionGroup {
  operator: LogicalOperator;
  conditions: Array<FieldCondition | ConditionGroup>;
}

// Dependency configuration
export interface FieldDependency {
  // When this condition is true, apply the effect
  when: FieldCondition | ConditionGroup;
  // Effect to apply
  effect: {
    // Show/hide field
    visible?: boolean;
    // Enable/disable field
    enabled?: boolean;
    // Set field value
    setValue?: unknown;
    // Clear field value
    clearValue?: boolean;
    // Override validation rules
    validation?: FieldValidation;
    // Override field options (for select/radio)
    options?: string[];
    // Override min/max (for number fields)
    min?: number | string; // string for field reference like "$fieldId"
    max?: number | string;
    // Mark as required
    required?: boolean;
  };
}

// Validation rule
export interface ValidationRule {
  type:
    | 'required'
    | 'min'
    | 'max'
    | 'minLength'
    | 'maxLength'
    | 'pattern'
    | 'email'
    | 'url'
    | 'custom';
  value?: unknown; // The validation value (e.g., min value, pattern, etc.)
  message: string; // Error message in Persian
  // For custom validation, reference another field or use expression
  expression?: string;
}

// Field validation configuration
export interface FieldValidation {
  rules: ValidationRule[];
  // When to validate: onChange, onBlur, onSubmit
  validateOn?: ('change' | 'blur' | 'submit')[];
}

// Option for select/radio fields
export interface FieldOption {
  value: string;
  label: string;
  disabled?: boolean;
  // Conditional visibility
  showWhen?: FieldCondition | ConditionGroup;
}

// Computed value configuration
export interface ComputedValue {
  // Expression to compute (supports field references like ${fieldId})
  expression: string;
  // When to recompute
  dependencies: string[]; // field ids that trigger recomputation
}

// Complete field definition
export interface FormFieldSchema {
  id: string;
  type: FieldType;
  label: string;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  /** Where initial value comes from: context (key path from host) or api (one-time fetch). */
  defaultValueSource?: import('../DynamicFormRenderer/defaultValueSource').DefaultValueSourceConfig;

  // Display
  readonly?: boolean;
  hidden?: boolean;
  disabled?: boolean;
  
  // Layout
  width?: 'full' | 'half' | 'third' | 'quarter' | 'auto';
  order?: number;
  
  // Input specific
  inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'url' | 'decimal';
  dir?: 'ltr' | 'rtl' | 'auto';
  maxLength?: number;
  
  // Number specific
  min?: number | string; // string for field reference
  max?: number | string;
  step?: number;
  
  // Select/Radio specific
  options?: Array<string | FieldOption>;
  /** API-driven options (gateway endpoint + params). When set, options are used as fallback until load. */
  dataSource?: import('../DynamicFormRenderer/dataSource').FieldDataSourceConfig;
  multiple?: boolean; // For select
  layout?: 'horizontal' | 'vertical'; // For radio/checkbox
  
  // Textarea specific
  rows?: number;
  
  // File specific
  accept?: string; // e.g., "image/*,.pdf"
  maxSize?: number; // in bytes
  
  // Validation
  required?: boolean;
  validation?: FieldValidation;
  
  // Dependencies - apply effects based on other fields
  dependencies?: FieldDependency[];
  
  // Computed value
  computed?: ComputedValue;
  
  // Custom data for special handling
  meta?: Record<string, unknown>;
}

// Section definition
export interface FormSectionSchema {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  
  // Section type
  type?: 'default' | 'table' | 'equipment_table' | 'repeatable' | 'collapsible';
  
  // For repeatable sections
  minItems?: number;
  maxItems?: number;
  itemLabel?: string; // Label template for items
  
  // Layout
  columns?: 1 | 2 | 3 | 4;
  collapsedByDefault?: boolean;
  
  // Visibility
  hidden?: boolean;
  showWhen?: FieldCondition | ConditionGroup;
  
  // Fields in this section
  fields: FormFieldSchema[];
  
  // Order
  order?: number;
}

// Form-level settings
export interface FormSettings {
  // Submit behavior
  submitLabel?: string;
  submitConfirmation?: string;
  resetOnSubmit?: boolean;
  
  // Validation
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
  showValidationSummary?: boolean;
  
  // Layout
  direction?: 'rtl' | 'ltr';
  showProgressBar?: boolean;
  
  // Decisions (for workflow forms)
  decisions?: Array<{
    id: string;
    label: string;
    color?: 'primary' | 'success' | 'error' | 'warning' | 'info';
    confirmMessage?: string;
    requireComment?: boolean;
  }>;
}

// Complete form schema
export interface FormSchema {
  // Metadata
  key: string;
  name: string;
  description?: string;
  version?: string;
  
  // Settings
  settings?: FormSettings;
  
  // Sections and fields
  sections: FormSectionSchema[];
  
  // Form-level dependencies (cross-section)
  dependencies?: FieldDependency[];
  
  // Custom scripts/expressions
  scripts?: {
    onLoad?: string;
    onSubmit?: string;
    onValidate?: string;
  };
}

// Export helper type for JSON import/export
export type FormSchemaJSON = FormSchema;

// Example JSON structure documentation
export const FORM_SCHEMA_EXAMPLE: FormSchema = {
  key: 'exam_centers.hardware_form',
  name: 'فرم جمع‌آوری تجهیزات سخت‌افزاری',
  description: 'آزمون‌های نهایی خرداد ۱۴۰۵',
  version: '1.0.0',
  settings: {
    submitLabel: 'ثبت فرم',
    direction: 'rtl',
    validateOnBlur: true,
    decisions: [
      { id: 'submit', label: 'ثبت', color: 'primary' },
    ],
  },
  sections: [
    {
      id: 'basic_info',
      title: 'اطلاعات پایه',
      columns: 3,
      fields: [
        {
          id: 'orgUnitCode',
          type: 'text',
          label: 'کد واحد سازمانی',
          readonly: true,
          required: true,
        },
        {
          id: 'orgUnitPostalCode',
          type: 'text',
          label: 'کد پستی',
          required: true,
          inputMode: 'numeric',
          maxLength: 10,
          dir: 'ltr',
          validation: {
            rules: [
              {
                type: 'pattern',
                value: '^[0-9]{10}$',
                message: 'کد پستی باید دقیقاً ۱۰ رقم باشد',
              },
            ],
          },
        },
      ],
    },
    {
      id: 'equipment',
      title: 'آمار تجهیزات',
      subtitle: 'حداکثر ۲۰۰',
      type: 'equipment_table',
      fields: [
        {
          id: 'desktopCount',
          type: 'equipment_row',
          label: 'رایانه رومیزی',
          meta: {
            neededField: 'neededCount',
            countField: 'count',
            maxValue: 200,
          },
          dependencies: [
            {
              // count field depends on neededCount
              when: {
                field: 'desktopCount.neededCount',
                operator: 'eq',
                value: 0,
              },
              effect: {
                enabled: false,
                setValue: { count: 0 },
              },
            },
            {
              // max of count = value of neededCount
              when: {
                field: 'desktopCount.neededCount',
                operator: 'gt',
                value: 0,
              },
              effect: {
                enabled: true,
                max: '$desktopCount.neededCount', // Reference to field value
              },
            },
          ],
        },
      ],
    },
  ],
};
