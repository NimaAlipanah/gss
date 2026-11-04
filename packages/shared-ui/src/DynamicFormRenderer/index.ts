// Main component
export {
  DynamicFormRenderer,
  default,
} from './DynamicFormRenderer';

// Form with submit component
export { DynamicFormWithSubmit } from './DynamicFormWithSubmit';
export type {
  DynamicFormWithSubmitProps,
  ReviewAction,
  SubmitContext,
} from './DynamicFormWithSubmit';

// Types from main component
export type {
  FormField,
  FormFieldValidation,
  FormSection,
  FormSectionSubmitServiceRef,
  FormSpec,
  RoleNotationRendererProps,
} from './DynamicFormRenderer';
export type { FormSubmitServiceRef, FormSubmitServiceQueryEntry } from '../formSubmitServiceRef';

// Validation exports
export {
  PATTERNS,
  DEFAULT_MESSAGES,
  validateField,
  validateForm,
  validateRule,
  evaluateCondition,
  evaluateConditionGroup,
  getNestedValue,
  isEmpty,
  isNumeric,
  toNumber,
  getLength,
  convertPersianDigits,
  validateNationalCode,
  validateBankCard,
  validateIBAN,
  validateShebaNumber,
  isValidJSON,
  rules,
} from './validation';

export type {
  ValidationType,
  ValidationRule,
  FieldCondition,
  ConditionGroup,
  ComparisonOperator,
} from './validation';

// Dependencies exports
export {
  applyDependencies,
  resolveFieldReference,
  resolveNumericReference,
  shouldTriggerValueChange,
  getAffectedFields,
  buildDependencyGraph,
  resetRunOnceTracker,
  conditions,
  effects,
  when,
} from './dependencies';

export type {
  DependencyEffect,
  FieldDependency,
  FieldState,
} from './dependencies';

// DataSource (API-driven options for select/radio)
export {
  fetchDataSource,
  resolveDataSourceParams,
  normalizeDataSourceOptions,
} from './dataSource';
export type {
  FieldDataSourceConfig,
  DataSourceParams,
  DataSourceMethod,
  OptionItem,
  FetchDataSourceOptions,
  UseDataSourceOptions,
  UseDataSourceResult,
} from './dataSource';
export { useDataSource } from './useDataSource';

// DefaultValueSource (initial value from context or API)
export { getByPath, isDefaultValueSourceContext, isDefaultValueSourceApi } from './defaultValueSource';
export type {
  DefaultValueSourceConfig,
  DefaultValueSourceContext,
  DefaultValueSourceApi,
} from './defaultValueSource';
