import { useCallback, useMemo, useState } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { TextField } from './TextField';
import { NumberField } from './NumberField';
import { DateField } from './DateField';
import { Select } from './Select';
import { RadioGroup } from './RadioGroup';
import { Checkbox } from './Checkbox';
import { Switch } from './Switch';
import { Button } from './Button';
import type { FormSubmitServiceRef } from './formSubmitServiceRef';

export type { FormSubmitServiceRef, FormSubmitServiceQueryEntry } from './formSubmitServiceRef';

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

/** نام ترجیحی برای بلوک `submitService` در اسپک فرم. */
export type FormSpecSubmitServiceRef = FormSubmitServiceRef;

/**
 * @deprecated از `FormSpecSubmitServiceRef` یا `FormSubmitServiceRef` استفاده کنید.
 */
export type FormSpecDataServiceRef = FormSubmitServiceRef;

export interface FormSpecSection {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  columns?: 1 | 2 | 3 | 4;
  fields: FormSpecField[];
  /**
   * در ویزارد قبل از «مرحله بعد»، یا هنگام «ثبت» روی آخرین سکشن.
   * اگر نباشد، فقط اعتبارسنجی/نمایش (بدون invoke).
   */
  submitService?: FormSubmitServiceRef;
}

export interface FormSpecSettings {
  dir?: 'rtl' | 'ltr';
  validateOnBlur?: boolean;
  validateOnChange?: boolean;
  showRequiredIndicator?: boolean;
  requiredIndicator?: string;
  /** اگر `wizard` باشد، `DynamicFormWithSubmit` چندمرحله‌ای می‌شود (نیاز به `sections` بیش از یک). */
  formMode?: 'single' | 'wizard';
  wizardNextLabel?: string;
  wizardSubmitLabel?: string;
}

