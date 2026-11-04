import type { DefaultValueSourceConfig, DefaultValueSourceContext, DefaultValueSourceApi } from '../../types';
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
