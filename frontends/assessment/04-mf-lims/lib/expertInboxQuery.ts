/**
 * Expert inbox query builder.
 * «جدید» = BE queue=incoming (SUBMITTED + unassigned), not status=SUBMITTED alone
 * (assigned-but-still-SUBMITTED must not pollute the new pool).
 */

export const EXPERT_INBOX_ALL_STATUS = "SUBMITTED,IN_REVIEW,RETURNED";

export type ExpertInboxTab = "all" | "incoming" | "in_review" | "returned";

export const EXPERT_INBOX_TABS: ReadonlyArray<{ key: ExpertInboxTab; label: string }> = [
  { key: "all", label: "همه" },
  { key: "incoming", label: "جدید" },
  { key: "in_review", label: "در حال بررسی" },
  { key: "returned", label: "بازگشتی" },
];

export function buildExpertInboxQuery(input: {
  tab: ExpertInboxTab;
  q?: string;
  page?: number;
  sort?: string;
}): string {
  const params = new URLSearchParams();
  params.set("sort", input.sort ?? "sla");
  params.set("page", String(input.page ?? 1));
  params.set("q", input.q ?? "");
  if (input.tab === "incoming") {
    params.set("queue", "incoming");
  } else if (input.tab === "all") {
    params.set("status", EXPERT_INBOX_ALL_STATUS);
  } else if (input.tab === "in_review") {
    params.set("status", "IN_REVIEW");
  } else if (input.tab === "returned") {
    params.set("status", "RETURNED");
  }
  return params.toString();
}
