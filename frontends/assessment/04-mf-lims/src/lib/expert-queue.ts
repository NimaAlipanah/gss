import type { Inquiry, InquirySource, LegalCategorySlug, UserComment } from "@/types";

export type ExpertInboxTab = "inbox" | "unassigned" | "drafts" | "outbox" | "comments";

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

export function filterExpertInquiries(
  inquiries: Inquiry[],
  tab: Exclude<ExpertInboxTab, "comments">,
  expertId: string,
  filters: ExpertFilters,
): Inquiry[] {
  return inquiries.filter((item) => {
    if (item.is_archived) return false;

    const tabOk = (() => {
      switch (tab) {
        case "inbox":
          // DRAFT/S2 هرگز در وارده نیست — فقط پرونده‌های ثبت‌شدهٔ تخصیص‌یافته
          return item.assigned_expert_id === expertId && item.status === "USER_SUBMITTED";
        case "unassigned":
          return item.status === "USER_SUBMITTED" && !item.assigned_expert_id;
        case "drafts":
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
  inbox: "کارتابل وارده",
  unassigned: "صف عمومی بدون مسئول",
  drafts: "پیش‌نویس‌ها و بازگشتی‌ها",
  outbox: "کارتابل صادره",
  comments: "نظرات کاربران",
};
