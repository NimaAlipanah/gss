/**
 * Advanced Dependencies Engine for Dynamic Forms
 * Supports: conditional visibility, enable/disable, dynamic values, cascading effects
 */

import { evaluateConditionGroup, getNestedValue, isEmpty, toNumber, isNumeric } from './validation';
import type { FieldCondition, ConditionGroup, ValidationRule } from './validation';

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
  when: FieldCondition | ConditionGroup;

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

// Resolve field reference in value (e.g., "$otherField" -> value of otherField)
export function resolveFieldReference(
  ref: unknown,
  values: Record<string, unknown>
): unknown {
  if (typeof ref === 'string' && ref.startsWith('$')) {
    const fieldPath = ref.slice(1);

    // Support for operators in reference: $field + 10, $field * 2, etc.
    const operatorMatch = fieldPath.match(/^([\w.]+)\s*([\+\-\*\/])\s*(\d+(?:\.\d+)?)$/);
    if (operatorMatch) {
      const [, field, operator, operand] = operatorMatch;
      const fieldValue = getNestedValue(values, field);
      if (isNumeric(fieldValue)) {
        const numValue = toNumber(fieldValue);
        const numOperand = toNumber(operand);
        switch (operator) {
          case '+': return numValue + numOperand;
          case '-': return numValue - numOperand;
          case '*': return numValue * numOperand;
          case '/': return numOperand !== 0 ? numValue / numOperand : 0;
        }
      }
      return undefined;
    }

    return getNestedValue(values, fieldPath);
  }
  return ref;
}

// Resolve numeric field reference
export function resolveNumericReference(
  ref: number | string | undefined,
  values: Record<string, unknown>
): number | undefined {
  if (ref === undefined) return undefined;
  if (typeof ref === 'number') return ref;
  if (typeof ref === 'string' && ref.startsWith('$')) {
    const value = resolveFieldReference(ref, values);
    return typeof value === 'number' ? value : (typeof value === 'string' ? toNumber(value) : undefined);
  }
  const parsed = toNumber(ref);
  return isNaN(parsed) ? undefined : parsed;
}

// Filter options based on configuration
function filterOptions<T extends string | { value: string; label: string; disabled?: boolean }>(
  options: T[],
  filter: NonNullable<DependencyEffect['filterOptions']>,
  values: Record<string, unknown>
): T[] {
  const sourceValue = getNestedValue(values, filter.sourceField);
  const sourceArray = Array.isArray(sourceValue) ? sourceValue : (sourceValue !== undefined ? [sourceValue] : []);

  let filteredOptions: T[] = options;

  // If mapping is provided, use it to filter
  if (filter.mapping && sourceArray.length > 0) {
    const allowedValues = new Set<string>();
    for (const sv of sourceArray) {
      const mapped = filter.mapping[String(sv)];
      if (mapped) {
        mapped.forEach((v) => allowedValues.add(v));
      }
    }
    if (allowedValues.size > 0) {
      filteredOptions = options.filter((opt) => {
        const optValue = typeof opt === 'string' ? opt : opt.value;
        return allowedValues.has(optValue);
      });
    }
  } else if (filter.includeValues) {
    filteredOptions = options.filter((opt) => {
      const optValue = typeof opt === 'string' ? opt : opt.value;
      return filter.includeValues!.some((inc) => {
        if (Array.isArray(inc)) {
          return inc.some((i) => sourceArray.includes(i));
        }
        return sourceArray.includes(inc) || inc === optValue;
      });
    });
  } else if (filter.excludeValues) {
    filteredOptions = options.filter((opt) => {
      const optValue = typeof opt === 'string' ? opt : opt.value;
      return !filter.excludeValues!.some((exc) => {
        if (Array.isArray(exc)) {
          return exc.some((e) => sourceArray.includes(e));
        }
        return sourceArray.includes(exc) || exc === optValue;
      });
    });
  }

  // Sort if specified
  if (filter.sortBy) {
    filteredOptions = [...filteredOptions].sort((a, b) => {
      const aLabel = typeof a === 'string' ? a : a.label;
      const bLabel = typeof b === 'string' ? b : b.label;
      return filter.sortBy === 'asc'
        ? aLabel.localeCompare(bLabel, 'fa')
        : bLabel.localeCompare(aLabel, 'fa');
    });
  }

  return filteredOptions;
}

