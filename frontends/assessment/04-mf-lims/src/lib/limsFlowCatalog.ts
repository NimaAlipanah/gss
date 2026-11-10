/**
 * قرارداد کانونی LIMS ↔ Flow Runtime
 * باید با specs/medu-apps/legal/lims/runtime هم‌خوان بماند.
 */
import type { InquiryStatus } from "@/types";

export const LIMS_INQUIRY_FLOW_KEY = "lims.inquiry.lifecycle.v1" as const;

export const LIMS_FORM_KEYS = {
  submit: "lims.inquiry.submit.form.v1",
  expertAnswer: "lims.inquiry.expert.answer.form.v1",
  managerReview: "lims.inquiry.manager.review.form.v1",
} as const;

/** نودهای گراف فلو (task.form / task.send / terminal) */
export const LIMS_FLOW_NODES = {
  start: "start",
  userSubmit: "user_submit",
  expertWork: "expert_work",
  managerGate: "manager_gate",
  publish: "publish",
  expire: "expire",
  endPublished: "end_published",
  endRejected: "end_rejected",
  endExpired: "end_expired",
  endCancelled: "end_cancelled",
} as const;

export type LimsFlowNodeId = (typeof LIMS_FLOW_NODES)[keyof typeof LIMS_FLOW_NODES];

/** تصمیم‌های مجاز مطابق form/flow specs */
export const LIMS_DECISIONS = {
  SUBMIT: "SUBMIT",
  SAVE_DRAFT: "SAVE_DRAFT",
  CANCEL: "CANCEL",
  SUBMIT_TO_MANAGER: "SUBMIT_TO_MANAGER",
  REJECT: "REJECT",
  APPROVE: "APPROVE",
  RETURN: "RETURN",
  PUBLISH: "PUBLISH",
  EXPIRE: "EXPIRE",
  CLAIM: "CLAIM",
} as const;

export type LimsDecision = (typeof LIMS_DECISIONS)[keyof typeof LIMS_DECISIONS];

/**
 * نگاشت وضعیت دامنه (PRD S1–S8) → نود فعال فلو
 * هم‌تراز با businessState در flow-spec
 */
export const STATUS_TO_FLOW_NODE: Record<InquiryStatus, LimsFlowNodeId> = {
  USER_SUBMITTED: LIMS_FLOW_NODES.expertWork,
  DRAFT: LIMS_FLOW_NODES.expertWork,
  RETURNED: LIMS_FLOW_NODES.expertWork,
  PENDING: LIMS_FLOW_NODES.managerGate,
  APPROVED: LIMS_FLOW_NODES.publish,
  PUBLISHED: LIMS_FLOW_NODES.endPublished,
  REJECTED: LIMS_FLOW_NODES.endRejected,
  EXPIRED: LIMS_FLOW_NODES.endExpired,
};

export const FLOW_NODE_LABELS_FA: Record<LimsFlowNodeId, string> = {
  start: "شروع",
  user_submit: "ثبت استعلام",
  expert_work: "بررسی کارشناس حقوقی",
  manager_gate: "تأیید مدیرکل حقوقی",
  publish: "انتشار پاسخ",
  expire: "انقضای مهلت",
  end_published: "پاسخ نهایی (منتشرشده)",
  end_rejected: "پایان — رد شده",
  end_expired: "پایان — منقضی",
  end_cancelled: "پایان — انصراف",
};

/** ترتیب نمایش استپر UX از روی نودهای اصلی فلو */
export const LIMS_STEPPER_NODE_ORDER: LimsFlowNodeId[] = [
  LIMS_FLOW_NODES.userSubmit,
  LIMS_FLOW_NODES.expertWork,
  LIMS_FLOW_NODES.managerGate,
  LIMS_FLOW_NODES.publish,
];

export const FORM_DECISIONS: Record<keyof typeof LIMS_FORM_KEYS, readonly string[]> = {
  submit: [LIMS_DECISIONS.SUBMIT, LIMS_DECISIONS.SAVE_DRAFT, LIMS_DECISIONS.CANCEL],
  expertAnswer: [
    LIMS_DECISIONS.SAVE_DRAFT,
    LIMS_DECISIONS.SUBMIT_TO_MANAGER,
    LIMS_DECISIONS.REJECT,
  ],
  managerReview: [LIMS_DECISIONS.APPROVE, LIMS_DECISIONS.RETURN, LIMS_DECISIONS.REJECT],
};

export function isLimsDecisionAllowed(
  form: keyof typeof LIMS_FORM_KEYS,
  decision: string,
): boolean {
  return (FORM_DECISIONS[form] as readonly string[]).includes(decision);
}

export function newFlowInstanceId(inquiryId: string): string {
  return `flow-lims-${inquiryId}-${Date.now().toString(36)}`;
}

export function withFlowMirror<T extends { status: InquiryStatus; id: string }>(
  inquiry: T,
  patch?: Partial<{
    flow_key: string;
    flow_instance_id: string;
    flow_current_node: LimsFlowNodeId;
    flow_last_decision: string;
  }>,
): T & {
  flow_key: string;
  flow_instance_id: string;
  flow_current_node: LimsFlowNodeId;
  flow_last_decision?: string;
} {
  return {
    ...inquiry,
    flow_key: patch?.flow_key ?? LIMS_INQUIRY_FLOW_KEY,
    flow_instance_id:
      patch?.flow_instance_id ??
      (inquiry as { flow_instance_id?: string }).flow_instance_id ??
      newFlowInstanceId(inquiry.id),
    flow_current_node: patch?.flow_current_node ?? STATUS_TO_FLOW_NODE[inquiry.status],
    flow_last_decision:
      patch?.flow_last_decision ?? (inquiry as { flow_last_decision?: string }).flow_last_decision,
  };
}
