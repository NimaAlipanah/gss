"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "./api";
import { defaultFaqDetail, defaultFaqList, type FaqDetail, type FaqListResponse } from "@/src/data/defaultFaqs";

function shouldFallback(err: unknown): boolean {
  if (err instanceof ApiError) return err.status === 401 || err.status === 0;
  // شبکه / abort نشده
  return err instanceof TypeError || (err instanceof Error && /failed to fetch|network/i.test(err.message));
}

/** لیست FAQ: اول API زنده؛ روی 401/شبکه → seed استاتیک. */
export function useFaqList(path: string) {
  const [data, setData] = useState<FaqListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const request = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    try {
      const next = await api<FaqListResponse>(path, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setData(next);
      setFromFallback(false);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (shouldFallback(err)) {
        const url = new URL(path, "http://local.invalid");
        setData(
          defaultFaqList({
            q: url.searchParams.get("q") ?? "",
            categoryCode: url.searchParams.get("categoryCode") ?? "",
            page: Number(url.searchParams.get("page") ?? 1) || 1,
          }),
        );
        setFromFallback(true);
        setError(null);
      } else {
        setData(null);
        setFromFallback(false);
        setError(err instanceof Error ? err.message : "خطا در دریافت اطلاعات");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setData(null);
    void reload();
    return () => request.current?.abort();
  }, [reload]);

  return { data, error, loading, reload, fromFallback };
}

/** جزئیات FAQ با همان سیاست fallback. */
export function useFaqDetail(id: string | undefined) {
  const path = id ? `/api/faq/${id}` : null;
  const [data, setData] = useState<FaqDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [fromFallback, setFromFallback] = useState(false);
  const request = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    request.current?.abort();
    if (!path || !id) {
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
      const next = await api<FaqDetail>(path, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setData(next);
      setFromFallback(false);
    } catch (err) {
      if (controller.signal.aborted) return;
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
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [path, id]);

  useEffect(() => {
    setData(null);
    void reload();
    return () => request.current?.abort();
  }, [reload]);

  return { data, error, loading, reload, fromFallback };
}