export interface FormSpecDefinition {
  key: string;
  name?: string;
  description?: string;
  sections: FormSpecSection[];
  decisions?: string[];
  settings?: FormSpecSettings;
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

export interface FormSpecRendererSubmitContext {
  decision?: string;
}

export interface FormSpecRendererProps {
  spec: FormSpecDefinition | FormSpecContainer;
  initialValues?: FormSpecValues;
  values?: FormSpecValues;
  onChange?: (values: FormSpecValues) => void;
  onSubmit?: (values: FormSpecValues, context: FormSpecRendererSubmitContext) => void;
  onCancel?: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  readOnly?: boolean;
  disabled?: boolean;
  hideActions?: boolean;
}

const DEFAULT_MESSAGES: Record<FormSpecValidationRuleType, string> = {
  required: 'این فیلد الزامی است',
  min: 'مقدار باید حداقل {value} باشد',
  max: 'مقدار باید حداکثر {value} باشد',
  minLength: 'حداقل {value} کاراکتر وارد کنید',
  maxLength: 'حداکثر {value} کاراکتر مجاز است',
  pattern: 'فرمت وارد شده صحیح نیست',
  email: 'ایمیل معتبر نیست',
  mobile: 'شماره موبایل معتبر نیست',
  nationalCode: 'کد ملی معتبر نیست',
};

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function normalizeDigits(input: string): string {
  let output = input;
  for (let i = 0; i < 10; i += 1) {
    output = output.replace(new RegExp(PERSIAN_DIGITS[i], 'g'), String(i));
    output = output.replace(new RegExp(ARABIC_DIGITS[i], 'g'), String(i));
  }
  return output;
}

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

function validateNationalCode(code: string): boolean {
  const normalized = normalizeDigits(code);
  if (!/^\d{10}$/.test(normalized)) return false;
  if (/^(\d)\1{9}$/.test(normalized)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(normalized[i]) * (10 - i);
  }
  const remainder = sum % 11;
  const checkDigit = Number(normalized[9]);
  return (remainder < 2 && checkDigit === remainder) || (remainder >= 2 && checkDigit === 11 - remainder);
}

function formatMessage(message: string, value: unknown): string {
  return message.replace('{value}', String(value ?? ''));
}

function normalizeSpec(input: FormSpecDefinition | FormSpecContainer): FormSpecDefinition {
  if ('spec' in input) {
    const nested = input.spec;
    return {
      ...nested,
      key: nested.key || input.key,
      name: nested.name || input.name,
      description: nested.description || input.description,
    };
  }
  return input;
}

function getFieldInitialValue(field: FormSpecField): FormSpecValue {
  if (field.defaultValue !== undefined) return field.defaultValue as FormSpecValue;
  if (field.type === 'checkbox' || field.type === 'switch') return false;
  return '';
}

function decisionToLabel(decision: string): string {
  return decision.split('_').join(' ');
}

export function FormSpecRenderer({
  spec: specInput,
  initialValues,
  values,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = 'ثبت',
  cancelLabel = 'انصراف',
  readOnly = false,
  disabled = false,
  hideActions = false,
}: FormSpecRendererProps) {
  const spec = useMemo(() => normalizeSpec(specInput), [specInput]);
  const sections = spec.sections ?? [];

  const initialComputedValues = useMemo<FormSpecValues>(() => {
    const result: FormSpecValues = {};
    for (const section of sections) {
      for (const field of section.fields) {
        result[field.id] = getFieldInitialValue(field);
      }
    }
    return { ...result, ...(initialValues ?? {}), ...(values ?? {}) };
  }, [sections, initialValues, values]);

  const controlled = values !== undefined;
  const [internalValues, setInternalValues] = useState<FormSpecValues>(initialComputedValues);
  const [errors, setErrors] = useState<FormSpecErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const currentValues = controlled ? (values as FormSpecValues) : internalValues;
  const settings = spec.settings ?? {};
  const showRequiredIndicator = settings.showRequiredIndicator ?? true;
  const requiredIndicator = settings.requiredIndicator ?? '*';
  const validateOnBlur = settings.validateOnBlur ?? true;
  const validateOnChange = settings.validateOnChange ?? false;

  const allFields = useMemo(() => sections.flatMap((section) => section.fields), [sections]);
  const fieldById = useMemo(() => {
    const map = new Map<string, FormSpecField>();
    for (const field of allFields) map.set(field.id, field);
    return map;
  }, [allFields]);

  const runRuleValidation = useCallback((rule: FormSpecValidationRule, value: FormSpecValue): string | null => {
    const message = rule.message ?? DEFAULT_MESSAGES[rule.type];
    switch (rule.type) {
      case 'required':
        if (isEmpty(value) || value === false) return message;
        return null;
      case 'min':
        if (!isEmpty(value) && Number(value) < Number(rule.value)) return formatMessage(message, rule.value);
        return null;
      case 'max':
        if (!isEmpty(value) && Number(value) > Number(rule.value)) return formatMessage(message, rule.value);
        return null;
      case 'minLength':
        if (!isEmpty(value) && String(value).length < Number(rule.value)) return formatMessage(message, rule.value);
        return null;
      case 'maxLength':
        if (!isEmpty(value) && String(value).length > Number(rule.value)) return formatMessage(message, rule.value);
        return null;
      case 'pattern':
        if (!isEmpty(value)) {
          try {
            const regex = new RegExp(String(rule.value ?? ''));
            if (!regex.test(String(value))) return message;
          } catch {
            return message;
          }
        }
        return null;
      case 'email':
        if (!isEmpty(value) && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(value))) return message;
        return null;
      case 'mobile':
        if (!isEmpty(value) && !/^09\d{9}$/.test(normalizeDigits(String(value)))) return message;
        return null;
      case 'nationalCode':
        if (!isEmpty(value) && !validateNationalCode(String(value))) return message;
        return null;
      default:
        return null;
    }
  }, []);