// Compute value from multiple fields
function computeValue(
  compute: NonNullable<DependencyEffect['computeValue']>,
  values: Record<string, unknown>
): unknown {
  const fieldValues: Record<string, unknown> = {};
  const numericValues: number[] = [];

  for (const field of compute.fields) {
    const value = getNestedValue(values, field);
    fieldValues[field] = value;
    if (isNumeric(value)) {
      numericValues.push(toNumber(value));
    }
  }

  switch (compute.formula) {
    case 'sum':
      return numericValues.reduce((acc, val) => acc + val, 0);

    case 'average':
      if (numericValues.length === 0) return 0;
      const avg = numericValues.reduce((acc, val) => acc + val, 0) / numericValues.length;
      return compute.precision !== undefined ? Number(avg.toFixed(compute.precision)) : avg;

    case 'min':
      return numericValues.length > 0 ? Math.min(...numericValues) : undefined;

    case 'max':
      return numericValues.length > 0 ? Math.max(...numericValues) : undefined;

    case 'count':
      return compute.fields.filter((f) => !isEmpty(getNestedValue(values, f))).length;

    case 'concat':
      return compute.fields
        .map((f) => getNestedValue(values, f))
        .filter((v) => v !== undefined && v !== null && v !== '')
        .join(compute.separator || ' ');

    case 'custom':
      if (compute.customFunction) {
        return compute.customFunction(fieldValues);
      }
      return undefined;

    default:
      return undefined;
  }
}

// Apply a single effect to field state
function applyEffect(
  state: FieldState,
  effect: DependencyEffect,
  values: Record<string, unknown>
): FieldState {
  const newState = { ...state };

  if (effect.visible !== undefined) {
    newState.visible = effect.visible;
  }

  if (effect.enabled !== undefined) {
    newState.enabled = effect.enabled;
  }

  if (effect.required !== undefined) {
    newState.required = effect.required;
  }

  if (effect.min !== undefined) {
    newState.min = resolveNumericReference(effect.min, values);
  }

  if (effect.max !== undefined) {
    newState.max = resolveNumericReference(effect.max, values);
  }

  if (effect.step !== undefined) {
    newState.step = resolveNumericReference(effect.step, values);
  }

  if (effect.options !== undefined) {
    newState.options = effect.options;
  }

  if (effect.filterOptions && state.options) {
    newState.options = filterOptions(
      state.options as Array<string | { value: string; label: string; disabled?: boolean }>,
      effect.filterOptions,
      values
    ) as typeof state.options;
  }

  if (effect.validation !== undefined) {
    newState.validation = effect.validation;
  }

  if (effect.addValidation && state.validation) {
    newState.validation = [...(state.validation || []), ...effect.addValidation];
  }

  if (effect.removeValidation && state.validation) {
    newState.validation = state.validation.filter(
      (v) => !effect.removeValidation!.includes(v.type)
    );
  }

  if (effect.className !== undefined) {
    newState.className = state.className
      ? `${state.className} ${effect.className}`
      : effect.className;
  }

  if (effect.style !== undefined) {
    newState.style = { ...(state.style || {}), ...effect.style };
  }

  if (effect.errorMessage !== undefined) {
    newState.errorMessage = effect.errorMessage;
  }

  if (effect.helperText !== undefined) {
    newState.helperText = effect.helperText;
  }

  if (effect.label !== undefined) {
    newState.label = effect.label;
  }

  if (effect.labelSuffix !== undefined) {
    newState.labelSuffix = effect.labelSuffix;
  }

  if (effect.placeholder !== undefined) {
    newState.placeholder = effect.placeholder;
  }

  if (effect.setValue !== undefined) {
    newState.value = resolveFieldReference(effect.setValue, values);
  }

  if (effect.copyValueFrom !== undefined) {
    newState.value = getNestedValue(values, effect.copyValueFrom);
  }

  if (effect.clearValue) {
    newState.shouldClearValue = true;
    newState.value = undefined;
  }

  if (effect.resetToDefault) {
    newState.shouldResetToDefault = true;
  }

  if (effect.computeValue) {
    newState.value = computeValue(effect.computeValue, values);
  }

  return newState;
}

