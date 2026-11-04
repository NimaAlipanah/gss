import { useState, useCallback, useEffect, useRef } from 'react';
import type { FieldDataSourceConfig, OptionItem, UseDataSourceOptions, UseDataSourceResult } from './dataSource';
import {
  fetchDataSource,
  resolveDataSourceParams,
  normalizeDataSourceOptions,
} from './dataSource';

const cache = new Map<string, { options: OptionItem[]; timestamp: number }>();
const CACHE_TTL_MS = 60_000; // 1 min

function cacheKey(endpoint: string, params: Record<string, unknown>): string {
  return `${endpoint}:${JSON.stringify(params)}`;
}

function getCached(key: string): OptionItem[] | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.options;
}

function setCached(key: string, options: OptionItem[]): void {
  cache.set(key, { options, timestamp: Date.now() });
}

/**
 * Fetch options for a field from its dataSource config.
 * Params are resolved from formValues (supports dependent dropdowns).
 * Results are cached by endpoint+params to avoid duplicate requests.
 */
export function useDataSource(
  dataSource: FieldDataSourceConfig | null | undefined,
  formValues: Record<string, unknown>,
  options: UseDataSourceOptions = {}
): UseDataSourceResult {
  const { baseUrl, getAuthHeaders, enabled = true, requiredParamKeys: requiredParamKeysFromOptions } = options;
  const requiredParamKeys = requiredParamKeysFromOptions ?? dataSource?.requiredParamKeys;
  const [optionsList, setOptionsList] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const mounted = useRef(true);
  const endpoint = dataSource?.endpoint || dataSource?.url;
  const method = dataSource?.method ?? 'GET';

  const resolveAndFetch = useCallback(() => {
    if (!endpoint || !enabled) {
      setOptionsList([]);
      return;
    }
    const params = resolveDataSourceParams(dataSource.params, formValues);
    if (requiredParamKeys?.length) {
      const missing = requiredParamKeys.some(
        (k) => params[k] === undefined || params[k] === null || params[k] === ''
      );
      if (missing) {
        setOptionsList([]);
        setLoading(false);
        return;
      }
    }
    const key = cacheKey(endpoint, params);
    const cached = getCached(key);
    if (cached != null) {
      setOptionsList(cached);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    fetchDataSource<unknown>(endpoint, params, { baseUrl, getAuthHeaders, method })
      .then((raw) => {
        if (!mounted.current) return;
        const opts = normalizeDataSourceOptions(raw, dataSource);
        setCached(key, opts);
        setOptionsList(opts);
      })
      .catch((err) => {
        if (mounted.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setOptionsList([]);
        }
      })
      .finally(() => {
        if (mounted.current) setLoading(false);
      });
  }, [
    endpoint,
    dataSource?.params,
    dataSource?.valueKey,
    dataSource?.labelKey,
    dataSource?.responsePath,
    dataSource?.transform,
    dataSource?.requiredParamKeys,
    method,
    enabled,
    requiredParamKeys,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(formValues),
  ]);

  useEffect(() => {
    mounted.current = true;
    resolveAndFetch();
    return () => {
      mounted.current = false;
    };
  }, [resolveAndFetch]);

  const reload = useCallback(() => {
    if (endpoint) {
      const params = resolveDataSourceParams(dataSource.params, formValues);
      cache.delete(cacheKey(endpoint, params));
    }
    resolveAndFetch();
  }, [endpoint, dataSource?.params, formValues, resolveAndFetch]);

  return { options: optionsList, loading, error, reload };
}
