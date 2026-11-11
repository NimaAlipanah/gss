import { getExpertSlaTone, getTotalCycleTone, type SlaTone } from "@/lib/sla";
import type { Inquiry, InquirySource, LegalCategorySlug, UserComment } from "@/types";

const SLA_URGENCY: Record<SlaTone, number> = {
  safe: 0,
  warning: 1,
  danger: 2,
  expired: 3,
};

/** رتبه فوریت SLA کارشناس / چرخه کل — برای near-breach. */
export function expertSlaUrgencyRank(inquiry: Inquiry): number {
  return Math.max(
    SLA_URGENCY[getExpertSlaTone(inquiry.sla_elapsed_hours)],
    SLA_URGENCY[getTotalCycleTone(inquiry.total_days_elapsed)],
  );
}

/**
 * مرتب‌سازی پیش‌فرض کارتابل کارشناس:
 * RETURNED → near-breach SLA → جدیدترین → id پایدار.
 */
export function sortExpertInboxInquiries(rows: Inquiry[]): Inquiry[] {
  return [...rows].sort((a, b) => {
    const returnedA = a.status === "RETURNED" ? 1 : 0;
    const returnedB = b.status === "RETURNED" ? 1 : 0;
    if (returnedA !== returnedB) return returnedB - returnedA;

    const urgA = expertSlaUrgencyRank(a);
    const urgB = expertSlaUrgencyRank(b);
    if (urgA !== urgB) return urgB - urgA;

    if (a.created_at_jalali !== b.created_at_jalali) {
      return a.created_at_jalali < b.created_at_jalali ? 1 : -1;
    }
    if (a.id === b.id) return 0;
    return a.id < b.id ? 1 : -1;
  });
}

/**
 * تب‌های کارتابل کارشناس — فقط فیلتر UI؛ وضعیت lifecycle عوض نمی‌شود.
 * `drafts` فقط alias سازگاری URL قدیمی است (DRAFT+RETURNED).
 */
export type ExpertInboxTab =
  | "inbox"
  | "unassigned"
  | "in_review"
  | "returned"
  | "outbox"
  | "comments"
  | "drafts";

export type ExpertInquiryTab = Exclude<ExpertInboxTab, "comments">;

export interface ExpertFilters {
  categorySlug: LegalCategorySlug | "all";
  trackingCode: string;
  source: InquirySource | "all";
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_EXPERT_FILTERS: ExpertFilters = {
  categorySlug: "all",
  trackingCode: "",
  source: "all",
  dateFrom: "",
  dateTo: "",
};

/** تب‌های قابل کلیک در UI (بدون alias قدیمی drafts). */
export const EXPERT_INBOX_TABS: Exclude<ExpertInboxTab, "drafts">[] = [
  "inbox",
  "unassigned",
  "in_review",
  "returned",
  "outbox",
  "comments",
];

/** دامنه کارشناس برای scoping صف‌ها — فقط فیلدهای موجود. */
export type ExpertDomainScope = {
  province?: string;
};

export function filterExpertInquiries(
  inquiries: Inquiry[],
  tab: ExpertInquiryTab,
  expertId: string,
  filters: ExpertFilters,
  domain?: ExpertDomainScope,
): Inquiry[] {
  return inquiries.filter((item) => {
    if (item.is_archived) return false;

    const tabOk = (() => {
      switch (tab) {
        case "inbox":
          // وارده: فقط USER_SUBMITTED تخصیص‌یافته به این کارشناس (نه کار دیگران)
          return item.assigned_expert_id === expertId && item.status === "USER_SUBMITTED";
        case "unassigned":
          // صف حوزه/بدون مسئول — fallback وقتی auto-assign کارشناس پیدا نکرد
          // scoping استان حوزه کارشناس (اگر داده شده)
          if (item.status !== "USER_SUBMITTED" || item.assigned_expert_id) return false;
          if (domain?.province && item.province !== domain.province) return false;
          return true;
        case "in_review":
          // فقط DRAFT خودم — پرونده در حال بررسی کارشناس دیگر دیده نمی‌شود
          return item.assigned_expert_id === expertId && item.status === "DRAFT";
        case "returned":
          return item.assigned_expert_id === expertId && item.status === "RETURNED";
        case "drafts":
          // alias سازگاری: DRAFT + RETURNED
          return (
            item.assigned_expert_id === expertId &&
            (item.status === "DRAFT" || item.status === "RETURNED")
          );
        case "outbox":
          return item.assigned_expert_id === expertId && item.status === "PENDING";
        default:
          return false;
      }
    })();

    if (!tabOk) return false;
    if (filters.categorySlug !== "all" && item.category_slug !== filters.categorySlug) return false;
    if (filters.source !== "all" && item.source !== filters.source) return false;
    if (
      filters.trackingCode.trim() &&
      !item.tracking_code.includes(filters.trackingCode.trim()) &&
      !item.id.includes(filters.trackingCode.trim())
    ) {
      return false;
    }
    if (filters.dateFrom && item.created_at_jalali < filters.dateFrom) return false;
    if (filters.dateTo && item.created_at_jalali > `${filters.dateTo} ۹۹:۹۹`) return false;
    return true;
  });
}

export function filterExpertComments(comments: UserComment[]): UserComment[] {
  return comments.filter((c) => c.status === "PENDING_EXPERT");
}

export const EXPERT_TAB_LABELS: Record<ExpertInboxTab, string> = {
  inbox: "وارده",
  unassigned: "صف حوزه / بدون مسئول",
  in_review: "در حال بررسی",
  returned: "بازگشتی",
  outbox: "صادره / در انتظار تأیید",
  comments: "نظرات",
  drafts: "پیش‌نویس‌ها و بازگشتی‌ها",
};

/** نرمال‌سازی query ?tab= — drafts قدیمی → in_review */
export function normalizeExpertTab(value: string | null | undefined): Exclude<ExpertInboxTab, "drafts"> {
  if (value === "drafts") return "in_review";
  if (
    value === "inbox" ||
    value === "unassigned" ||
    value === "in_review" ||
    value === "returned" ||
    value === "outbox" ||
    value === "comments"
  ) {
    return value;
  }
  return "inbox";
}
