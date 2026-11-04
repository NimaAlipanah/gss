/**
 * DataSource: API-driven options for form fields (select, radio, etc.)
 *
 * Schema: each field can have `dataSource` instead of (or in addition to) static `options`.
 * Options are fetched from a gateway endpoint with optional params; params can be
 * resolved from current form values for dependent dropdowns.
 */

export type DataSourceMethod = 'GET' | 'POST';

/** Params sent to the endpoint. Can be static or a function of form values. */
export type DataSourceParams =
  | Record<string, unknown>
  | ((formValues: Record<string, unknown>) => Record<string, unknown>);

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

export type OptionItem = string | { value: string; label: string; disabled?: boolean; group?: string };

const DEFAULT_VALUE_KEYS = ['value', 'id', 'key'];
const DEFAULT_LABEL_KEYS = ['label', 'title', 'name'];

function getByKeys(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (obj && typeof obj === 'object' && k in obj) return obj[k];
  }
  return undefined;
}

function pathGet(obj: unknown, path: string): unknown {
  if (!path) return obj;
  return path.split('.').reduce((acc: unknown, key) => (acc != null && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), obj);
}

function getNestedValue(values: Record<string, unknown>, fieldPath: string): unknown {
  if (!fieldPath) return undefined;
  return fieldPath.split('.').reduce((acc: unknown, key) => {
    if (acc == null || typeof acc !== 'object') return undefined;
    return (acc as Record<string, unknown>)[key];
  }, values);
}

function resolveTemplateFieldReference(ref: string, values: Record<string, unknown>): unknown {
  // Supports `$fieldId` (or nested `$a.b.c`) and simple arithmetic:
  // `$field + 10`, `$field * 2`, etc.
  if (!ref.startsWith('$')) return ref;
  const fieldExpr = ref.slice(1).trim();
  if (!fieldExpr) return undefined;

  const operatorMatch = fieldExpr.match(/^([\w.]+)\s*([\+\-\*\/])\s*(\d+(?:\.\d+)?)$/);
  if (operatorMatch) {
    const [, field, operator, operand] = operatorMatch;
    const fieldValue = getNestedValue(values, field);
    const fieldNum =
      typeof fieldValue === 'number' ? fieldValue : fieldValue != null && fieldValue !== '' ? Number(fieldValue) : NaN;
    const operandNum = Number(operand);
    if (!Number.isNaN(fieldNum) && !Number.isNaN(operandNum)) {
      switch (operator) {
        case '+':
          return fieldNum + operandNum;
        case '-':
          return fieldNum - operandNum;
        case '*':
          return fieldNum * operandNum;
        case '/':
          return operandNum !== 0 ? fieldNum / operandNum : 0;
      }
    }
    return undefined;
  }

  return getNestedValue(values, fieldExpr);
}

function resolveAnyValue(input: unknown, values: Record<string, unknown>): unknown {
  if (typeof input === 'string' && input.startsWith('$')) {
    const resolved = resolveTemplateFieldReference(input, values);
    return resolved === undefined ? undefined : resolved;
  }
  if (Array.isArray(input)) return input.map((v) => resolveAnyValue(v, values));
  if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) out[k] = resolveAnyValue(v, values);
    return out;
  }
  return input;
}

function resolveEndpointPathParams(
  endpoint: string,
  params: Record<string, unknown>
): { endpoint: string; remainingParams: Record<string, unknown> } {
  const remainingParams: Record<string, unknown> = { ...params };
  const outEndpoint = endpoint.replace(/:([A-Za-z0-9_]+)/g, (_match, key: string) => {
    const v = remainingParams[key];
    if (v === undefined || v === null || v === '') {
      throw new Error(`Missing endpoint param "${key}" for ${endpoint}`);
    }
    delete remainingParams[key];
    return encodeURIComponent(String(v));
  });
  return { endpoint: outEndpoint, remainingParams };
}

/**
 * Normalize API response to options array [{ value, label, disabled?, group? }].
 */
