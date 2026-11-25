"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Chart } from "@/components/charts";
import {
  cellFromReportError,
  REPORT_DASH_CODES,
  summarizeReportDashCells,
  type ReportDashCell,
  type ReportDashCode,
  type ReportPayload as BaseReportPayload,
} from "./reportsDashFetch";

export type ReportPayload = Omit<BaseReportPayload, "chart"> & { chart: Chart | null };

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

export type DashDenials = Partial<Record<ReportDashCode, string>>;

async function fetchOne(code: ReportDashCode, year: string): Promise<ReportDashCell> {
  try {
    const report = await api<ReportPayload>(`/api/reports/${code}?year=${encodeURIComponent(year)}`);
    return { kind: "data", report };
  } catch (err) {
    return cellFromReportError(err);
  }
}

function bundleFromCells(cells: ReportDashCell[]): { data: DashBundle; denials: DashDenials } {
  const data = {} as DashBundle;
  const denials: DashDenials = {};
  REPORT_DASH_CODES.forEach((code, i) => {
    const cell = cells[i]!;
    if (cell.kind === "data") {
      data[code] = cell.report;
    } else {
      data[code] = null;
      if (cell.kind === "forbidden") denials[code] = cell.message;
    }
  });
  return { data, denials };
}

export function useReportsDash(year: string) {
  const [data, setData] = useState<DashBundle | null>(null);
  const [denials, setDenials] = useState<DashDenials>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authDenied, setAuthDenied] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAuthDenied(false);
    try {
      const cells = await Promise.all(REPORT_DASH_CODES.map((code) => fetchOne(code, year)));
      const summary = summarizeReportDashCells(cells);
      const { data: next, denials: nextDenials } = bundleFromCells(cells);
      setDenials(nextDenials);
      setAuthDenied(summary.authDenied);
      if (summary.allForbidden) {
        setData(null);
        setError(summary.banner);
      } else {
        setData(next);
        setError(summary.banner);
      }
    } catch (err) {
      setData(null);
      setDenials({});
      setAuthDenied(false);
      setError(err instanceof Error ? err.message : "خطا در دریافت داشبورد گزارش‌ها");
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, denials, authDenied, loading, error, reload };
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