// Track which dependencies have run (for runOnce support)
const runOnceTracker = new Map<string, Set<string>>();

// Apply all dependencies to get final field state
export function applyDependencies(
  fieldId: string,
  dependencies: FieldDependency[] | undefined,
  defaultState: Partial<FieldState>,
  values: Record<string, unknown>
): FieldState {
  // Initialize with defaults
  let state: FieldState = {
    visible: defaultState.visible ?? true,
    enabled: defaultState.enabled ?? true,
    required: defaultState.required ?? false,
    min: defaultState.min,
    max: defaultState.max,
    step: defaultState.step,
    options: defaultState.options,
    validation: defaultState.validation,
    className: defaultState.className,
    style: defaultState.style,
    helperText: defaultState.helperText,
    placeholder: defaultState.placeholder,
  };

  if (!dependencies || dependencies.length === 0) {
    return state;
  }

  // Sort by priority (lower first)
  const sortedDeps = [...dependencies].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

  // Get or create tracker for this field
  if (!runOnceTracker.has(fieldId)) {
    runOnceTracker.set(fieldId, new Set());
  }
  const fieldTracker = runOnceTracker.get(fieldId)!;

  // Apply each dependency
  for (const dep of sortedDeps) {
    // Skip invalid dependencies
    if (!dep || !dep.when || !dep.then) {
      continue;
    }
    
    const depId = dep.id || `${JSON.stringify(dep.when)}_${JSON.stringify(dep.then)}`;
    const conditionMet = evaluateConditionGroup(dep.when, values);

    if (conditionMet) {
      // Check runOnce
      if (dep.runOnce && fieldTracker.has(depId)) {
        continue;
      }

      state = applyEffect(state, dep.then, values);

      if (dep.runOnce) {
        fieldTracker.add(depId);
      }
    } else if (dep.else) {
      state = applyEffect(state, dep.else, values);

      // Reset runOnce tracker when condition becomes false
      if (dep.runOnce) {
        fieldTracker.delete(depId);
      }
    }
  }

  return state;
}

// Check if a value should trigger onChange (for setValue dependencies)
export function shouldTriggerValueChange(
  _fieldId: string,
  dependencies: FieldDependency[] | undefined,
  currentValue: unknown,
  values: Record<string, unknown>
): { shouldChange: boolean; newValue: unknown } {
  if (!dependencies || !Array.isArray(dependencies)) {
    return { shouldChange: false, newValue: currentValue };
  }

  for (const dep of dependencies) {
    // Skip invalid dependencies
    if (!dep || !dep.when || !dep.then) {
      continue;
    }
    
    const conditionMet = evaluateConditionGroup(dep.when, values);

    if (conditionMet) {
      if (dep.then.setValue !== undefined) {
        let newValue = resolveFieldReference(dep.then.setValue, values);
        if (typeof newValue === 'object' && newValue !== null && typeof currentValue === 'object' && currentValue !== null && !Array.isArray(currentValue) && !Array.isArray(newValue)) {
          newValue = { ...(currentValue as Record<string, unknown>), ...(newValue as Record<string, unknown>) };
        }
        if (newValue !== currentValue) {
          return { shouldChange: true, newValue };
        }
      }

      if (dep.then.copyValueFrom !== undefined) {
        const newValue = getNestedValue(values, dep.then.copyValueFrom);
        if (newValue !== currentValue) {
          return { shouldChange: true, newValue };
        }
      }

      if (dep.then.clearValue && !isEmpty(currentValue)) {
        return { shouldChange: true, newValue: undefined };
      }

      if (dep.then.computeValue) {
        const newValue = computeValue(dep.then.computeValue, values);
        if (newValue !== currentValue) {
          return { shouldChange: true, newValue };
        }
      }
    } else if (dep.else) {
      if (dep.else.setValue !== undefined) {
        const newValue = resolveFieldReference(dep.else.setValue, values);
        if (newValue !== currentValue) {
          return { shouldChange: true, newValue };
        }
      }

      if (dep.else.clearValue && !isEmpty(currentValue)) {
        return { shouldChange: true, newValue: undefined };
      }
    }
  }

  return { shouldChange: false, newValue: currentValue };
}