export function normalizeDataSourceOptions(
  raw: unknown,
  config: FieldDataSourceConfig
): OptionItem[] {
  let arr: unknown[] = [];
  if (config.transform) {
    const transformed = config.transform(raw);
    if (Array.isArray(transformed)) {
      const mapped = transformed.map((item) => {
        if (typeof item === 'string') return String(item).trim();
        const value = String(
          item.value ?? item.key ?? getByKeys(item as Record<string, unknown>, DEFAULT_VALUE_KEYS) ?? ''
        ).trim();
        const label = String(
          item.label ?? item.title ?? getByKeys(item as Record<string, unknown>, DEFAULT_LABEL_KEYS) ?? value
        ).trim();
        return { value, label, disabled: item.disabled, group: item.group };
      });
      return mapped.filter((opt) => {
        if (typeof opt === 'string') return opt.trim() !== '';
        return opt.value.trim() !== '';
      });
    }
  }
  const valueKey = config.valueKey ?? 'value';
  const labelKey = config.labelKey ?? 'label';
  const fromPath = config.responsePath ? pathGet(raw, config.responsePath) : (
    pathGet(raw, 'items') ?? pathGet(raw, 'options') ?? pathGet(raw, 'data') ?? raw ?? []
  )
  arr = Array.isArray(fromPath) ? fromPath : [];


  const mapped = arr.map((item) => {
    if (item == null) return { value: '', label: '' };
    if (typeof item === 'string') return String(item).trim();
    const obj = item as Record<string, unknown>;
    const value = String(obj[valueKey] ?? getByKeys(obj, DEFAULT_VALUE_KEYS) ?? '').trim();
    const label = String(obj[labelKey] ?? getByKeys(obj, DEFAULT_LABEL_KEYS) ?? value).trim();
    return {
      value,
      label,
      disabled: obj.disabled as boolean | undefined,
      group: obj.group as string | undefined,
    };
  });
  return mapped.filter((opt) => {
    if (typeof opt === 'string') return opt.trim() !== '';
    return opt.value.trim() !== '';
  });
}

export interface FetchDataSourceOptions {
  baseUrl?: string;
  getAuthHeaders?: () => Record<string, string>;
}

/**
 * Resolve params: if function, call with formValues; otherwise return as-is.
 */
export function resolveDataSourceParams(
  params: DataSourceParams | undefined,
  formValues: Record<string, unknown>
): Record<string, unknown> {
  if (params == null) return {};
  const raw =
    typeof params === 'function'
      ? params(formValues) ?? {}
      : params;
  const resolved = resolveAnyValue(raw, formValues);
  return resolved && typeof resolved === 'object' ? (resolved as Record<string, unknown>) : {};
}

/**
 * Fetch options from gateway. Call from hook or component.
 * baseUrl: e.g. '' for same-origin gateway, or 'https://api.example.com'
 */
export async function fetchDataSource<T = unknown>(
  endpoint: string,
  params: Record<string, unknown>,
  options: FetchDataSourceOptions & { method?: DataSourceMethod } = {}
): Promise<T> {
  const { baseUrl = '', method = 'GET', getAuthHeaders } = options;
  const isAbsolute = endpoint.startsWith('http');
  const pathEndpoint = isAbsolute ? endpoint : endpoint.replace(/^\//, '');
  const resolvedPath = isAbsolute ? { endpoint, remainingParams: params } : resolveEndpointPathParams(pathEndpoint, params);
  const url = isAbsolute
    ? endpoint
    : `${baseUrl.replace(/\/$/, '')}/${resolvedPath.endpoint.replace(/^\//, '')}`;
  const resolvedParams = isAbsolute ? params : resolvedPath.remainingParams;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(getAuthHeaders?.() ?? {}),
  };
  let finalUrl = url;
  let body: string | undefined;
  if (method === 'GET') {
    const search = new URLSearchParams();
    Object.entries(resolvedParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null) search.set(k, String(v));
    });
    const qs = search.toString();
    finalUrl = qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url;
  } else {
    body = JSON.stringify(resolvedParams);
  }
  const res = await fetch(finalUrl, { method, headers, body });
  if (!res.ok) throw new Error(`DataSource ${res.status}: ${res.statusText}`);
  return res.json() as Promise<T>;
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
