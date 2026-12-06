import type { SxProps, Theme } from "@mui/material";
import { DANGER, INFO, NEUTRAL, SUCCESS, WARNING } from "../theme/kmsColors";

export type StatusMarker = "dot" | "dash" | "clock" | "lock" | null;

export type StatusMeta = {
  label: string;
  bg: string;
  text: string;
  marker: StatusMarker;
};

/** Soft-fill map for KMS knowledge statuses (cobalt/alabaster redesign). */
export const STATUS_META: Record<string, StatusMeta> = {
  DRAFT: { label: "پیش‌نویس", bg: NEUTRAL.bg, text: NEUTRAL.text, marker: "dot" },
  PENDING_BRANCH: { label: "در انتظار شاخه", bg: INFO.bg, text: INFO.text, marker: null },
  UNDER_REVIEW: { label: "در داوری", bg: INFO.bg, text: INFO.text, marker: null },
  RE_REVIEW: { label: "داوری مجدد", bg: INFO.bg, text: INFO.text, marker: "dash" },
  REVIEWING: { label: "بازبینی انقضا", bg: INFO.bg, text: INFO.text, marker: "clock" },
  RETURNED: { label: "بازگردانده‌شده", bg: WARNING.bg, text: WARNING.text, marker: null },
  PENDING_MERGE: { label: "در انتظار ادغام", bg: WARNING.bg, text: WARNING.text, marker: null },
  MERGED: { label: "ادغام‌شده", bg: NEUTRAL.bg, text: "#334155", marker: null },
  PUBLISHED: { label: "منتشرشده", bg: SUCCESS.bg, text: SUCCESS.text, marker: null },
  EXPIRING: { label: "رو به انقضا", bg: "#FFEDD5", text: "#C2410C", marker: null },
  ARCHIVED: { label: "آرشیو", bg: "#F5F5F4", text: "#57534E", marker: null },
  REJECTED: { label: "رد نهایی", bg: DANGER.bg, text: DANGER.text, marker: null },
  BLOCKED: { label: "مسدود", bg: DANGER.bg, text: DANGER.text, marker: "lock" },
  RETURN_DEADLINE_EXPIRED: { label: "مهلت اصلاح گذشته", bg: DANGER.bg, text: "#7F1D1D", marker: null },
  AUTO_REJECTED: { label: "رد خودکار", bg: DANGER.border, text: DANGER.text, marker: null },
  AUTO_BLOCKED_REPORTS: { label: "مسدود خودکار گزارش‌ها", bg: DANGER.border, text: "#7F1D1D", marker: null },
  COMMERCIAL_PENDING: { label: "انتظار تجاری", bg: "#F3E8FF", text: "#6B21A8", marker: null },
};

export function getStatusMeta(status: string): StatusMeta {
  return STATUS_META[status] || { label: status, bg: NEUTRAL.bg, text: NEUTRAL.text, marker: null };
}

export function statusChipSx(status: string): SxProps<Theme> {
  const m = getStatusMeta(status);
  return {
    bgcolor: m.bg,
    color: m.text,
    fontWeight: 600,
    border: m.marker === "dash" ? `1px dashed ${m.text}` : "none",
    "& .MuiChip-label": { px: 1 },
  };
}