  const validateField = useCallback(
    (field: FormSpecField, value: FormSpecValue): string | null => {
      const rules: FormSpecValidationRule[] = [];

      if (field.required) rules.push({ type: 'required' });
      if (field.min !== undefined) rules.push({ type: 'min', value: field.min });
      if (field.max !== undefined) rules.push({ type: 'max', value: field.max });
      if (field.maxLength !== undefined) rules.push({ type: 'maxLength', value: field.maxLength });
      if (field.validation?.rules?.length) rules.push(...field.validation.rules);

      for (const rule of rules) {
        const error = runRuleValidation(rule, value);
        if (error) return error;
      }
      return null;
    },
    [runRuleValidation],
  );

  const validateForm = useCallback((): FormSpecErrors => {
    const nextErrors: FormSpecErrors = {};
    for (const field of allFields) {
      const error = validateField(field, currentValues[field.id]);
      if (error) nextErrors[field.id] = error;
    }
    return nextErrors;
  }, [allFields, currentValues, validateField]);

  const updateValue = useCallback(
    (fieldId: string, nextValue: FormSpecValue) => {
      const nextValues: FormSpecValues = { ...currentValues, [fieldId]: nextValue };
      if (!controlled) setInternalValues(nextValues);
      onChange?.(nextValues);

      if (validateOnChange) {
        const field = fieldById.get(fieldId);
        if (field) {
          const fieldError = validateField(field, nextValue);
          setErrors((prev) => {
            if (fieldError) return { ...prev, [fieldId]: fieldError };
            const { [fieldId]: _removed, ...rest } = prev;
            return rest;
          });
        }
      }
    },
    [currentValues, controlled, onChange, validateOnChange, fieldById, validateField],
  );

  const onFieldBlur = useCallback(
    (field: FormSpecField) => {
      setTouched((prev) => ({ ...prev, [field.id]: true }));
      if (!validateOnBlur) return;
      const fieldError = validateField(field, currentValues[field.id]);
      setErrors((prev) => {
        if (fieldError) return { ...prev, [field.id]: fieldError };
        const { [field.id]: _removed, ...rest } = prev;
        return rest;
      });
    },
    [currentValues, validateOnBlur, validateField],
  );

