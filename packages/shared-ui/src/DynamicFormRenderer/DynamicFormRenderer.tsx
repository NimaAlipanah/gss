import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
  type ReactNode,
} from 'react';
import type { FormSubmitServiceRef, FormSubmitServiceRefOrMany } from '../formSubmitServiceRef';
import {
  Box,
  Paper,
  Typography,
  TextField,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Radio,
  RadioGroup,
  Checkbox,
  Select,
  MenuItem,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
  useTheme,
  IconButton,
  Chip,
  Tooltip,
  InputAdornment,
  Autocomplete,
  Switch,
  Slider,
  Rating,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  Info as InfoIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Error as ErrorIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';

// Re-export validation types
export type {
  ValidationType,
  ValidationRule,
  FieldCondition,
  ConditionGroup,
} from './validation';

export {
  PATTERNS,
  DEFAULT_MESSAGES,
  validateField,
  validateForm,
  evaluateCondition,
  evaluateConditionGroup,
  isEmpty,
  getNestedValue,
} from './validation';

// Re-export dependency types
export type { DependencyEffect, FieldDependency, FieldState } from './dependencies';
export { applyDependencies, conditions, effects, resolveFieldReference, resolveNumericReference } from './dependencies';

import type { ValidationRule, FieldCondition, ConditionGroup } from './validation';
import type { FieldDependency } from './dependencies';
import { applyDependencies, shouldTriggerValueChange, resolveNumericReference } from './dependencies';
import { validateField, isEmpty, evaluateConditionGroup as evaluateConditionGroupFn } from './validation';
import { useDataSource } from './useDataSource';
import type { OptionItem } from './dataSource';
import { getByPath, isDefaultValueSourceApi } from './defaultValueSource';
import { fetchDataSource, resolveDataSourceParams } from './dataSource';
import { DateField } from '../DateField';
import { DynamicFormFileField } from './DynamicFormFileField';

// Enhanced validation configuration
export interface FormFieldValidation {
  rules?: ValidationRule[];
  /** تک‌قانون از spec (مثل type: 'phone' یا type: 'postalCode') */
  type?: import('./validation').ValidationType;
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
  defaultValueSource?: import('./defaultValueSource').DefaultValueSourceConfig;

  // Options for select/radio/checkbox-group (static). Ignored when dataSource is set.
  options?: Array<string | { value: string; label: string; disabled?: boolean; group?: string }>;

  /**
   * API-driven options: fetch from gateway endpoint. When set, options (if any) are used only as fallback until load.
   * Params can depend on form values for dependent dropdowns.
   */
  dataSource?: import('./dataSource').FieldDataSourceConfig;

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
  validateWhen?: FieldCondition | ConditionGroup;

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

/** @deprecated از `FormSubmitServiceRef` استفاده کنید. */
export type FormSectionSubmitServiceRef = FormSubmitServiceRef;

// Section definition
export interface FormSection {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  type?: string;
  fields: FormField[];
  // Section-level visibility
  showWhen?: FieldCondition | ConditionGroup;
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
  };
}

/** میزبان ادیتور نوتیشن نقش را رندر می‌کند (مثلاً در ادیتور اسپک رانتایم). */
export type RoleNotationRendererProps = {
  value: string;
  onChange: (notation: string) => void;
  disabled: boolean;
  skipOrganPath: boolean;
};

// Component props
interface DynamicFormRendererProps {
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
  /** پایهٔ سرور فایل (پیش‌فرض: env یا https://fava.edus.ir در dev) */
  fileUploadBaseUrl?: string;
  /** rand_id شخص برای target=personal (در غیر این صورت از AuthGuard) */
  fileUploadPersonRandId?: string;
  fileUploadBucket?: string;
  fileUploadGetHeaders?: () => Record<string, string>;
}

// Number input component with stepper and editable text field
interface NumberInputProps {
  value: number | string;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  error?: boolean;
  size?: 'small' | 'medium';
}

function NumberInput({ value, onChange, min = 0, max = 200, disabled = false, error = false, size = 'small' }: NumberInputProps) {
  const numValue = typeof value === 'string' ? parseInt(value, 10) || 0 : (value ?? 0);
  const [inputStr, setInputStr] = useState<string>(String(numValue));
  const [focused, setFocused] = useState(false);

  // Sync input text when value changes from outside (e.g. +/- or parent)
  useEffect(() => {
    if (!focused) setInputStr(String(numValue));
  }, [numValue, focused]);

  const commitValue = useCallback(
    (raw: string) => {
      const parsed = raw === '' ? min : (parseInt(raw.replace(/\D/g, ''), 10) ?? min);
      const clamped = Math.min(max, Math.max(min, Number.isNaN(parsed) ? min : parsed));
      onChange(clamped);
      setInputStr(String(clamped));
    },
    [onChange, min, max]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '');
    const maxLen = max > 0 ? String(Math.floor(max)).length : 10;
    const limited = raw.slice(0, maxLen);
    setInputStr(limited);
    if (limited === '') return;
    const parsed = parseInt(limited, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(clamped);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    commitValue(inputStr);
  };

  const inputMinW = size === 'small' ? 44 : 52;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        border: 1,
        borderColor: error ? 'error.main' : 'divider',
        borderRadius: 1,
        overflow: 'hidden',
        width: 'fit-content',
        bgcolor: disabled ? 'action.disabledBackground' : 'background.paper',
        transition: 'border-color 0.2s',
        '&:hover': {
          borderColor: disabled ? 'divider' : error ? 'error.main' : 'primary.main',
        },
      }}
    >
      <IconButton
        size={size}
        onClick={() => onChange(Math.max(min, numValue - 1))}
        disabled={disabled || numValue <= min}
        sx={{ borderRadius: 0, p: size === 'small' ? 0.5 : 1 }}
        color={error ? 'error' : 'default'}
      >
        <RemoveIcon fontSize={size} />
      </IconButton>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="عدد"
        value={inputStr}
        onChange={handleInputChange}
        onFocus={() => setFocused(true)}
        onBlur={handleBlur}
        disabled={disabled}
        style={{
          width: inputMinW,
          minWidth: inputMinW,
          textAlign: 'center',
          padding: size === 'small' ? '6px 4px' : '8px 4px',
          border: 'none',
          background: 'transparent',
          fontSize: size === 'small' ? '0.875rem' : '1rem',
          fontWeight: 500,
          fontFamily: 'inherit',
          color: 'inherit',
          outline: 'none',
        }}
      />
      <IconButton
        size={size}
        onClick={() => onChange(Math.min(max, numValue + 1))}
        disabled={disabled || numValue >= max}
        sx={{ borderRadius: 0, p: size === 'small' ? 0.5 : 1 }}
        color={error ? 'error' : 'default'}
      >
        <AddIcon fontSize={size} />
      </IconButton>
    </Box>
  );
}

// Section header component
function SectionHeader({ title, subtitle, description }: { title: string; subtitle?: string; description?: string }) {
  const titleTrim = title?.trim() ?? '';
  const showTitleRow = Boolean(titleTrim || subtitle);
  if (!showTitleRow && !description) return null;
  return (
    <Box sx={{ mb: 2 }}>
      {showTitleRow && (
        <Typography variant="subtitle1" fontWeight={600}>
          {titleTrim}
          {subtitle && (
            <Typography component="span" variant="caption" color="text.secondary" sx={{ mr: 1 }}>
              ({subtitle})
            </Typography>
          )}
        </Typography>
      )}
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {description}
        </Typography>
      )}
    </Box>
  );
}

// Field label with optional info and validation status
function FieldLabel({
  label,
  required,
  description,
  showStatus,
  hasError,
  isValid,
}: {
  label: string;
  required?: boolean;
  description?: string;
  showStatus?: boolean;
  hasError?: boolean;
  isValid?: boolean;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span>{required ? `${label} *` : label}</span>
      {description && (
        <Tooltip title={description} arrow placement="top">
          <InfoIcon sx={{ fontSize: 16, color: 'text.secondary', cursor: 'help' }} />
        </Tooltip>
      )}
      {showStatus && hasError && (
        <ErrorIcon sx={{ fontSize: 16, color: 'error.main' }} />
      )}
      {showStatus && isValid && !hasError && (
        <CheckCircleIcon sx={{ fontSize: 16, color: 'success.main' }} />
      )}
    </span>
  );
}

