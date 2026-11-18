"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Chart } from "@/components/charts";

export type ReportPayload = {
  title: string;
  chart: Chart | null;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  summary: { count: number };
};

export type DashBundle = {
  G1: ReportPayload | null;
  SLA: ReportPayload | null;
  G5: ReportPayload | null;
  G5B: ReportPayload | null;
  TREND: ReportPayload | null;
  PARETO: ReportPayload | null;
  EXPERTS: ReportPayload | null;
  G6: ReportPayload | null;
};

const CODES = ["G1", "SLA", "G5", "G5B", "TREND", "PARETO", "EXPERTS", "G6"] as const;

type Code = (typeof CODES)[number];

async function fetchOne(code: Code, year: string): Promise<ReportPayload | null> {
  try {
    return await api<ReportPayload>(`/api/reports/${code}?year=${encodeURIComponent(year)}`);
  } catch {
    return null;
  }
}

export function useReportsDash(year: string) {
  const [data, setData] = useState<DashBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(CODES.map((code) => fetchOne(code, year)));
      const next = Object.fromEntries(CODES.map((code, i) => [code, results[i]])) as DashBundle;
      setData(next);
      if (results.every((item) => item === null)) {
        setError("دریافت گزارش‌ها انجام نشد.");
      }
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "خطا در دریافت داشبورد گزارش‌ها");
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

export function avgDaysFromG5(rows: ReportPayload["rows"] | undefined): number | null {
  if (!rows?.length) return null;
  const values = rows
    .map((row) => row.days)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function slaPercent(report: ReportPayload | null): number | null {
  if (!report?.chart || report.chart.type !== "gauge") return null;
  const value = report.chart.value;
  return typeof value === "number" ? value : null;
}

/** Y values from TREND series — for sparkline only when ≥2 real points. */
export function trendSparkValues(report: ReportPayload | null): number[] | undefined {
  const pts = report?.chart?.series?.[0]?.points;
  if (!pts || pts.length < 2) return undefined;
  const values = pts.map((p) => p.y).filter((y) => typeof y === "number" && Number.isFinite(y));
  return values.length >= 2 ? values : undefined;
}

/** MoM delta from last two consecutive TREND points only — never invent. */
export function trendDeltaFromPoints(
  report: ReportPayload | null,
): { abs: number; pct: number } | null {
  const pts = report?.chart?.series?.[0]?.points;
  if (!pts || pts.length < 2) return null;
  const prev = pts[pts.length - 2]?.y;
  const last = pts[pts.length - 1]?.y;
  if (typeof prev !== "number" || typeof last !== "number") return null;
  if (!Number.isFinite(prev) || !Number.isFinite(last) || prev === 0) return null;
  const abs = last - prev;
  return { abs, pct: (abs / prev) * 100 };
}
