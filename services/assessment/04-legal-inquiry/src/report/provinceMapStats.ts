import { InquiryStatus } from "@prisma/client";
import { CLOSED_STATUSES, slaLevel } from "@lims/shared";

export type ProvinceMapInquiry = {
  province: string | null;
  status: InquiryStatus;
  createdAt: Date;
};

export type ProvinceMapStats = {
  province: string;
  total: number;
  submitted: number;
  inReview: number;
  pendingApproval: number;
  returned: number;
  published: number;
  rejected: number;
  expired: number;
  atRisk: number;
  publicationRate: number;
};

export function provinceStats(province: string, rows: ProvinceMapInquiry[], totalDays: number): ProvinceMapStats {
  const closed = rows.filter((row) => CLOSED_STATUSES.includes(row.status));
  const published = rows.filter((row) => row.status === "PUBLISHED").length;
  const atRisk = rows.filter(
    (row) => !CLOSED_STATUSES.includes(row.status) && slaLevel(row.createdAt, row.status, totalDays) === "red",
  ).length;
  return {
    province,
    total: rows.length,
    submitted: rows.filter((row) => row.status === "SUBMITTED").length,
    inReview: rows.filter((row) => row.status === "IN_REVIEW").length,
    pendingApproval: rows.filter((row) => row.status === "PENDING_APPROVAL").length,
    returned: rows.filter((row) => row.status === "RETURNED").length,
    published,
    rejected: rows.filter((row) => row.status === "REJECTED").length,
    expired: rows.filter((row) => row.status === "EXPIRED").length,
    atRisk,
    publicationRate: closed.length ? Math.round((published / closed.length) * 100) : 0,
  };
}

export function buildProvinceMapPayload(rows: ProvinceMapInquiry[], year: number, totalDays: number) {
  const byProvince = new Map<string, ProvinceMapInquiry[]>();
  for (const row of rows) {
    const key = (row.province || "—").trim() || "—";
    const list = byProvince.get(key) ?? [];
    list.push(row);
    byProvince.set(key, list);
  }
  const provinces = [...byProvince.entries()]
    .map(([province, subset]) => provinceStats(province, subset, totalDays))
    .sort((a, b) => b.total - a.total || a.province.localeCompare(b.province, "fa"));
  return {
    year,
    national: provinceStats("کشوری", rows, totalDays),
    provinces,
  };
}