// Select/autocomplete that can use static options or dataSource (API)
function SelectFieldWithDataSource({
  field,
  formValues,
  effectiveOptions: staticOptions,
  dataSourceBaseUrl,
  dataSourceGetAuthHeaders,
  commonLabelProps,
  getGridWidth,
  handleFieldChange,
  handleBlur,
  handleFocus,
  fieldValue,
  isDisabled,
  hasError,
  error,
  fieldSize,
}: {
  field: FormField;
  formValues: Record<string, unknown>;
  effectiveOptions: OptionItem[];
  dataSourceBaseUrl?: string;
  dataSourceGetAuthHeaders?: () => Record<string, string>;
  commonLabelProps: { label: string; required?: boolean; description?: string; showStatus?: boolean; hasError?: boolean; isValid?: boolean };
  getGridWidth: (field: FormField) => object;
  handleFieldChange: (field: FormField, value: unknown) => void;
  handleBlur: (field: FormField, value: unknown) => void;
  handleFocus: (field: FormField) => void;
  fieldValue: unknown;
  isDisabled: boolean;
  hasError: boolean;
  error: string | undefined;
  fieldSize?: 'small' | 'medium';
}) {
  const fromDataSource = field.dataSource
    ? useDataSource(field.dataSource, formValues, {
      baseUrl: dataSourceBaseUrl,
      getAuthHeaders: dataSourceGetAuthHeaders,
      enabled: true,
    })
    : { options: [], loading: false, error: null };
  const effectiveOptionsRaw = field.dataSource ? fromDataSource.options : staticOptions;
  const seenOptionValues = new Set<string>();
  const effectiveOptions = effectiveOptionsRaw.filter((opt) => {
    const value = typeof opt === 'string' ? opt : opt.value;
    const key = String(value);
    if (seenOptionValues.has(key)) return false;
    seenOptionValues.add(key);
    return true;
  });
  const dataSourceLoading = field.dataSource ? fromDataSource.loading : false;
  const dataSourceError = field.dataSource ? fromDataSource.error : null;
  const displayError = error || dataSourceError?.message;
  const displayHasError = hasError || !!dataSourceError;
  const fvOrphan = String(fieldValue ?? '').trim();
  const displayOptions =
    field.dataSource && fvOrphan
      ? effectiveOptions.some((o) => (typeof o === 'string' ? o : o.value) === fvOrphan)
        ? effectiveOptions
        : [...effectiveOptions, { value: fvOrphan, label: fvOrphan }]
      : effectiveOptions;
  const optionValues = displayOptions.map((o) => (typeof o === 'string' ? o : o.value) as string);
  const safeSelectValue: string | string[] = field.multiple
    ? (Array.isArray(fieldValue) ? fieldValue.filter((v) => optionValues.includes(String(v))) : [])
    : (optionValues.includes(String(fieldValue ?? '')) ? String(fieldValue ?? '') : '');
  const getOptionLabel = (option: string) => {
    const opt = displayOptions.find((o) => (typeof o === 'string' ? o : o.value) === option);
    const label = typeof opt === 'string' ? opt : (opt as { label?: string } | undefined)?.label ?? option;
    return String(label ?? '');
  };
  if (field.searchable) {
    return (
      <Autocomplete
        key={field.id}
        id={field.id}
        slotProps={{
          popper: {
            sx: { zIndex: 2400 },
          },
        }}
        options={optionValues}
        getOptionLabel={getOptionLabel}
        value={field.multiple ? safeSelectValue : (safeSelectValue || null) as string | null}
        onChange={(_, newValue) => handleFieldChange(field, newValue)}
        onBlur={() => handleBlur(field, fieldValue)}
        onFocus={() => handleFocus(field)}
        disabled={isDisabled}
        multiple={field.multiple ?? false}
        disableClearable={!field.clearable}
        size={fieldSize}
        renderInput={(params) => (
          <TextField
            {...params}
            label={<FieldLabel {...commonLabelProps} />}
            error={displayHasError}
            helperText={displayError || field.helperText}
            placeholder={field.placeholder}
            variant={field.variant || 'outlined'}
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {dataSourceLoading ? <CircularProgress color="inherit" size={20} /> : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
          />
        )}
        sx={getGridWidth(field)}
      />
    );
  }
  return (
    <FormControl key={field.id} id={field.id} fullWidth disabled={isDisabled} error={displayHasError} size={fieldSize} sx={getGridWidth(field)}>
      <InputLabel><FieldLabel {...commonLabelProps} /></InputLabel>
      <Select
        name={field.id}
        value={safeSelectValue}
        label={<FieldLabel {...commonLabelProps} />}
        onChange={(e) => handleFieldChange(field, e.target.value)}
        onBlur={() => handleBlur(field, fieldValue)}
        onFocus={() => handleFocus(field)}
        multiple={field.multiple ?? false}
        variant={field.variant || 'outlined'}
        disabled={isDisabled || dataSourceLoading}
      >
        {!field.multiple && (
          <MenuItem value="">
            <em>{field.placeholder || 'انتخاب کنید'}</em>
          </MenuItem>
        )}
        {displayOptions.map((opt) => {
          const optValue = typeof opt === 'string' ? opt : opt.value;
          const optLabel = typeof opt === 'string' ? opt : opt.label;
          const optDisabled = typeof opt === 'object' && 'disabled' in opt && opt.disabled;
          return (
            <MenuItem key={`${field.id}-${String(optValue)}`} value={optValue} disabled={optDisabled}>
              {optLabel}
            </MenuItem>
          );
        })}
      </Select>
      {(displayHasError || field.helperText) && <FormHelperText>{displayError || field.helperText}</FormHelperText>}
    </FormControl>
  );
}

type ChipListOptionRow = { value: string; label: string; disabled?: boolean };

function chipListOptionRows(options: OptionItem[]): ChipListOptionRow[] {
  return options.map((o) =>
    typeof o === 'string' ? { value: o, label: o } : { value: o.value, label: o.label, disabled: o.disabled }
  );
}

/** chipList + dataSource: همان قرارداد SelectFieldWithDataSource (useDataSource، value/label، loading/error). */
function ChipListFieldWithDataSource({
  field,
  formValues,
  effectiveOptions: staticOptions,
  dataSourceBaseUrl,
  dataSourceGetAuthHeaders,
  commonLabelProps,
  getGridWidth,
  handleFieldChange,
  handleBlur,
  handleFocus,
  fieldValue,
  isDisabled,
  hasError,
  error,
  fieldSize,
}: {
  field: FormField;
  formValues: Record<string, unknown>;
  effectiveOptions: OptionItem[];
  dataSourceBaseUrl?: string;
  dataSourceGetAuthHeaders?: () => Record<string, string>;
  commonLabelProps: { label: string; required?: boolean; description?: string; showStatus?: boolean; hasError?: boolean; isValid?: boolean };
  getGridWidth: (field: FormField) => object;
  handleFieldChange: (field: FormField, value: unknown) => void;
  handleBlur: (field: FormField, value: unknown) => void;
  handleFocus: (field: FormField) => void;
  fieldValue: unknown;
  isDisabled: boolean;
  hasError: boolean;
  error: string | undefined;
  fieldSize?: 'small' | 'medium';
}) {



  const fromDataSource = field.dataSource
    ? useDataSource(field.dataSource, formValues, {
      baseUrl: dataSourceBaseUrl,
      getAuthHeaders: dataSourceGetAuthHeaders,
      enabled: true,
    })
    : { options: [] as OptionItem[], loading: false, error: null as Error | null };

  

  const effectiveOptionsRaw = field.dataSource ? fromDataSource.options : staticOptions;
  const seenOptionValues = new Set<string>();
  const effectiveOptions = effectiveOptionsRaw.filter((opt) => {
    const v = typeof opt === 'string' ? opt : opt.value;
    const key = String(v);
    if (seenOptionValues.has(key)) return false;
    seenOptionValues.add(key);
    return true;
  });
  
  const chipValuesRaw = Array.isArray(fieldValue)
    ? fieldValue.map((x) => String(x))
    : typeof fieldValue === 'string'
      ? fieldValue
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
      : [];

  const rowsFromEffective = chipListOptionRows(effectiveOptions);
  const valueKeys = new Set(rowsFromEffective.map((r) => r.value));
  const orphanValues = Array.from(new Set(chipValuesRaw.filter((v) => !valueKeys.has(v))));
  const orphanRows: ChipListOptionRow[] = orphanValues.map((v) => ({ value: v, label: v }));
  const displayRows: ChipListOptionRow[] = [...rowsFromEffective, ...orphanRows];

  const autocompleteOptionValues = Array.from(
    new Set([...rowsFromEffective.map((r) => r.value), ...orphanValues])
  );
  const hasFixedOptions = autocompleteOptionValues.length > 0 || !!field.dataSource;
  const chipInputDir = field.dir ?? 'ltr';

  const getOptionLabel = (option: string) => displayRows.find((r) => r.value === option)?.label ?? option;

  const dataSourceLoading = field.dataSource ? fromDataSource.loading : false;
  const dataSourceError = field.dataSource ? fromDataSource.error : null;
  const displayError = error || dataSourceError?.message;
  const displayHasError = hasError || !!dataSourceError;
  const optionsCountHint = field.dataSource ? `گزینه‌ها: ${autocompleteOptionValues.length}` : '';
  const combinedHelperText =
    displayError || field.helperText
      ? [displayError || field.helperText, optionsCountHint].filter(Boolean).join(' — ')
      : optionsCountHint;

  return (
    <Autocomplete
      key={field.id}
      id={field.id}
      multiple
      freeSolo={!hasFixedOptions}
      fullWidth
      slotProps={{
        popper: {
          sx: { zIndex: 2400 },
        },
      }}
      options={autocompleteOptionValues}
      value={chipValuesRaw}
      disabled={isDisabled || dataSourceLoading}
      isOptionEqualToValue={(a, b) => String(a) === String(b)}
      getOptionLabel={(opt) => getOptionLabel(String(opt))}
      getOptionDisabled={(option) => !!displayRows.find((r) => r.value === String(option))?.disabled}
      onChange={(_, newValue) => {
        const cleaned = newValue.map((x) => String(x).trim()).filter((x) => x.length > 0);
        handleFieldChange(field, cleaned);
      }}
      onBlur={() => handleBlur(field, chipValuesRaw)}
      onFocus={() => handleFocus(field)}
      sx={getGridWidth(field)}
      renderTags={(tagValue, getTagProps) =>
        tagValue.map((option, index) => (
          <Chip
            {...getTagProps({ index })}
            key={`${String(option)}-${index}`}
            label={getOptionLabel(String(option))}
            size={fieldSize === 'medium' ? 'medium' : 'small'}
            variant="outlined"
          />
        ))
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={<FieldLabel {...commonLabelProps} />}
          error={displayHasError}
          helperText={combinedHelperText || undefined}
          placeholder={
            field.placeholder ??
            (hasFixedOptions ? 'چند مورد را انتخاب کنید' : 'مقدار را وارد کنید؛ Enter برای افزودن')
          }
          size={fieldSize}
          variant={field.variant || 'outlined'}
          inputProps={{
            ...params.inputProps,
            dir: chipInputDir,
          }}
        />
      )}
    />
  );
}

