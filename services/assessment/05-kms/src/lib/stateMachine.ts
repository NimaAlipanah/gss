export const KNOWLEDGE_STATES = [
  "DRAFT","PENDING_BRANCH","UNDER_REVIEW","RETURNED","RE_REVIEW","REJECTED",
  "PENDING_MERGE","MERGED","PUBLISHED","EXPIRING","REVIEWING","ARCHIVED","BLOCKED",
  "RETURN_DEADLINE_EXPIRED","AUTO_REJECTED","AUTO_BLOCKED_REPORTS","COMMERCIAL_PENDING",
] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATES)[number];

/** SoT: WORKFLOW_RUNTIME_CONTRACT §4.2 — mirror validator only (contract §1.4). */
const TRANSITIONS: Record<string, KnowledgeStatus[]> = {
  DRAFT: ["PENDING_BRANCH", "UNDER_REVIEW"], // e.submit_proposed_branch, e.submit_standard
  // e.branch_approve / e.branch_reject_continue: two §4.2 triggers, same from→to pair
  PENDING_BRANCH: ["UNDER_REVIEW"],
  UNDER_REVIEW: ["PUBLISHED", "REJECTED", "RETURNED", "PENDING_MERGE"], // e.publish_all_approved, e.reject_final, e.return, e.propose_merge
  RETURNED: ["RE_REVIEW", "RETURN_DEADLINE_EXPIRED"], // e.resubmit, e.correction_expired
  RE_REVIEW: ["UNDER_REVIEW", "REJECTED"], // e.rereview_to_under, e.rereview_reject
  PENDING_MERGE: ["MERGED"], // e.merge_apply
  PUBLISHED: ["EXPIRING", "BLOCKED", "AUTO_BLOCKED_REPORTS"], // e.lifecycle_expiring, e.report_block, e.auto_block_reports
  EXPIRING: ["REVIEWING"], // e.lifecycle_reviewing
  REVIEWING: ["PUBLISHED", "ARCHIVED"], // e.lifecycle_extend, e.lifecycle_archive, e.lifecycle_replace
  RETURN_DEADLINE_EXPIRED: ["RE_REVIEW", "AUTO_REJECTED"], // e.majority_rereview, e.majority_auto_reject
};

export const TERMINAL: KnowledgeStatus[] = [
  "REJECTED",
  "MERGED",
  "ARCHIVED",
  "BLOCKED",
  "AUTO_REJECTED",
  "AUTO_BLOCKED_REPORTS",
];

/** D6: no admin bypass — only listed transitions. Mirror validator; Runtime is SoT. */
export function assertTransition(from: KnowledgeStatus, to: KnowledgeStatus): void {
  if (TERMINAL.includes(from)) throw Object.assign(new Error("terminal state"), { status: 409 });
  const allowed = TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw Object.assign(new Error(`گذار غیرمجاز: ${from} → ${to}`), { status: 409 });
  }
}

/** Map callback / Runtime event → derived domain status (never trust client status). */
export function statusFromFlowEvent(
  event: string,
  body: Record<string, unknown>,
  current: KnowledgeStatus
): KnowledgeStatus | null {
  const decision = String(body.decision || body.action || body.event_type || "").toUpperCase();
  switch (event) {
    case "knowledge-submitted": {
      // §4.2: only DRAFT→PENDING_BRANCH / DRAFT→UNDER_REVIEW. RETURNED→RE_REVIEW is
      // e.resubmit, driven by the Runtime (assertTransition gates: RETURNED→RE_REVIEW ok,
      // DRAFT→RE_REVIEW rejected), never derived here from a submit callback.
      if (decision === "SAVE_DRAFT") return "DRAFT";
      if (decision === "SUBMIT_PROPOSED" || body.proposed_branch === true) return "PENDING_BRANCH";
      if (current === "DRAFT") {
        return body.proposed_branch === true ? "PENDING_BRANCH" : "UNDER_REVIEW";
      }
      return null;
    }
    case "branch-decided":
      return "UNDER_REVIEW";
    case "review-decided": {
      if (decision === "REJECT_FINAL") return "REJECTED";
      if (decision === "RETURN") return "RETURNED";
      if (decision === "PROPOSE_MERGE") return "PENDING_MERGE";
      if (decision === "APPROVE" && current === "RE_REVIEW") return "UNDER_REVIEW";
      // single APPROVE under multi-expert: seat mark only — status via publish-applied
      return null;
    }
    case "publish-applied":
      return "PUBLISHED";
    case "merge-applied":
      return "MERGED";
    case "round-entered": {
      const round = String(body.round || body.target_status || "").toUpperCase();
      if (round === "RE_REVIEW") return "RE_REVIEW";
      return "UNDER_REVIEW";
    }
    case "expert-replaced":
    case "km-queue-opened":
    case "km-expert-limit-decided":
    case "sla-event":
      return null; // no domain status change (or ops fields only)
    case "correction-deadline":
      return "RETURN_DEADLINE_EXPIRED";
    case "majority-resolved": {
      if (decision === "MAJORITY" || decision === "MAJORITY_REREVIEW") return "RE_REVIEW";
      if (decision === "AUTO_REJECT" || decision === "AUTO_REJECTED") return "AUTO_REJECTED";
      return null;
    }
    case "lifecycle-transition": {
      if (decision === "LIFECYCLE_EXPIRING" || decision === "EXPIRING") return "EXPIRING";
      if (decision === "START_REVIEWING" || decision === "REVIEWING") return "REVIEWING";
      if (decision === "EXTEND") return "PUBLISHED";
      if (decision === "ARCHIVE" || decision === "REPLACE") return "ARCHIVED";
      return null;
    }
    case "content-report-decided": {
      if (decision === "AUTO_BLOCK" || decision === "AUTO_BLOCKED_REPORTS") return "AUTO_BLOCKED_REPORTS";
      if (decision === "BLOCK" || decision === "REPORT_BLOCK") return "BLOCKED";
      return null;
    }
    default:
      return null;
  }
}