  const submitWithDecision = useCallback(
    (decision?: string) => {
      const nextErrors = validateForm();
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) {
        const touchedAll: Record<string, boolean> = {};
        for (const field of allFields) touchedAll[field.id] = true;
        setTouched(touchedAll);
        return;
      }
      onSubmit?.(currentValues, { decision });
    },
    [validateForm, allFields, onSubmit, currentValues],
  );

  const getGridSpan = (field: FormSpecField, columns: number): string => {
    const c = Math.max(1, Math.min(columns, 4));
    switch (field.width) {
      case 'full':
        return `span ${c}`;
      case 'half':
        return `span ${Math.max(1, Math.ceil(c / 2))}`;
      case 'third':
        return `span ${Math.max(1, Math.ceil(c / 3))}`;
      case 'quarter':
        return 'span 1';
      default:
        return 'span 1';
    }
  };

  const renderField = (field: FormSpecField, columns: number) => {
    const value = currentValues[field.id];
    const error = touched[field.id] ? errors[field.id] : undefined;
    const isFieldDisabled = disabled || readOnly || field.disabled || field.readonly;
    const label = showRequiredIndicator && field.required ? `${field.label} ${requiredIndicator}` : field.label;
    const commonBoxSx = { gridColumn: getGridSpan(field, columns) };

    if (field.type === 'text' || field.type === 'textarea') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <TextField
            id={field.id}
            label={label}
            value={String(value ?? '')}
            onChange={(e) => updateValue(field.id, e.target.value)}
            onBlur={() => onFieldBlur(field)}
            error={error}
            helperText={error ?? field.description}
            placeholder={field.placeholder}
            fullWidth
            multiline={field.type === 'textarea'}
            rows={field.type === 'textarea' ? (field.rows ?? 3) : undefined}
            disabled={isFieldDisabled}
            inputProps={{ maxLength: field.maxLength, dir: settings.dir ?? 'rtl' }}
          />
        </Box>
      );
    }

    if (field.type === 'number') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <NumberField
            id={field.id}
            label={label}
            value={value === undefined || value === null ? '' : value}
            onChange={(e) => updateValue(field.id, e.target.value === '' ? '' : Number(e.target.value))}
            onBlur={() => onFieldBlur(field)}
            error={error}
            helperText={error ?? field.description}
            min={field.min}
            max={field.max}
            fullWidth
            disabled={isFieldDisabled}
          />
        </Box>
      );
    }

    if (field.type === 'date') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <DateField
            label={label}
            value={String(value ?? '')}
            onChange={(next) => updateValue(field.id, next)}
            error={error}
            helperText={error ?? field.description}
            fullWidth
            required={field.required}
            disabled={isFieldDisabled}
          />
        </Box>
      );
    }

    if (field.type === 'select') {
      const options = field.options ?? [];
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <Select
            id={field.id}
            label={label}
            value={String(value ?? '')}
            onChange={(e) => {
              const selected = options.find((option) => String(option.value) === e.target.value);
              updateValue(field.id, selected?.value ?? e.target.value);
            }}
            onBlur={() => onFieldBlur(field)}
            options={options.map((option) => ({ value: String(option.value), label: option.label, disabled: option.disabled }))}
            placeholder={field.placeholder ?? 'انتخاب کنید'}
            error={error}
            helperText={error ?? field.description}
            fullWidth
            disabled={isFieldDisabled}
          />
        </Box>
      );
    }

    if (field.type === 'radio') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <RadioGroup
            name={field.id}
            label={label}
            value={String(value ?? '')}
            onChange={(next) => updateValue(field.id, next)}
            options={(field.options ?? []).map((option) => ({
              value: String(option.value),
              label: option.label,
              disabled: isFieldDisabled || option.disabled,
            }))}
            error={error}
            orientation="vertical"
          />
        </Box>
      );
    }

    if (field.type === 'checkbox') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <Checkbox
            id={field.id}
            label={label}
            checked={Boolean(value)}
            onChange={(e) => updateValue(field.id, e.target.checked)}
            onBlur={() => onFieldBlur(field)}
            error={error}
            disabled={isFieldDisabled}
          />
        </Box>
      );
    }

    if (field.type === 'switch') {
      return (
        <Box key={field.id} sx={commonBoxSx}>
          <Switch
            id={field.id}
            label={label}
            checked={Boolean(value)}
            onChange={(e) => updateValue(field.id, e.target.checked)}
            disabled={isFieldDisabled}
          />
        </Box>
      );
    }

    return null;
  };

  return (
    <Box dir={settings.dir ?? 'rtl'} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {sections.map((section) => {
        const columns = section.columns ?? 2;
        return (
          <Paper key={section.id} variant="outlined" sx={{ p: 2 }}>
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {section.title}
              </Typography>
              {section.subtitle && (
                <Typography variant="body2" color="text.secondary">
                  {section.subtitle}
                </Typography>
              )}
              {section.description && (
                <Typography variant="body2" color="text.secondary">
                  {section.description}
                </Typography>
              )}
            </Box>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: columns >= 2 ? 'repeat(2, 1fr)' : '1fr',
                  md: `repeat(${columns}, 1fr)`,
                },
              }}
            >
              {section.fields.map((field) => renderField(field, columns))}
            </Box>
          </Paper>
        );
      })}

      {!hideActions && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'flex-start' }}>
          {(spec.decisions?.length ? spec.decisions : ['SUBMIT']).map((decision, idx) => (
            <Button
              key={decision}
              type="button"
              variant={idx === 0 ? 'primary' : 'secondary'}
              onClick={() => submitWithDecision(spec.decisions?.length ? decision : undefined)}
              disabled={disabled || readOnly}
            >
              {spec.decisions?.length ? decisionToLabel(decision) : submitLabel}
            </Button>
          ))}
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel} disabled={disabled}>
              {cancelLabel}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}