// Format value for display
function formatValue(value: unknown, format?: FormField['format']): string {
  if (value === null || value === undefined || value === '') return '---';

  switch (format) {
    case 'number':
      return typeof value === 'number' ? value.toLocaleString('fa-IR') : String(value);
    case 'currency':
      return typeof value === 'number' ? `${value.toLocaleString('fa-IR')} ریال` : String(value);
    case 'percent':
      return typeof value === 'number' ? `${value.toLocaleString('fa-IR')}٪` : String(value);
    case 'phone':
      if (typeof value === 'string' && value.length === 11) {
        return `${value.slice(0, 4)}-${value.slice(4)}`;
      }
      return String(value);
    default:
      return String(value);
  }
}

// Main component
export function DynamicFormRenderer({
  spec,
  values = {},
  onChange,
  onBatchChange,
  onValidate,
  onFieldBlur,
  onFieldFocus,
  readonly = false,
  errors = {},
  showDescriptions = false,
  validateOnChange = false,
  validateOnBlur = true,
  showValidationStatus = false,
  disabled = false,
  loading = false,
  dataSourceBaseUrl,
  dataSourceGetAuthHeaders,
  defaultValueContext,
  valueEvaluationContext,
  renderRoleNotation,
  fileUploadBaseUrl,
  fileUploadPersonRandId,
  fileUploadBucket,
  fileUploadGetHeaders,
}: DynamicFormRendererProps) {
  const theme = useTheme();
  const prevValuesRef = useRef<Record<string, unknown>>({});
  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set());
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

  // Get all fields for dependency tracking
  const allFields = useMemo(() => (spec.sections ?? []).flatMap((s) => s.fields ?? []), [spec.sections]);

  // Resolve initial values from context for fields with defaultValueSource.type === 'context'
  const contextResolvedValues = useMemo(() => {
    const out: Record<string, unknown> = {};
    if (!defaultValueContext) return out;
    for (const field of allFields) {
      if (field.defaultValueSource?.type === 'context' && field.defaultValueSource.key) {
        const v = getByPath(defaultValueContext, field.defaultValueSource.key);
        if (v !== undefined && v !== null) out[field.id] = v;
      }
    }
    return out;
  }, [allFields, defaultValueContext]);

  // Effective values: evaluation context (بدون کلیدهای هم‌نام فیلدهای همین فرم) + مقادیر پیش‌فرض context + form `values`.
  // اگر کلیدهای `valueEvaluationContext` که نامشان با `id` فیلد یکی است همیشه merge شوند، فرم‌های توکار
  // (مثلاً آیتم آرایهٔ children) مقدار والد مثل `kind` را به‌اشتباه نشان می‌دهند وقتی `values.kind` خالی است.
  // فیلدهای واقعی فقط از `values` (و در صورت تعریف، defaultValueSource) می‌آیند؛ بقیهٔ context برای paramMap و وابستگی‌هاست.
  const effectiveValues = useMemo(() => {
    const fieldIds = new Set(allFields.map((f) => f.id));
    const base: Record<string, unknown> = { ...contextResolvedValues };
    for (const [k, v] of Object.entries(valueEvaluationContext ?? {})) {
      if (!fieldIds.has(k)) base[k] = v;
    }
    for (const [k, v] of Object.entries(values ?? {})) {
      if (v !== undefined) base[k] = v;
    }
    return base;
  }, [allFields, valueEvaluationContext, contextResolvedValues, values]);

  // Merge form settings with props
  const formSettings = useMemo(() => ({
    validateOnChange: spec.settings?.validateOnChange ?? validateOnChange,
    validateOnBlur: spec.settings?.validateOnBlur ?? validateOnBlur,
    showRequiredIndicator: spec.settings?.showRequiredIndicator ?? true,
    requiredIndicator: spec.settings?.requiredIndicator ?? '*',
    dir: spec.settings?.dir ?? 'rtl',
    size: spec.settings?.size ?? 'medium',
  }), [spec.settings, validateOnChange, validateOnBlur]);

  // Initialize default values
  useEffect(() => {
    const defaults: Record<string, unknown> = {};
    let hasDefaults = false;

    for (const field of allFields) {
      if (field.defaultValueSource) continue; // filled from context or API
      if (field.defaultValue !== undefined && values[field.id] === undefined) {
        defaults[field.id] = field.defaultValue;
        hasDefaults = true;
      }
    }

    if (hasDefaults && onBatchChange) {
      onBatchChange(defaults);
    } else if (hasDefaults && onChange) {
      Object.entries(defaults).forEach(([id, value]) => onChange(id, value));
    }
  }, []);

  // Fetch initial values from API for fields with defaultValueSource.type === 'api'
  useEffect(() => {
    const apiFields = allFields.filter((f) => isDefaultValueSourceApi(f.defaultValueSource));
    if (apiFields.length === 0 || !onBatchChange) return;

    let cancelled = false;
    const baseUrl = dataSourceBaseUrl ?? '';
    const getAuthHeaders = dataSourceGetAuthHeaders;

    Promise.all(
      apiFields.map(async (field) => {
        const rawSource = field.defaultValueSource;
        if (!isDefaultValueSourceApi(rawSource) || !rawSource.endpoint) return [field.id, undefined] as const;
        const src = rawSource;
        try {
          const resolvedParams = resolveDataSourceParams(src.params ?? {}, effectiveValues);
          const raw = await fetchDataSource<unknown>(src.endpoint, resolvedParams, {
            baseUrl,
            getAuthHeaders,
            method: src.method ?? 'GET',
          });
          const value = src.responsePath ? getByPath(raw, src.responsePath) : raw;
          return [field.id, value] as const;
        } catch {
          return [field.id, undefined] as const;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const patch = Object.fromEntries(results.filter(([, v]) => v !== undefined));
      if (Object.keys(patch).length > 0) onBatchChange(patch);
    });

    return () => {
      cancelled = true;
    };
  }, [allFields, onBatchChange, dataSourceBaseUrl, dataSourceGetAuthHeaders]);

  // Get field value with fallback (includes context-resolved for defaultValueSource.context)
  const getValue = useCallback((fieldId: string) => {
    return effectiveValues[fieldId];
  }, [effectiveValues]);

  // Get equipment value (supports dynamic column ids and legacy neededCount/count)
  const getEquipmentValue = useCallback(
    (fieldId: string, colId: string): number => {
      const eqValue = effectiveValues[fieldId] as Record<string, unknown> | undefined;
      if (!eqValue || typeof eqValue !== 'object') return 0;
      const raw = eqValue[colId] ?? (colId === 'needed' ? eqValue.neededCount : colId === 'existing' ? eqValue.count : undefined);
      const n = typeof raw === 'number' ? raw : raw != null && raw !== '' ? Number(raw) : 0;
      return Number.isNaN(n) ? 0 : n;
    },
    [effectiveValues]
  );

  // Handle field change
  const handleChange = useCallback(
    (fieldId: string, value: unknown) => {
      if ((onChange || onBatchChange) && !readonly && !disabled) {
        onChange?.(fieldId, value);
      }
    },
    [onChange, onBatchChange, readonly, disabled]
  );

  // Build validation rules for a field
  const buildValidationRules = useCallback((field: FormField, state: { required: boolean; min?: number; max?: number; validation?: ValidationRule[] }): ValidationRule[] => {
    const rules: ValidationRule[] = [];

    // Required validation
    if (state.required) {
      rules.push({ type: 'required' });
    }

    // State-level validation rules (from dependencies)
    if (state.validation) {
      rules.push(...state.validation);
    } else {
      // Field-level: تک‌قانون از spec (مثل type: 'phone', type: 'postalCode')
      if (field.validation?.type) {
        rules.push({ type: field.validation.type as import('./validation').ValidationType, message: field.validation.message });
      }
      // Field-level validation rules (array)
      if (field.validation?.rules) {
        rules.push(...field.validation.rules);
      }
    }

    // Legacy pattern validation
    if (field.validation?.pattern) {
      rules.push({
        type: 'pattern',
        value: field.validation.pattern,
        message: field.validation.message,
      });
    }

    // Min/max for strings (length)
    if (field.minLength !== undefined) {
      rules.push({ type: 'minLength', value: field.minLength });
    }
    if (field.maxLength !== undefined) {
      rules.push({ type: 'maxLength', value: field.maxLength });
    }

    // Min/max for numbers
    if (state.min !== undefined) {
      rules.push({ type: 'min', value: state.min });
    }
    if (state.max !== undefined) {
      rules.push({ type: 'max', value: state.max });
    }

    return rules;
  }, []);

  // Validate a single field
  const validateSingleField = useCallback(
    (field: FormField, value: unknown): string | null => {
      // Check conditional validation
      if (field.validateWhen && !evaluateConditionGroupFn(field.validateWhen, effectiveValues)) {
        return null;
      }

      const state = applyDependencies(field.id, field.dependencies, {
        visible: !field.hidden,
        enabled: !field.disabled && !field.readonly,
        required: field.required,
        min: resolveNumericReference(field.min, effectiveValues),
        max: resolveNumericReference(field.max, effectiveValues),
        options: field.options?.map((o) => (typeof o === 'string' ? o : o.value)),
        validation: field.validation?.rules,
      }, effectiveValues);

      if (!state.visible) return null;

      const rules = buildValidationRules(field, state);
      return validateField(rules, value, effectiveValues);
    },
    [effectiveValues, buildValidationRules]
  );

  // Check for value changes triggered by dependencies
  // فقط وقتی اعمال کن که مقدار واقعاً عوض شده (با مقایسهٔ پایدار) تا از حلقهٔ بی‌نهایت جلوگیری شود
  useEffect(() => {
    const changes: Record<string, unknown> = {};

    for (const field of allFields) {
      if (!field.dependencies) continue;

      const { shouldChange, newValue } = shouldTriggerValueChange(
        field.id,
        field.dependencies,
        effectiveValues[field.id],
        effectiveValues
      );

      if (shouldChange) {
        changes[field.id] = newValue;
      }
    }

    const safeSerialize = (v: unknown) => {
      try {
        return JSON.stringify(v);
      } catch {
        return String(v);
      }
    };
    const actuallyDifferent = Object.fromEntries(
      Object.entries(changes).filter(([id, v]) => safeSerialize(effectiveValues[id]) !== safeSerialize(v))
    );

    if (Object.keys(actuallyDifferent).length > 0) {
      if (onBatchChange) {
        onBatchChange(actuallyDifferent);
      } else if (onChange) {
        Object.entries(actuallyDifferent).forEach(([id, value]) => onChange(id, value));
      }
    }

    prevValuesRef.current = effectiveValues;
  }, [effectiveValues, allFields, onChange, onBatchChange]);

  // Handle blur for validation
  const handleBlur = useCallback((field: FormField, value: unknown) => {
    setTouchedFields((prev) => new Set(prev).add(field.id));
    onFieldBlur?.(field.id, value);

    if (formSettings.validateOnBlur && onValidate) {
      const fieldError = validateSingleField(field, value);
      if (fieldError) {
        onValidate({ ...errors, [field.id]: fieldError });
      } else if (errors[field.id]) {
        const { [field.id]: _, ...rest } = errors;
        onValidate(rest);
      }
    }
  }, [formSettings.validateOnBlur, onValidate, validateSingleField, errors, onFieldBlur]);

  // Handle focus
  const handleFocus = useCallback((field: FormField) => {
    onFieldFocus?.(field.id);
  }, [onFieldFocus]);

  // Handle change with optional validation
  const handleFieldChange = useCallback((field: FormField, value: unknown) => {
    handleChange(field.id, value);

    if (formSettings.validateOnChange && onValidate) {
      // Use setTimeout to ensure the new value is in state
      setTimeout(() => {
        const fieldError = validateSingleField(field, value);
        if (fieldError) {
          onValidate({ ...errors, [field.id]: fieldError });
        } else if (errors[field.id]) {
          const { [field.id]: _, ...rest } = errors;
          onValidate(rest);
        }
      }, 0);
    }
  }, [handleChange, formSettings.validateOnChange, onValidate, validateSingleField, errors]);

  // Toggle password visibility
  const togglePasswordVisibility = useCallback((fieldId: string) => {
    setShowPasswords((prev) => ({ ...prev, [fieldId]: !prev[fieldId] }));
  }, []);

  // Calculate grid width based on field.width
  const getGridWidth = useCallback((field: FormField) => {
    switch (field.width) {
      // از span ثابت استفاده نکن؛ در گرید تک‌ستونه باعث ایجاد ستون‌های ضمنی و چیدمان کنار هم می‌شود
      case 'full': return { gridColumn: '1 / -1' };
      case 'half': return { gridColumn: { xs: 'span 3', sm: 'span 2' } };
      case 'third': return { gridColumn: { xs: 'span 3', md: 'span 1' } };
      case 'quarter': return { gridColumn: { xs: 'span 3', sm: 'span 2', lg: 'span 1' } };
      default: return {};
    }
  }, []);

  // Get effective options (may be modified by dependencies)
  const getEffectiveOptions = useCallback((field: FormField, state: { options?: string[] | { value: string; label: string; disabled?: boolean }[] }) => {
    if (state.options) {
      // If state.options is already the full object array, use it directly
      if (state.options.length > 0 && typeof state.options[0] === 'object') {
        return state.options;
      }
      // Otherwise map string options to find original objects
      return (state.options as string[]).map((v) => {
        const original = field.options?.find((o) => (typeof o === 'string' ? o : o.value) === v);
        return original || v;
      });
    }
    return field.options || [];
  }, []);

  // Render a single field
  const renderField = (field: FormField) => {
    // Apply dependencies to get field state
    const state = applyDependencies(field.id, field.dependencies, {
      visible: !field.hidden,
      enabled: !field.disabled && !field.readonly,
      required: field.required,
      min: resolveNumericReference(field.min, effectiveValues),
      max: resolveNumericReference(field.max, effectiveValues),
      options: field.options?.map((o) => (typeof o === 'string' ? o : o.value)),
    }, effectiveValues);

    // Don't render if not visible
    if (!state.visible) return null;

    const fieldValue = getValue(field.id);
    const isDisabled = readonly || disabled || loading || field.readonly || !state.enabled;
    const isRequired = state.required;
    const error = errors[field.id];
    const isTouched = touchedFields.has(field.id);
    const effectiveOptions = getEffectiveOptions(field, state);
    const fieldSize = field.size || formSettings.size;
    const hasError = !!error;
    const isValid = isTouched && !isEmpty(fieldValue) && !hasError;

    // Common props for all fields
    const commonLabelProps = {
      label: field.label,
      required: isRequired && formSettings.showRequiredIndicator,
      description: showDescriptions ? field.description : undefined,
      showStatus: showValidationStatus && isTouched,
      hasError,
      isValid,
    };

    // حداکثر طول از validation نوع فیلد (کد پستی ۱۰، تلفن ۱۱، ...) تا کاربر نتواند بیشتر تایپ کند
    const effectiveMaxLength =
      field.maxLength ??
      (field.validation?.type === 'postalCode' ? 10 : undefined) ??
      (field.validation?.type === 'phone' ? 11 : undefined) ??
      (field.validation?.type === 'nationalCode' ? 10 : undefined) ??
      (field.validation?.type === 'mobile' ? 11 : undefined);

    // راست‌چین کردن متن داخل فیلد در حالت RTL (فارسی). وقتی field.dir نباشد، از جهت فرم استفاده می‌کنیم تا متن فارسی راست‌به‌چپ نمایش داده شود.
    const isColorInput = field.inputType === 'color';
    const inputDir = isColorInput ? 'ltr' : field.dir ?? (formSettings.dir === 'rtl' ? 'rtl' : 'ltr');
    const inputTextAlign = isColorInput ? 'left' : field.dir === 'ltr' ? 'left' : (formSettings.dir === 'rtl' ? 'right' : 'left');
    const textFieldNativeType =
      isColorInput ? 'color' : field.type === 'search' ? 'search' : 'text';

    switch (field.type) {
      case 'text':
      case 'email':
      case 'tel':
      case 'url':
      case 'search':
        return (
          <TextField
            key={field.id}
            id={field.id}
            name={field.id}
            label={<FieldLabel {...commonLabelProps} />}
            type={textFieldNativeType}
            value={fieldValue ?? ''}
            onChange={(e) => handleFieldChange(field, e.target.value)}
            onBlur={() => handleBlur(field, fieldValue)}
            onFocus={() => handleFocus(field)}
            disabled={isDisabled}
            error={hasError}
            helperText={error || field.helperText}
            placeholder={isColorInput ? undefined : field.placeholder}
            size={fieldSize}
            variant={field.variant || 'outlined'}
            autoComplete={isColorInput ? 'off' : field.autoComplete}
            autoFocus={field.autoFocus}
            inputProps={{
              inputMode: isColorInput ? undefined : field.inputMode,
              maxLength: isColorInput ? undefined : effectiveMaxLength ?? field.maxLength,
              minLength: isColorInput ? undefined : field.minLength,
              dir: inputDir,
              style: isColorInput ? { minHeight: 40 } : { textAlign: inputTextAlign },
            }}
            InputProps={{
              startAdornment: field.prefix && !isColorInput ? (
                <InputAdornment position="start">{field.prefix}</InputAdornment>
              ) : undefined,
              endAdornment: field.suffix && !isColorInput ? (
                <InputAdornment position="end">{field.suffix}</InputAdornment>
              ) : undefined,
            }}
            fullWidth
            sx={[
              getGridWidth(field),
              isColorInput
                ? {
                    maxWidth: 220,
                    '& .MuiInputBase-input': { cursor: 'pointer', py: 1 },
                  }
                : { '& .MuiInputBase-input': { textAlign: inputTextAlign } },
            ]}
          />
        );

      case 'password':
        return (
          <TextField
            key={field.id}
            id={field.id}
            name={field.id}
            label={<FieldLabel {...commonLabelProps} />}
            type={showPasswords[field.id] ? 'text' : 'password'}
            value={fieldValue ?? ''}
            onChange={(e) => handleFieldChange(field, e.target.value)}
            onBlur={() => handleBlur(field, fieldValue)}
            onFocus={() => handleFocus(field)}
            disabled={isDisabled}
            error={hasError}
            helperText={error || field.helperText}
            placeholder={field.placeholder}
            size={fieldSize}
            variant={field.variant || 'outlined'}
            autoComplete={field.autoComplete || 'current-password'}
            inputProps={{
              maxLength: field.maxLength,
              dir: 'ltr',
            }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => togglePasswordVisibility(field.id)}
                    edge="end"
                    size="small"
                    disabled={isDisabled}
                  >
                    {showPasswords[field.id] ? <VisibilityOffIcon /> : <VisibilityIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            fullWidth
            sx={getGridWidth(field)}
          />
        );

      case 'number':
        return (
          <TextField
            key={field.id}
            id={field.id}
            name={field.id}
            label={<FieldLabel {...commonLabelProps} />}
            type="number"
            value={fieldValue ?? ''}
            onChange={(e) => handleFieldChange(field, e.target.value ? Number(e.target.value) : '')}
            onBlur={() => handleBlur(field, fieldValue)}
            onFocus={() => handleFocus(field)}
            disabled={isDisabled}
            error={hasError}
            helperText={error || field.helperText}
            placeholder={field.placeholder}
            size={fieldSize}
            variant={field.variant || 'outlined'}
            inputProps={{
              min: state.min,
              max: state.max,
              step: field.step ?? 1,
              dir: field.dir || 'ltr',
              inputMode: 'numeric',
              style: { textAlign: inputTextAlign },
            }}
            InputProps={{
              startAdornment: field.prefix ? (
                <InputAdornment position="start">{field.prefix}</InputAdornment>
              ) : undefined,
              endAdornment: field.suffix ? (
                <InputAdornment position="end">{field.suffix}</InputAdornment>
              ) : undefined,
            }}
            fullWidth
            sx={[getGridWidth(field), { '& .MuiInputBase-input': { textAlign: inputTextAlign } }]}
          />
        );

      case 'date':
        return (
          <Box key={field.id} sx={getGridWidth(field)}>
            <DateField
              id={field.id}
              name={field.id}
              label={
                isRequired && formSettings.showRequiredIndicator
                  ? `${field.label} ${formSettings.requiredIndicator ?? '*'}`
                  : field.label
              }
              value={String(fieldValue ?? '')}
              onChange={(v) => handleFieldChange(field, v)}
              onBlur={() => handleBlur(field, fieldValue)}
              error={error}
              helperText={field.helperText}
              fullWidth
              required={isRequired}
              disabled={isDisabled}
              calendar={field.calendar ?? 'shamsi'}
              shamsiYearMin={field.shamsiYearMin}
              shamsiYearMax={field.shamsiYearMax}
              size={fieldSize === 'medium' ? 'medium' : 'small'}
            />
          </Box>
        );

      case 'file':
        return (
          <DynamicFormFileField
            key={field.id}
            field={field}
            fieldValue={fieldValue}
            isDisabled={isDisabled}
            hasError={hasError}
            error={error}
            commonLabelProps={commonLabelProps}
            FieldLabel={FieldLabel}
            getGridWidth={getGridWidth}
            handleFieldChange={handleFieldChange}
            handleBlur={handleBlur}
            fileUploadBaseUrl={fileUploadBaseUrl}
            fileUploadPersonRandId={fileUploadPersonRandId}
            fileUploadBucket={fileUploadBucket}
            fileUploadGetHeaders={fileUploadGetHeaders}
          />
        );

      case 'textarea':
        return (
          <TextField
            key={field.id}
            id={field.id}
            name={field.id}
            label={<FieldLabel {...commonLabelProps} />}
            multiline
            rows={field.rows || 3}
            maxRows={field.maxRows}
            value={fieldValue ?? ''}
            onChange={(e) => handleFieldChange(field, e.target.value)}
            onBlur={() => handleBlur(field, fieldValue)}
            onFocus={() => handleFocus(field)}
            disabled={isDisabled}
            error={hasError}
            helperText={error || field.helperText || (field.maxLength ? `${String(fieldValue || '').length}/${field.maxLength}` : undefined)}
            placeholder={field.placeholder}
            size={fieldSize}
            variant={field.variant || 'outlined'}
            inputProps={{
              maxLength: field.maxLength,
              dir: inputDir,
              style: { textAlign: inputTextAlign },
            }}
            fullWidth
            sx={[{ ...getGridWidth(field), gridColumn: field.width === 'full' ? '1 / -1' : { xs: 'span 3', sm: 'span 2' } }, { '& .MuiInputBase-input': { textAlign: inputTextAlign } }]}
          />
        );

      case 'chipList': {
        return (
          <ChipListFieldWithDataSource
            field={field}
            formValues={effectiveValues}
            effectiveOptions={effectiveOptions}
            dataSourceBaseUrl={dataSourceBaseUrl}
            dataSourceGetAuthHeaders={dataSourceGetAuthHeaders}
            commonLabelProps={commonLabelProps}
            getGridWidth={getGridWidth}
            handleFieldChange={handleFieldChange}
            handleBlur={handleBlur}
            handleFocus={handleFocus}
            fieldValue={fieldValue}
            isDisabled={isDisabled}
            hasError={hasError}
            error={error}
            fieldSize={fieldSize}
          />
        );
      }

      case 'select': {
        return (
          <SelectFieldWithDataSource
            field={field}
            formValues={effectiveValues}
            effectiveOptions={effectiveOptions}
            dataSourceBaseUrl={dataSourceBaseUrl}
            dataSourceGetAuthHeaders={dataSourceGetAuthHeaders}
            commonLabelProps={commonLabelProps}
            getGridWidth={getGridWidth}
            handleFieldChange={handleFieldChange}
            handleBlur={handleBlur}
            handleFocus={handleFocus}
            fieldValue={fieldValue}
            isDisabled={isDisabled}
            hasError={hasError}
            error={error}
            fieldSize={fieldSize}
          />
        );
      }

      case 'radio':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <Typography variant="body2" color={hasError ? 'error' : 'text.secondary'} sx={{ mb: 1 }}>
              <FieldLabel {...commonLabelProps} />
            </Typography>
            <RadioGroup
              row={field.layout === 'horizontal'}
              value={fieldValue ?? ''}
              onChange={(e) => handleFieldChange(field, e.target.value)}
              sx={{ gap: field.layout === 'horizontal' ? 2 : 0 }}
            >
              {effectiveOptions.map((opt) => {
                const optValue = typeof opt === 'string' ? opt : opt.value;
                const optLabel = typeof opt === 'string' ? opt : opt.label;
                const optDisabled = typeof opt === 'object' && 'disabled' in opt && opt.disabled;
                return (
                  <FormControlLabel
                    key={optValue}
                    value={optValue}
                    control={<Radio size={fieldSize} color={field.color || 'primary'} />}
                    label={optLabel}
                    disabled={optDisabled}
                    sx={{ m: 0 }}
                  />
                );
              })}
            </RadioGroup>
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'checkbox':
      case 'boolean':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(fieldValue)}
                  onChange={(e) => handleFieldChange(field, e.target.checked)}
                  onBlur={() => handleBlur(field, fieldValue)}
                  size={fieldSize}
                  color={field.color || 'primary'}
                />
              }
              label={<FieldLabel {...commonLabelProps} />}
            />
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'switch':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(fieldValue)}
                  onChange={(e) => handleFieldChange(field, e.target.checked)}
                  onBlur={() => handleBlur(field, fieldValue)}
                  size={fieldSize}
                  color={field.color || 'primary'}
                />
              }
              label={<FieldLabel {...commonLabelProps} />}
            />
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'checkbox-group':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <Typography variant="body2" color={hasError ? 'error' : 'text.secondary'} sx={{ mb: 1 }}>
              <FieldLabel {...commonLabelProps} />
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, flexDirection: field.layout === 'vertical' ? 'column' : 'row' }}>
              {effectiveOptions.map((opt) => {
                const optValue = typeof opt === 'string' ? opt : opt.value;
                const optLabel = typeof opt === 'string' ? opt : opt.label;
                const optDisabled = typeof opt === 'object' && 'disabled' in opt && opt.disabled;
                const currentValues = Array.isArray(fieldValue) ? fieldValue : [];
                const isChecked = currentValues.includes(optValue);

                return (
                  <FormControlLabel
                    key={optValue}
                    control={
                      <Checkbox
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            handleFieldChange(field, [...currentValues, optValue]);
                          } else {
                            handleFieldChange(field, currentValues.filter((v: unknown) => v !== optValue));
                          }
                        }}
                        size={fieldSize}
                        color={field.color || 'primary'}
                      />
                    }
                    label={optLabel}
                    disabled={optDisabled}
                    sx={{ m: 0 }}
                  />
                );
              })}
            </Box>
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'chips':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <Typography variant="body2" color={hasError ? 'error' : 'text.secondary'} sx={{ mb: 1 }}>
              <FieldLabel {...commonLabelProps} />
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {effectiveOptions.map((opt) => {
                const optValue = typeof opt === 'string' ? opt : opt.value;
                const optLabel = typeof opt === 'string' ? opt : opt.label;
                const optDisabled = typeof opt === 'object' && 'disabled' in opt && opt.disabled;
                const currentValues = Array.isArray(fieldValue) ? fieldValue : [];
                const isSelected = currentValues.includes(optValue);

                return (
                  <Chip
                    key={optValue}
                    label={optLabel}
                    onClick={() => {
                      if (isDisabled || optDisabled) return;
                      if (isSelected) {
                        handleFieldChange(field, currentValues.filter((v: unknown) => v !== optValue));
                      } else {
                        handleFieldChange(field, [...currentValues, optValue]);
                      }
                    }}
                    color={isSelected ? (field.color || 'primary') : 'default'}
                    variant={isSelected ? 'filled' : 'outlined'}
                    disabled={optDisabled}
                    size={fieldSize}
                    sx={{ cursor: isDisabled || optDisabled ? 'default' : 'pointer' }}
                  />
                );
              })}
            </Box>
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'slider':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={{ ...getGridWidth(field), width: '100%' }}>
            <Typography variant="body2" color={hasError ? 'error' : 'text.secondary'} sx={{ mb: 2 }} gutterBottom>
              <FieldLabel {...commonLabelProps} />
            </Typography>
            <Box sx={{ px: 1 }}>
              <Slider
                value={typeof fieldValue === 'number' ? fieldValue : (state.min ?? 0)}
                onChange={(_, newValue) => handleFieldChange(field, newValue)}
                onBlur={() => handleBlur(field, fieldValue)}
                min={state.min ?? 0}
                max={state.max ?? 100}
                step={field.step ?? 1}
                marks={field.marks}
                track={field.track}
                valueLabelDisplay="auto"
                color={field.color || 'primary'}
                size={fieldSize}
                disabled={isDisabled}
              />
            </Box>
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'rating':
        return (
          <FormControl key={field.id} id={field.id} error={hasError} disabled={isDisabled} sx={getGridWidth(field)}>
            <Typography variant="body2" color={hasError ? 'error' : 'text.secondary'} sx={{ mb: 1 }}>
              <FieldLabel {...commonLabelProps} />
            </Typography>
            <Rating
              value={typeof fieldValue === 'number' ? fieldValue : 0}
              onChange={(_, newValue) => handleFieldChange(field, newValue)}
              max={state.max ?? 5}
              precision={field.precision ?? 1}
              size={fieldSize}
              disabled={isDisabled}
            />
            {(hasError || field.helperText) && <FormHelperText>{error || field.helperText}</FormHelperText>}
          </FormControl>
        );

      case 'display':
      case 'readonly':
        return (
          <Box key={field.id} sx={getGridWidth(field)}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              {field.label}
            </Typography>
            <Typography variant="body1" fontWeight={500}>
              {formatValue(fieldValue, field.format)}
            </Typography>
          </Box>
        );

      case 'alert':
        return (
          <Alert
            key={field.id}
            severity={field.color as 'info' | 'warning' | 'error' | 'success' || 'info'}
            sx={{ ...getGridWidth(field), gridColumn: '1 / -1' }}
          >
            {field.label}
            {field.description && (
              <Typography variant="body2">{field.description}</Typography>
            )}
          </Alert>
        );

      case 'divider':
        return (
          <Box key={field.id} sx={{ gridColumn: '1 / -1', my: 2 }}>
            {field.label && (
              <Typography variant="subtitle2" color="text.secondary">
                {field.label}
              </Typography>
            )}
          </Box>
        );

      case 'equipment_row':
        return null; // Handled in equipment_table section

      case 'roleNotation': {
        const rnProps: RoleNotationRendererProps = {
          value: String(fieldValue ?? ''),
          onChange: (v) => handleFieldChange(field, v),
          disabled: isDisabled,
          skipOrganPath: Boolean(field.meta?.skipOrganPath),
        };
        return (
          <Box key={field.id} sx={{ ...getGridWidth(field), gridColumn: field.width === 'full' ? '1 / -1' : undefined }}>
            <Box sx={{ mb: 1 }}>
              <FieldLabel {...commonLabelProps} />
            </Box>
            {renderRoleNotation ? (
              renderRoleNotation(rnProps)
            ) : (
              <Alert severity="info">
                فیلد نوتیشن نقش نیاز به رندر سفارشی دارد؛ در میزبان prop «renderRoleNotation» را به DynamicFormRenderer
                بدهید.
              </Alert>
            )}
            {(hasError || field.helperText) && (
              <FormHelperText error={hasError}>{error || field.helperText}</FormHelperText>
            )}
          </Box>
        );
      }

      default:
        return (
          <TextField
            key={field.id}
            id={field.id}
            name={field.id}
            label={<FieldLabel {...commonLabelProps} />}
            value={fieldValue ?? ''}
            onChange={(e) => handleFieldChange(field, e.target.value)}
            onBlur={() => handleBlur(field, fieldValue)}
            onFocus={() => handleFocus(field)}
            disabled={isDisabled}
            error={hasError}
            helperText={error || field.helperText}
            size={fieldSize}
            fullWidth
            sx={getGridWidth(field)}
          />
        );
    }
  };

  // Render equipment table section (dynamic columns from tableColumns or legacy 3 columns)
  const renderEquipmentTable = (section: FormSection) => {
    const columns = section.tableColumns && section.tableColumns.length > 0
      ? (section.tableColumns as TableColumnConfig[])
      : [
        { id: 'label', type: 'label', label: 'تجهیز', align: 'right', width: '50%' },
        { id: 'needed', type: 'number', label: 'نیاز', align: 'center', width: '25%', min: 0, max: 200 },
        { id: 'existing', type: 'number', label: 'موجود', align: 'center', width: '25%', min: 0, dependsOn: 'needed' },
      ] as TableColumnConfig[];
    const align = (col: { align?: string }) => (col.align as 'left' | 'center' | 'right') || 'center';

    return (
      <Box key={section.id} sx={{ mb: 4 }}>
        <SectionHeader title={section.title} subtitle={section.subtitle} description={section.description} />

        {/* Desktop Table */}
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{ '& .MuiTable-root': { tableLayout: 'fixed' } }}
          >
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}>
                  {columns.map((col) => (
                    <TableCell key={col.id} align={align(col)} sx={{ fontWeight: 600, width: col.width }}>
                      {col.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {section.fields.map((field) => {
                  const maxCount = field.validation?.max ?? (typeof field.max === 'number' ? field.max : 200);
                  const error = errors[field.id];
                  const hasError: boolean = !!(error != null && error !== '');

                  return (
                    <TableRow key={field.id} sx={{ '&:last-child td': { borderBottom: 0 } }}>
                      {columns.map((col) => {
                        if (col.type === 'label') {
                          return (
                            <TableCell key={col.id} sx={{ textAlign: 'right', pr: 3, fontWeight: 500 }}>
                              {field.label}
                              {field.description && (
                                <Tooltip title={field.description} arrow>
                                  <InfoIcon sx={{ fontSize: 14, ml: 0.5, color: 'text.secondary', verticalAlign: 'middle' }} />
                                </Tooltip>
                              )}
                            </TableCell>
                          );
                        }
                        const cellValue = getEquipmentValue(field.id, col.id);
                        const depCol = col.dependsOn ? columns.find((c) => c.id === col.dependsOn) : null;
                        const maxVal = depCol ? getEquipmentValue(field.id, depCol.id) : (col.max ?? maxCount);
                        const isDisabled = readonly || disabled || (depCol && getEquipmentValue(field.id, depCol.id) === 0);

                        return (
                          <TableCell key={col.id} align={align(col)}>
                            {readonly || disabled ? (
                              <Typography variant="body2" sx={{ textAlign: 'center' }}>
                                {cellValue.toLocaleString('fa-IR')}
                              </Typography>
                            ) : (
                              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                                <NumberInput
                                  value={cellValue}
                                  onChange={(val) => {
                                    const eqValue = (effectiveValues[field.id] as Record<string, unknown>) || {};
                                    handleChange(field.id, { ...eqValue, [col.id]: val });
                                  }}
                                  min={col.min ?? 0}
                                  max={maxVal}
                                  disabled={isDisabled ?? undefined}
                                  error={hasError}
                                />
                              </Box>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>

        {/* Mobile Cards */}
        <Box sx={{ display: { xs: 'flex', sm: 'none' }, flexDirection: 'column', gap: 2 }}>
          {section.fields.map((field) => {
            const maxCount = field.validation?.max ?? (typeof field.max === 'number' ? field.max : 200);
            const fieldError = errors[field.id];
            const hasError: boolean = !!(fieldError != null && fieldError !== '');
            const numberCols = columns.filter((c) => c.type !== 'label');

            return (
              <Paper
                key={field.id}
                variant="outlined"
                sx={{
                  p: 2,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
                  borderColor: fieldError ? 'error.main' : 'divider',
                }}
              >
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2 }}>
                  {field.label}
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${numberCols.length}, 1fr)`, gap: 2 }}>
                  {numberCols.map((col) => {
                    const depCol = col.dependsOn ? columns.find((c) => c.id === col.dependsOn) : null;
                    const maxVal = depCol ? getEquipmentValue(field.id, depCol.id) : (col.max ?? maxCount);
                    const isDisabled = readonly || disabled || (depCol && getEquipmentValue(field.id, depCol.id) === 0);
                    const cellValue = getEquipmentValue(field.id, col.id);
                    return (
                      <Box key={col.id}>
                        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                          {col.label}
                        </Typography>
                        {readonly || disabled ? (
                          <Typography variant="body2">{cellValue.toLocaleString('fa-IR')}</Typography>
                        ) : (
                          <NumberInput
                            value={cellValue}
                            onChange={(val) => {
                              const eqValue = (effectiveValues[field.id] as Record<string, unknown>) || {};
                              handleChange(field.id, { ...eqValue, [col.id]: val });
                            }}
                            min={col.min ?? 0}
                            max={maxVal}
                            disabled={isDisabled ?? undefined}
                            error={hasError}
                          />
                        )}
                      </Box>
                    );
                  })}
                </Box>
                {fieldError && (
                  <Typography variant="caption" color="error" sx={{ mt: 1, display: 'block' }}>
                    {fieldError}
                  </Typography>
                )}
              </Paper>
            );
          })}
        </Box>
      </Box>
    );
  };

  // Render space_table section (table with tableColumns + rows, editable by column type, aggregation row)
  const renderSpaceTable = (section: FormSection) => {
    const columns = section.tableColumns ?? [];
    const sectionRows = section.rows ?? [];
    const aggregations = section.aggregations ?? [];
    const align = (col: TableColumnConfig) => (col.align as 'left' | 'center' | 'right') || 'right';
    const cellKey = (rowId: string, colId: string) => `${section.id}.${rowId}.${colId}`;

    if (columns.length === 0 && sectionRows.length === 0) {
      return (
        <Box key={section.id} sx={{ mb: 4 }}>
          <SectionHeader title={section.title} subtitle={section.subtitle} description={section.description} />
          <Typography variant="body2" color="text.secondary">بدون ستون و ردیف</Typography>
        </Box>
      );
    }

    const isCellDisabled = readonly || disabled || loading;

    return (
      <Box key={section.id} sx={{ mb: 4 }}>
        <SectionHeader title={section.title} subtitle={section.subtitle} description={section.description} />
        <TableContainer component={Paper} variant="outlined" sx={{ '& .MuiTable-root': { tableLayout: 'fixed' } }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}>
                {columns.map((col) => (
                  <TableCell key={col.id} align={align(col)} sx={{ fontWeight: 600 }}>
                    {col.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {sectionRows.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((col) => {
                    const key = cellKey(row.id, col.id);
                    const rawValue = getValue(key);
                    const cellValue = rawValue !== undefined && rawValue !== null && rawValue !== ''
                      ? rawValue
                      : (row.defaults && col.id in row.defaults ? row.defaults[col.id] : undefined);
                    const colType = (col.type ?? 'number') as string;

                    if (colType === 'label') {
                      return (
                        <TableCell key={col.id} align={align(col)}>
                          <Typography variant="body2">{row.label ?? row.id}</Typography>
                        </TableCell>
                      );
                    }
                    if (colType === 'select') {
                      const options = col.options ?? [];
                      const value = cellValue != null ? String(cellValue) : '';
                      const tableOptionValues = options.map((o) => String(o.value));
                      const safeTableSelectValue = tableOptionValues.includes(value) ? value : '';
                      return (
                        <TableCell key={col.id} align={align(col)} sx={{ py: 0.5 }}>
                          {isCellDisabled ? (
                            <Typography variant="body2">{(options.find((o) => String(o.value) === value)?.label ?? value) || '—'}</Typography>
                          ) : (
                            <Select
                              size="small"
                              fullWidth
                              value={safeTableSelectValue}
                              onChange={(e) => handleChange(key, e.target.value)}
                              displayEmpty
                              sx={{ minWidth: 80, '& .MuiSelect-select': { py: 0.75 } }}
                            >
                              <MenuItem value="">—</MenuItem>
                              {options.map((opt) => (
                                <MenuItem key={String(opt.value)} value={String(opt.value)}>
                                  {opt.label}
                                </MenuItem>
                              ))}
                            </Select>
                          )}
                        </TableCell>
                      );
                    }
                    // number or text
                    const numValue = typeof cellValue === 'number' ? cellValue : (typeof cellValue === 'string' ? parseFloat(cellValue) : 0) || 0;
                    const min = col.min ?? 0;
                    const max = col.max ?? 99999;
                    return (
                      <TableCell key={col.id} align={align(col)} sx={{ py: 0.5 }}>
                        {isCellDisabled ? (
                          <Typography variant="body2">{typeof cellValue === 'number' || (typeof cellValue === 'string' && /^\d+$/.test(cellValue)) ? Number(cellValue).toLocaleString('fa-IR') : String(cellValue ?? '—')}</Typography>
                        ) : colType === 'number' && col.showButtons !== false ? (
                          <Box sx={{ display: 'inline-flex' }}>
                            <NumberInput
                              value={numValue}
                              onChange={(val) => handleChange(key, val)}
                              min={min}
                              max={max}
                              disabled={isCellDisabled}
                              size="small"
                            />
                          </Box>
                        ) : (
                          <TextField
                            size="small"
                            type="number"
                            value={numValue}
                            onChange={(e) => {
                              const v = e.target.value === '' ? undefined : (parseFloat(e.target.value) || 0);
                              handleChange(key, v);
                            }}
                            inputProps={{ min, max, step: col.step ?? 1 }}
                            sx={{ width: 72, '& .MuiInputBase-input': { textAlign: 'center' } }}
                          />
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
            {aggregations.length > 0 && (
              <TableFooter>
                <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)', fontWeight: 700 }}>
                  {columns.map((col, colIdx) => {
                    const agg = aggregations.find((a) => a.column === col.id && a.op === 'sum');
                    if (colIdx === 0) {
                      return (
                        <TableCell key={col.id} align={align(col)} sx={{ fontWeight: 700 }}>
                          {agg?.title ?? 'جمع'}
                        </TableCell>
                      );
                    }
                    if (agg?.op === 'sum') {
                      const sum = sectionRows.reduce((acc, row) => {
                        const v = getValue(cellKey(row.id, col.id));
                        const fromDefaults = row.defaults?.[col.id];
                        const num = typeof v === 'number' ? v : (v != null && v !== '' ? Number(v) : (typeof fromDefaults === 'number' ? fromDefaults : (Number(fromDefaults) || 0)));
                        return acc + (Number.isNaN(num) ? 0 : num);
                      }, 0);
                      return (
                        <TableCell key={col.id} align={align(col)} sx={{ fontWeight: 700 }}>
                          {sum.toLocaleString('fa-IR')}
                        </TableCell>
                      );
                    }
                    return <TableCell key={col.id} align={align(col)}>—</TableCell>;
                  })}
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </TableContainer>
      </Box>
    );
  };

  // Render grouped_asset_tables section (multiple groups, each with table)
  const renderGroupedAssetTables = (section: FormSection) => {
    const groupList = section.groups ?? [];
    return (
      <Box key={section.id} sx={{ mb: 4 }}>
        <SectionHeader title={section.title} subtitle={section.subtitle} description={section.description} />
        {groupList.length === 0 ? (
          <Typography variant="body2" color="text.secondary">بدون گروه</Typography>
        ) : (
          groupList.map((group) => (
            <Box key={group.id} sx={{ mt: 3 }}>
              <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
                {group.title ?? group.id}
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ '& .MuiTable-root': { tableLayout: 'fixed' } }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}>
                      {((group.tableColumns ?? []) as Array<{ id: string; label: string }>).map((col) => (
                        <TableCell key={col.id} align="right" sx={{ fontWeight: 600 }}>
                          {col.label}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {((group.rows ?? []) as Array<Record<string, unknown>>).map((row, rowIdx) => (
                      <TableRow key={(row.id as string) ?? rowIdx}>
                        {((group.tableColumns ?? []) as Array<{ id: string }>).map((col) => (
                          <TableCell key={col.id} align="right">
                            {row[col.id] != null ? String(row[col.id]) : '—'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          ))
        )}
      </Box>
    );
  };

  // Render a section
  const renderSection = (section: FormSection) => {
    // Check section visibility
    if (section.showWhen) {
      if (!evaluateConditionGroupFn(section.showWhen, effectiveValues)) {
        return null;
      }
    }

    if (section.type === 'equipment_table') {
      return renderEquipmentTable(section);
    }
    if (section.type === 'space_table') {
      return renderSpaceTable(section);
    }
    if (section.type === 'grouped_asset_tables') {
      return renderGroupedAssetTables(section);
    }

    // Calculate grid columns based on section settings
    const gridColumns = section.columns || 3;
    const gridTemplateColumns = {
      xs: '1fr',
      sm: gridColumns >= 2 ? 'repeat(2, 1fr)' : '1fr',
      md: `repeat(${gridColumns}, 1fr)`,
    };

    // Regular section
    return (
      <Box key={section.id} sx={{ mb: 4 }}>
        <SectionHeader title={section.title} subtitle={section.subtitle} description={section.description} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns,
            gap: 1,
          }}
        >
          {(section.fields ?? []).map((field, fieldIndex) => {
            const renderedField = renderField(field);
            if (!isValidElement(renderedField)) return renderedField;
            return cloneElement(renderedField, {
              key: `${section.id}-${field.id}-${fieldIndex}`,
            });
          })}
        </Box>
      </Box>
    );
  };

  return (
    <Box
      dir={formSettings.dir}
      sx={{
        opacity: loading ? 0.7 : 1,
        pointerEvents: loading ? 'none' : 'auto',
        ...(formSettings.dir === 'rtl'
          ? {
            '& .MuiInputBase-input': { textAlign: 'right' },
            '& .MuiInputBase-inputMultiline': { textAlign: 'right' },
            '& input, & textarea': { textAlign: 'right' },
          }
          : {}),
      }}
    >
      {(spec.sections ?? []).map((section) => renderSection(section))}
    </Box>
  );
}

export default DynamicFormRenderer;
