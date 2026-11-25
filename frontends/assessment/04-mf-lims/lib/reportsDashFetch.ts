import { ApiError } from "./api";

/** Minimal report shape for empty/auth classification (chart typed loosely to avoid UI import cycle). */
export type ReportPayload = {
  title: string;
  chart: { type?: string; value?: number; series?: { points?: { y: number }[] }[]; points?: { label: string; value: number }[] } | null;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  summary: { count: number };
};

export const REPORT_DASH_CODES = ["G1", "SLA", "G5", "G5B", "TREND", "PARETO", "EXPERTS", "G6"] as const;
export type ReportDashCode = (typeof REPORT_DASH_CODES)[number];

export type ReportDashCell =
  | { kind: "data"; report: ReportPayload }
  | { kind: "forbidden"; message: string }
  | { kind: "failed"; message: string };

export function isReportAuthDenial(err: unknown): err is ApiError {
  return err instanceof ApiError && (err.status === 403 || err.status === 401 || err.code === "FORBIDDEN");
}

export function cellFromReportError(err: unknown): ReportDashCell {
  if (isReportAuthDenial(err)) {
    return {
      kind: "forbidden",
      message: err.message || "گزارش‌ها برای این نقش در دسترس نیست",
    };
  }
  return {
    kind: "failed",
    message: err instanceof Error ? err.message : "خطا در دریافت گزارش",
  };
}

export function summarizeReportDashCells(cells: ReportDashCell[]): {
  authDenied: boolean;
  allForbidden: boolean;
  allFailedOrForbidden: boolean;
  banner: string | null;
} {
  const forbidden = cells.filter((c) => c.kind === "forbidden");
  const failed = cells.filter((c) => c.kind === "failed");
  const data = cells.filter((c) => c.kind === "data");
  const allForbidden = forbidden.length === cells.length && cells.length > 0;
  const allFailedOrForbidden = data.length === 0 && cells.length > 0;
  const authDenied = forbidden.length > 0;
  let banner: string | null = null;
  if (allForbidden) {
    banner = forbidden[0]?.message || "گزارش‌ها برای این نقش در دسترس نیست";
  } else if (authDenied) {
    banner = "برخی گزارش‌ها برای نقش شما مجاز نیست.";
  } else if (allFailedOrForbidden && failed.length === cells.length) {
    banner = "دریافت گزارش‌ها انجام نشد.";
  }
  return { authDenied, allForbidden, allFailedOrForbidden, banner };
}

/** 200 payload with zero rows stays data — not auth denial. */
export function isEmptyReportPayload(report: ReportPayload): boolean {
  return report.summary.count === 0 && (!report.rows || report.rows.length === 0);
}