// Get all affected fields when a field value changes
export function getAffectedFields(
  changedFieldId: string,
  allFields: Array<{ id: string; dependencies?: FieldDependency[] }>
): string[] {
  const affected: string[] = [];

  for (const field of allFields) {
    if (!field.dependencies) continue;

    for (const dep of field.dependencies) {
      if (dependencyReferencesField(dep.when, changedFieldId)) {
        affected.push(field.id);
        break;
      }

      // Also check if effects reference the changed field
      if (effectReferencesField(dep.then, changedFieldId) ||
          (dep.else && effectReferencesField(dep.else, changedFieldId))) {
        affected.push(field.id);
        break;
      }
    }
  }

  return [...new Set(affected)];
}

// Check if a condition references a specific field
function dependencyReferencesField(
  condition: FieldCondition | ConditionGroup,
  fieldId: string
): boolean {
  if ('field' in condition) {
    // Single condition
    return condition.field === fieldId || condition.field.startsWith(`${fieldId}.`);
  }

  // Condition group
  return condition.conditions.some((c) => dependencyReferencesField(c, fieldId));
}

// Check if an effect references a specific field
function effectReferencesField(
  effect: DependencyEffect,
  fieldId: string
): boolean {
  // Check setValue
  if (typeof effect.setValue === 'string' && effect.setValue.includes(`$${fieldId}`)) {
    return true;
  }

  // Check copyValueFrom
  if (effect.copyValueFrom === fieldId) {
    return true;
  }

  // Check min/max
  if (typeof effect.min === 'string' && effect.min.includes(`$${fieldId}`)) {
    return true;
  }
  if (typeof effect.max === 'string' && effect.max.includes(`$${fieldId}`)) {
    return true;
  }

  // Check filterOptions
  if (effect.filterOptions?.sourceField === fieldId) {
    return true;
  }

  // Check computeValue
  if (effect.computeValue?.fields.includes(fieldId)) {
    return true;
  }

  return false;
}

// Build dependency graph for debugging
export function buildDependencyGraph(
  fields: Array<{ id: string; dependencies?: FieldDependency[] }>
): Map<string, string[]> {
  const graph = new Map<string, string[]>();

  for (const field of fields) {
    if (!field.dependencies) continue;

    for (const dep of field.dependencies) {
      const referencedFields = getReferencedFields(dep.when);

      for (const refField of referencedFields) {
        const existing = graph.get(refField) || [];
        if (!existing.includes(field.id)) {
          graph.set(refField, [...existing, field.id]);
        }
      }
    }
  }

  return graph;
}

// Get all fields referenced in a condition
function getReferencedFields(condition: FieldCondition | ConditionGroup): string[] {
  if ('field' in condition) {
    return [condition.field.split('.')[0]];
  }

  return condition.conditions.flatMap(getReferencedFields);
}

// Reset runOnce tracker (useful for form reset)
export function resetRunOnceTracker(fieldId?: string): void {
  if (fieldId) {
    runOnceTracker.delete(fieldId);
  } else {
    runOnceTracker.clear();
  }
}

// Export commonly used condition helpers
export const conditions = {
  equals: (field: string, value: unknown): FieldCondition => ({
    field,
    operator: 'eq',
    value,
  }),

  notEquals: (field: string, value: unknown): FieldCondition => ({
    field,
    operator: 'neq',
    value,
  }),

  greaterThan: (field: string, value: number): FieldCondition => ({
    field,
    operator: 'gt',
    value,
  }),

  greaterThanOrEqual: (field: string, value: number): FieldCondition => ({
    field,
    operator: 'gte',
    value,
  }),

  lessThan: (field: string, value: number): FieldCondition => ({
    field,
    operator: 'lt',
    value,
  }),

  lessThanOrEqual: (field: string, value: number): FieldCondition => ({
    field,
    operator: 'lte',
    value,
  }),

  isEmpty: (field: string): FieldCondition => ({
    field,
    operator: 'empty',
  }),

  isNotEmpty: (field: string): FieldCondition => ({
    field,
    operator: 'notEmpty',
  }),

  isIn: (field: string, values: unknown[]): FieldCondition => ({
    field,
    operator: 'in',
    value: values,
  }),

  isNotIn: (field: string, values: unknown[]): FieldCondition => ({
    field,
    operator: 'nin',
    value: values,
  }),

  contains: (field: string, value: string): FieldCondition => ({
    field,
    operator: 'contains',
    value,
  }),

  notContains: (field: string, value: string): FieldCondition => ({
    field,
    operator: 'notContains',
    value,
  }),

  startsWith: (field: string, value: string): FieldCondition => ({
    field,
    operator: 'startsWith',
    value,
  }),

  endsWith: (field: string, value: string): FieldCondition => ({
    field,
    operator: 'endsWith',
    value,
  }),

  matches: (field: string, regex: string): FieldCondition => ({
    field,
    operator: 'matches',
    value: regex,
  }),

  between: (field: string, min: number, max: number): FieldCondition => ({
    field,
    operator: 'between',
    value: [min, max],
  }),

  and: (...conds: Array<FieldCondition | ConditionGroup>): ConditionGroup => ({
    operator: 'and',
    conditions: conds,
  }),

  or: (...conds: Array<FieldCondition | ConditionGroup>): ConditionGroup => ({
    operator: 'or',
    conditions: conds,
  }),

  not: (...conds: Array<FieldCondition | ConditionGroup>): ConditionGroup => ({
    operator: 'not',
    conditions: conds,
  }),
};

