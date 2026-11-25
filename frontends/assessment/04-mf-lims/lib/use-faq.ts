"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { bustInflightGet, shareInflightGet } from "./inflightGet";
import { resolveFaqDetailFailure, resolveFaqListFailure } from "./faqFetchPolicy";
import { env } from "@/src/env";
import type { FaqDetail, FaqListResponse } from "@/src/data/defaultFaqs";

/** لیست FAQ: فقط پاسخ API. Seed فقط با VITE_FAQ_DEMO_SEED=1. */
export function useFaqList(path: string) {
  const [data, setData] = useState<FaqListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const [authDenied, setAuthDenied] = useState(false);
  const gen = useRef(0);

  const applyFailure = useCallback(
    (err: unknown) => {
      const result = resolveFaqListFailure(err, path, env.FAQ_DEMO_SEED);
      if (result.ok) {
        setData(result.data);
        setFromFallback(true);
        setAuthDenied(false);
        setError(null);
        return;
      }
      setData(null);
      setFromFallback(false);
      setAuthDenied(result.authDenied);
      setError(result.error);
    },
    [path],
  );

  const reload = useCallback(async () => {
    const my = ++gen.current;
    bustInflightGet(path);
    setLoading(true);
    setError(null);
    setAuthDenied(false);
    try {
      const next = await shareInflightGet(path, () => api<FaqListResponse>(path));
      if (my !== gen.current) return;
      setData(next);
      setFromFallback(false);
      setAuthDenied(false);
    } catch (err) {
      if (my !== gen.current) return;
      applyFailure(err);
    } finally {
      if (my === gen.current) setLoading(false);
    }
  }, [path, applyFailure]);

  useEffect(() => {
    const my = ++gen.current;
    setData(null);
    setLoading(true);
    setError(null);
    setAuthDenied(false);
    void shareInflightGet(path, () => api<FaqListResponse>(path))
      .then((next) => {
        if (my !== gen.current) return;
        setData(next);
        setFromFallback(false);
        setAuthDenied(false);
        setLoading(false);
      })
      .catch((err) => {
        if (my !== gen.current) return;
        applyFailure(err);
        setLoading(false);
      });
    return () => {
      gen.current += 1;
    };
  }, [path, applyFailure]);

  return { data, error, loading, reload, fromFallback, authDenied };
}

/** جزئیات FAQ با همان سیاست (بدون seed پنهان روی 401). */
export function useFaqDetail(id: string | undefined) {
  const path = id ? `/api/faq/${id}` : null;
  const [data, setData] = useState<FaqDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [fromFallback, setFromFallback] = useState(false);
  const [authDenied, setAuthDenied] = useState(false);
  const gen = useRef(0);

  const applyFailure = useCallback(
    (err: unknown) => {
      if (!id) return;
      const result = resolveFaqDetailFailure(err, id, env.FAQ_DEMO_SEED);
      if (result.ok) {
        setData(result.data);
        setFromFallback(true);
        setAuthDenied(false);
        setError(null);
        return;
      }
      setData(null);
      setFromFallback(false);
      setAuthDenied(result.authDenied);
      setError(result.error);
    },
    [id],
  );

  const reload = useCallback(async () => {
    const my = ++gen.current;
    if (!path || !id) {
      setData(null);
      setError(null);
      setAuthDenied(false);
      setLoading(false);
      return;
    }
    bustInflightGet(path);
    setLoading(true);
    setError(null);
    setAuthDenied(false);
    try {
      const next = await shareInflightGet(path, () => api<FaqDetail>(path));
      if (my !== gen.current) return;
      setData(next);
      setFromFallback(false);
      setAuthDenied(false);
    } catch (err) {
      if (my !== gen.current) return;
      applyFailure(err);
    } finally {
      if (my === gen.current) setLoading(false);
    }
  }, [path, id, applyFailure]);

  useEffect(() => {
    const my = ++gen.current;
    if (!path || !id) {
      setData(null);
      setError(null);
      setAuthDenied(false);
      setLoading(false);
      return;
    }
    setData(null);
    setLoading(true);
    setError(null);
    setAuthDenied(false);
    void shareInflightGet(path, () => api<FaqDetail>(path))
      .then((next) => {
        if (my !== gen.current) return;
        setData(next);
        setFromFallback(false);
        setAuthDenied(false);
        setLoading(false);
      })
      .catch((err) => {
        if (my !== gen.current) return;
        applyFailure(err);
        setLoading(false);
      });
    return () => {
      gen.current += 1;
    };
  }, [path, id, applyFailure]);

  return { data, error, loading, reload, fromFallback, authDenied };
}
