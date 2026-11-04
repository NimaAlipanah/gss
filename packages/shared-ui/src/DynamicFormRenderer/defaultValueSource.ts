/**
 * DefaultValueSource: where the initial value of a field comes from.
 * Supports two modes so the same form can be used across domains:
 * - context: value from a key path in an object the host provides (e.g. currentSchool.code).
 * - api: value from a one-time fetch when the form loads.
 */

/** Resolve a dot-separated path (e.g. "currentSchool.localId") on an object. */
export function getByPath(obj: unknown, path: string): unknown {
  if (path == null || path === '') return obj;
  return path.split('.').reduce(
    (acc: unknown, key) =>
      acc != null && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined,
    obj
  );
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

export function isDefaultValueSourceContext(
  src: DefaultValueSourceConfig | undefined
): src is DefaultValueSourceContext {
  return src?.type === 'context';
}

export function isDefaultValueSourceApi(
  src: DefaultValueSourceConfig | undefined
): src is DefaultValueSourceApi {
  return src?.type === 'api';
}