// Export commonly used effect helpers
export const effects = {
  show: (): DependencyEffect => ({ visible: true }),
  hide: (): DependencyEffect => ({ visible: false }),
  enable: (): DependencyEffect => ({ enabled: true }),
  disable: (): DependencyEffect => ({ enabled: false }),
  makeRequired: (): DependencyEffect => ({ required: true }),
  makeOptional: (): DependencyEffect => ({ required: false }),
  setValue: (value: unknown): DependencyEffect => ({ setValue: value }),
  copyValue: (fromField: string): DependencyEffect => ({ copyValueFrom: fromField }),
  clearValue: (): DependencyEffect => ({ clearValue: true }),
  setMin: (min: number | string): DependencyEffect => ({ min }),
  setMax: (max: number | string): DependencyEffect => ({ max }),
  setStep: (step: number | string): DependencyEffect => ({ step }),
  setOptions: (options: DependencyEffect['options']): DependencyEffect => ({ options }),
  filterByField: (sourceField: string, mapping?: Record<string, string[]>): DependencyEffect => ({
    filterOptions: { sourceField, mapping },
  }),
  setValidation: (validation: ValidationRule[]): DependencyEffect => ({ validation }),
  addValidation: (rules: ValidationRule[]): DependencyEffect => ({ addValidation: rules }),
  removeValidation: (types: string[]): DependencyEffect => ({ removeValidation: types }),
  setClassName: (className: string): DependencyEffect => ({ className }),
  setStyle: (style: Record<string, string | number>): DependencyEffect => ({ style }),
  setHelperText: (text: string): DependencyEffect => ({ helperText: text }),
  setPlaceholder: (text: string): DependencyEffect => ({ placeholder: text }),
  setLabel: (label: string): DependencyEffect => ({ label }),
  addLabelSuffix: (suffix: string): DependencyEffect => ({ labelSuffix: suffix }),
  resetToDefault: (): DependencyEffect => ({ resetToDefault: true }),
  compute: (config: DependencyEffect['computeValue']): DependencyEffect => ({ computeValue: config }),

  // Combinations
  showAndRequire: (): DependencyEffect => ({ visible: true, required: true }),
  hideAndClear: (): DependencyEffect => ({ visible: false, clearValue: true }),
  enableAndRequire: (): DependencyEffect => ({ enabled: true, required: true }),
  disableAndClear: (): DependencyEffect => ({ enabled: false, clearValue: true }),
};

// Create a dependency builder for fluent API
export function when(condition: FieldCondition | ConditionGroup) {
  return {
    then: (effect: DependencyEffect): FieldDependency & {
      withElse: (elseEffect: DependencyEffect) => FieldDependency;
      withPriority: (p: number) => FieldDependency;
    } => {
      const baseDep: FieldDependency = {
        when: condition,
        then: effect,
      };
      return {
        ...baseDep,
        withElse: (elseEffect: DependencyEffect): FieldDependency => ({
          when: condition,
          then: effect,
          else: elseEffect,
        }),
        withPriority: (p: number): FieldDependency => ({
          when: condition,
          then: effect,
          priority: p,
        }),
      };
    },
  };
}
