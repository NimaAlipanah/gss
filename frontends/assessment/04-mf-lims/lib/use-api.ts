"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const request = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    request.current?.abort();
    if (!path) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    try {
      const next = await api<T>(path, { signal: controller.signal });
      if (!controller.signal.aborted) setData(next);
    } catch (err) {
      if (controller.signal.aborted) return;
      setData(null);
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setData(null);
    void reload();
    return () => request.current?.abort();
  }, [reload]);

  return { data, error, loading, reload };
}
