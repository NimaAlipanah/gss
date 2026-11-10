import { STATUS_META, type Inquiry, type InquiryStatus, type RejectionCategory } from "@/types";
import { REJECTION_CATEGORY_LABELS } from "@/types";

export interface ReportFilters {
  year: string;
  province: string;
  categoryId: string;
  status: InquiryStatus | "all";
  dateFrom: string;
  dateTo: string;
  trackingCode: string;
  archived: "all" | "archived" | "active";
}

export const EMPTY_REPORT_FILTERS: ReportFilters = {
  year: "۱۴۰۴",
  province: "all",
  categoryId: "all",
  status: "all",
  dateFrom: "",
  dateTo: "",
  trackingCode: "",
  archived: "all",
};

export function applyReportFilters(inquiries: Inquiry[], filters: ReportFilters): Inquiry[] {
  return inquiries.filter((item) => {
    if (filters.archived === "archived" && !item.is_archived) return false;
    if (filters.archived === "active" && item.is_archived) return false;
    if (filters.province !== "all" && item.province !== filters.province) return false;
    if (filters.categoryId !== "all" && item.category_id !== filters.categoryId) return false;
    if (filters.status !== "all" && item.status !== filters.status) return false;
    if (filters.trackingCode.trim() && !item.tracking_code.includes(filters.trackingCode.trim())) {
      return false;
    }
    if (filters.dateFrom && item.created_at_jalali < filters.dateFrom) return false;
    if (filters.dateTo && item.created_at_jalali > `${filters.dateTo} ۹۹:۹۹`) return false;
    if (filters.year && !item.created_at_jalali.startsWith(filters.year)) return false;
    return true;
  });
}

export function statusDistribution(inquiries: Inquiry[]) {
  const statuses: InquiryStatus[] = [
    "USER_SUBMITTED",
    "DRAFT",
    "PENDING",
    "RETURNED",
    "APPROVED",
    "PUBLISHED",
    "REJECTED",
    "EXPIRED",
  ];
  return statuses.map((status) => ({
    status,
    code: STATUS_META[status].code,
    label: STATUS_META[status].label,
    value: inquiries.filter((i) => i.status === status).length,
  }));
}

export function computeExecutiveKpis(inquiries: Inquiry[]) {
  const active = inquiries.filter((i) =>
    ["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"].includes(i.status),
  );
  const closed = inquiries.filter((i) =>
    ["PUBLISHED", "REJECTED", "EXPIRED"].includes(i.status),
  );
  const published = inquiries.filter((i) => i.status === "PUBLISHED");
  const rejected = inquiries.filter((i) => i.status === "REJECTED");
  const expired = inquiries.filter((i) => i.status === "EXPIRED");
  const closedCount = Math.max(1, closed.length);

  const avgDays =
    published.length === 0
      ? 0
      : published.reduce((sum, i) => sum + i.total_days_elapsed, 0) / published.length;

  const slaOk = closed.filter((i) => i.total_days_elapsed <= 30).length;
  const slaCompliance = Math.round((slaOk / closedCount) * 100);

  return {
    activeCount: active.length,
    publicationRate: Math.round((published.length / closedCount) * 100),
    rejectionRate: Math.round((rejected.length / closedCount) * 100),
    expirationRate: Math.round((expired.length / closedCount) * 100),
    avgResolutionDays: Number(avgDays.toFixed(1)),
    slaCompliance,
  };
}

export function expertWorkload(inquiries: Inquiry[]) {
  const map = new Map<string, number>();
  inquiries
    .filter((i) => ["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"].includes(i.status))
    .forEach((i) => {
      const key = i.assigned_expert_name ?? "بدون مسئول";
      map.set(key, (map.get(key) ?? 0) + 1);
    });
  return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
}

export function criticalSlaRows(inquiries: Inquiry[]) {
  return inquiries
    .filter(
      (i) =>
        !i.is_archived &&
        ["USER_SUBMITTED", "DRAFT", "PENDING", "RETURNED"].includes(i.status) &&
        i.total_days_elapsed >= 20,
    )
    .map((i) => ({
      ...i,
      remainingDays: Math.max(0, 30 - i.total_days_elapsed),
      alertLevel: 30 - i.total_days_elapsed < 5 ? "danger" : "warning",
    }))
    .sort((a, b) => a.remainingDays - b.remainingDays);
}

export function rejectionBreakdown(inquiries: Inquiry[]) {
  const rejected = inquiries.filter((i) => i.status === "REJECTED");
  const map = new Map<string, number>();
  rejected.forEach((i) => {
    const key = i.rejection_category
      ? REJECTION_CATEGORY_LABELS[i.rejection_category as RejectionCategory]
      : "سایر";
    map.set(key, (map.get(key) ?? 0) + 1);
  });
  const total = Math.max(1, rejected.length);
  let cumulative = 0;
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .map((row) => {
      cumulative += row.value;
      return {
        ...row,
        percent: Math.round((row.value / total) * 100),
        cumulativePercent: Math.round((cumulative / total) * 100),
      };
    });
}

export function provinceRadar(inquiries: Inquiry[]) {
  const provinces = Array.from(new Set(inquiries.map((i) => i.province)));
  return provinces.map((province) => {
    const rows = inquiries.filter((i) => i.province === province);
    const closed = rows.filter((i) => ["PUBLISHED", "REJECTED", "EXPIRED"].includes(i.status));
    const published = rows.filter((i) => i.status === "PUBLISHED").length;
    const rejected = rows.filter((i) => i.status === "REJECTED").length;
    const closedCount = Math.max(1, closed.length);
    const avgDays =
      closed.length === 0
        ? 0
        : closed.reduce((s, i) => s + i.total_days_elapsed, 0) / closed.length;
    const sla = Math.round(
      (closed.filter((i) => i.total_days_elapsed <= 30).length / closedCount) * 100,
    );
    return {
      province,
      total: rows.length,
      publicationRate: Math.round((published / closedCount) * 100),
      rejectionRate: Math.round((rejected / closedCount) * 100),
      avgDays: Number(avgDays.toFixed(1)),
      sla,
    };
  });
}

export function faqUsage(inquiries: Inquiry[]) {
  return inquiries
    .filter((i) => i.status === "PUBLISHED")
    .map((i) => ({
      id: i.id,
      title: i.title,
      views: i.view_count,
      useful: i.useful_count,
      category: i.category_title,
    }))
    .sort((a, b) => b.views - a.views);
}

export function monthlyTrend(inquiries: Inquiry[]) {
  const buckets = new Map<string, { registered: number; published: number }>();
  inquiries.forEach((i) => {
    const month = i.created_at_jalali.slice(0, 7);
    const current = buckets.get(month) ?? { registered: 0, published: 0 };
    current.registered += 1;
    if (i.status === "PUBLISHED") current.published += 1;
    buckets.set(month, current);
  });
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b, "fa"))
    .map(([month, values]) => ({ month, ...values }));
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob(["\uFEFF" + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Record<string, string | number>[]) {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`).join(","),
    ),
  ];
  return lines.join("\n");
}
