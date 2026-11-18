"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "./api";
import { bustInflightGet, shareInflightGet } from "./inflightGet";
import { defaultFaqDetail, defaultFaqList, type FaqDetail, type FaqListResponse } from "@/src/data/defaultFaqs";

function shouldFallback(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 401 || err.status === 0;
  return err instanceof TypeError || (err instanceof Error && /failed to fetch|network/i.test(err.message));
}

function applyFaqListFallback(path: string): FaqListResponse {
  const url = new URL(path, "http://local.invalid");
  return defaultFaqList({
    q: url.searchParams.get("q") ?? "",
    categoryCode: url.searchParams.get("categoryCode") ?? "",
    page: Number(url.searchParams.get("page") ?? 1) || 1,
  });
}

/** لیست FAQ: اول API زنده؛ روی 401/شبکه → seed استاتیک. */
export function useFaqList(path: string) {
  const [data, setData] = useState<FaqListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const gen = useRef(0);

  const reload = useCallback(async () => {
    const my = ++gen.current;
    bustInflightGet(path);
    setLoading(true);
    setError(null);
    try {
      const next = await shareInflightGet(path, () => api<FaqListResponse>(path));
      if (my !== gen.current) return;
      setData(next);
      setFromFallback(false);
    } catch (err) {
      if (my !== gen.current) return;
      if (shouldFallback(err)) {
        setData(applyFaqListFallback(path));
        setFromFallback(true);
        setError(null);
      } else {
        setData(null);
        setFromFallback(false);
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
      }
    } finally {
      if (my === gen.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    const my = ++gen.current;
    setData(null);
    setLoading(true);
    setError(null);
    void shareInflightGet(path, () => api<FaqListResponse>(path))
      .then((next) => {
        if (my !== gen.current) return;
        setData(next);
        setFromFallback(false);
        setLoading(false);
      })
      .catch((err) => {
        if (my !== gen.current) return;
        if (shouldFallback(err)) {
          setData(applyFaqListFallback(path));
          setFromFallback(true);
          setError(null);
        } else {
          setData(null);
          setFromFallback(false);
          setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
        }
        setLoading(false);
      });
    return () => {
      gen.current += 1;
    };
  }, [path]);

  return { data, error, loading, reload, fromFallback };
}

/** جزئیات FAQ با همان سیاست fallback. */
export function useFaqDetail(id: string | undefined) {
  const path = id ? `/api/faq/${id}` : null;
  const [data, setData] = useState<FaqDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [fromFallback, setFromFallback] = useState(false);
  const gen = useRef(0);

  const reload = useCallback(async () => {
    const my = ++gen.current;
    if (!path || !id) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    bustInflightGet(path);
    setLoading(true);
    setError(null);
    try {
      const next = await shareInflightGet(path, () => api<FaqDetail>(path));
      if (my !== gen.current) return;
      setData(next);
      setFromFallback(false);
    } catch (err) {
      if (my !== gen.current) return;
      if (shouldFallback(err)) {
        const local = defaultFaqDetail(id);
        if (local) {
          setData(local);
          setFromFallback(true);
          setError(null);
        } else {
          setData(null);
          setFromFallback(false);
          setError("پرسش منتشرشده‌ای با این شناسه نیست");
        }
      } else {
        setData(null);
        setFromFallback(false);
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
      }
    } finally {
      if (my === gen.current) setLoading(false);
    }
  }, [path, id]);

  useEffect(() => {
    const my = ++gen.current;
    if (!path || !id) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    setData(null);
    setLoading(true);
    setError(null);
    void shareInflightGet(path, () => api<FaqDetail>(path))
      .then((next) => {
        if (my !== gen.current) return;
        setData(next);
        setFromFallback(false);
        setLoading(false);
      })
      .catch((err) => {
        if (my !== gen.current) return;
        if (shouldFallback(err)) {
          const local = defaultFaqDetail(id);
          if (local) {
            setData(local);
            setFromFallback(true);
            setError(null);
          } else {
            setData(null);
            setFromFallback(false);
            setError("پرسش منتشرشده‌ای با این شناسه نیست");
          }
        } else {
          setData(null);
          setFromFallback(false);
          setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
        }
        setLoading(false);
      });
    return () => {
      gen.current += 1;
    };
  }, [path, id]);

  return { data, error, loading, reload, fromFallback };
}
