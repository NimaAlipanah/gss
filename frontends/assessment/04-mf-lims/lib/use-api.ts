"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { bustInflightGet, shareInflightGet } from "./inflightGet";

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const gen = useRef(0);

  const reload = useCallback(async () => {
    const my = ++gen.current;
    if (!path) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    bustInflightGet(path);
    setLoading(true);
    setError(null);
    try {
      const next = await shareInflightGet(path, () => api<T>(path));
      if (my !== gen.current) return;
      setData(next);
    } catch (err) {
      if (my !== gen.current) return;
      setData(null);
      setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
    } finally {
      if (my === gen.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    const my = ++gen.current;
    if (!path) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    setData(null);
    setLoading(true);
    setError(null);
    // بدون abort: StrictMode remount همان inflight را reuse می‌کند
    void shareInflightGet(path, () => api<T>(path))
      .then((next) => {
        if (my !== gen.current) return;
        setData(next);
        setLoading(false);
      })
      .catch((err) => {
        if (my !== gen.current) return;
        setData(null);
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
        setLoading(false);
      });
    return () => {
      gen.current += 1;
    };
  }, [path]);

  return { data, error, loading, reload };
}
