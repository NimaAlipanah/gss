/**
 * Ops reconcile for lims.inquiry.lifecycle.v1 ↔ domain inquiry.
 * Hot paths must not call heal — admin/script + env gate only.
 */
import { DomainError } from "../common/errors";

/** Node id → domain restStatus (from lims.inquiry.lifecycle.v1). */
export const FLOW_NODE_REST_STATUS: Record<string, string> = {
  register: "SUBMITTED",
  submitted: "SUBMITTED",
  in_review: "IN_REVIEW",
  pending_approval: "PENDING_APPROVAL",
  returned: "RETURNED",
  published: "PUBLISHED",
  unpublished: "UNPUBLISHED",
  end_rejected: "REJECTED",
  end_closed: "CLOSED",
  end_expired: "EXPIRED",
};

const TERMINAL_DB = new Set(["REJECTED", "CLOSED", "EXPIRED", "PUBLISHED", "UNPUBLISHED"]);
const TERMINAL_FLOW_NODES = new Set([
  "end_rejected",
  "end_closed",
  "end_expired",
  "published",
  "unpublished",
]);

/** task.send nodes that land domain via callback after APPROVE. */
export const APPROVE_CALLBACK_NODES = new Set([
  "side_effect_publish",
  "side_effect_pargar",
  "side_effect_close_answered",
]);

export type DesyncMode =
  | "aligned"
  | "flow_ahead_accept"
  | "approved_callback_stuck"
  | "db_ahead"
  | "terminal_mismatch"
  | "missing_instance"
  | "ambiguous"
  | "unsupported";

export type LastSubmission = {
  decision?: string;
  userId?: string;
  userRole?: string;
  nodeId?: string;
  submittedAt?: string;
};

export type DbInquirySnap = {
  id: string;
  trackingCode: string;
  status: string;
  assignedExpertId: string | null;
  rowVersion: number;
};

export type FlowSnap = {
  instanceId: string;
  currentNode: string;
  status: string;
  runtimeContext?: Record<string, unknown>;
};

export type DiagnoseResult = {
  mode: DesyncMode;
  healable: boolean;
  healClass: "ACCEPT_FLOW_AHEAD" | "APPROVED_PUBLISH_STUCK" | null;
  message: string;
  db: DbInquirySnap;
  flow: FlowSnap | null;
  expectedDbStatusFromFlow: string | null;
  lastSubmission: LastSubmission | null;
  proposedAssigneeId: string | null;
};

export type HealPlan =
  | { action: "noop"; reason: string }
  | {
      action: "set_in_review_assignee";
      assigneeId: string;
      fromStatus: "SUBMITTED";
      toStatus: "IN_REVIEW";
      decision: "ACCEPT";
    }
  | {
      action: "set_published";
      fromStatus: "APPROVED";
      toStatus: "PUBLISHED";
      /** After DB publish, retry flow advance so task.send can idempotent-complete. */
      retryFlowAdvance: boolean;
    }
  | { action: "refuse"; code: string; reason: string };

export function readLastSubmission(runtimeContext: Record<string, unknown> | undefined): LastSubmission | null {
  const raw = runtimeContext?.lastSubmission;
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  return {
    decision: typeof o.decision === "string" ? o.decision : undefined,
    userId: typeof o.userId === "string" ? o.userId : undefined,
    userRole: typeof o.userRole === "string" ? o.userRole : undefined,
    nodeId: typeof o.nodeId === "string" ? o.nodeId : undefined,
    submittedAt: typeof o.submittedAt === "string" ? o.submittedAt : undefined,
  };
}

export function diagnoseInquiryFlowSync(input: {
  db: DbInquirySnap;
  flow: FlowSnap | null;
}): DiagnoseResult {
  const { db, flow } = input;
  if (!flow) {
    return {
      mode: "missing_instance",
      healable: false,
      healClass: null,
      message: "نمونه فلو برای این پرونده یافت نشد",
      db,
      flow: null,
      expectedDbStatusFromFlow: null,
      lastSubmission: null,
      proposedAssigneeId: null,
    };
  }

  const lastSubmission = readLastSubmission(flow.runtimeContext);
  const expectedDbStatusFromFlow = FLOW_NODE_REST_STATUS[flow.currentNode] ?? null;
  const proposedAssigneeId =
    lastSubmission?.decision === "ACCEPT" && lastSubmission.userId ? lastSubmission.userId : null;

  const dbTerminal = TERMINAL_DB.has(db.status);
  const flowTerminal = TERMINAL_FLOW_NODES.has(flow.currentNode) || flow.status !== "ACTIVE";

  if (dbTerminal !== flowTerminal && expectedDbStatusFromFlow && db.status !== expectedDbStatusFromFlow) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "terminal_mismatch",
      healable: false,
      healClass: null,
      message: `عدم تطابق پایانی: DB=${db.status} flowNode=${flow.currentNode}`,
    });
  }

  if (expectedDbStatusFromFlow && db.status === expectedDbStatusFromFlow) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "aligned",
      healable: false,
      healClass: null,
      message: "دامنه و فلو هم‌ترازند",
    });
  }

  // Domain already PUBLISHED; flow still on task.send — root cause usually SEND_BASE_URL/secret (Platform env).
  if (db.status === "PUBLISHED" && APPROVE_CALLBACK_NODES.has(flow.currentNode)) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "db_ahead",
      healable: false,
      healClass: null,
      message:
        "DB=PUBLISHED ولی فلو روی task.send مانده — FLOW_RUNTIME_SEND_BASE_URL را Gateway بگذار و secret را یکی کن",
    });
  }

  // APPROVE landed in DB; task.send publish callback never completed (secret/baseUrl).
  if (db.status === "APPROVED" && APPROVE_CALLBACK_NODES.has(flow.currentNode)) {
    const publishPath =
      flow.currentNode === "side_effect_publish" || flow.currentNode === "side_effect_pargar";
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "approved_callback_stuck",
      healable: publishPath,
      healClass: publishPath ? "APPROVED_PUBLISH_STUCK" : null,
      message: publishPath
        ? "تأیید در DB هست ولی callback انتشار فلو گیر کرده — heal دامنه به PUBLISHED + retry advance"
        : "APPROVED روی نود close-answered گیر کرده — heal خودکار publish نیست",
    });
  }

  // Known residual: ACCEPT advanced flow to in_review; domain mutate never landed.
  if (
    db.status === "SUBMITTED" &&
    flow.currentNode === "in_review" &&
    lastSubmission?.decision === "ACCEPT" &&
    lastSubmission.userId
  ) {
    if (db.assignedExpertId && db.assignedExpertId !== lastSubmission.userId) {
      return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
        mode: "ambiguous",
        healable: false,
        healClass: null,
        message: "ACCEPT در فلو هست ولی assignee دامنه با userId ارسال‌کننده یکی نیست",
      });
    }
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "flow_ahead_accept",
      healable: true,
      healClass: "ACCEPT_FLOW_AHEAD",
      message: "فلو بعد از ACCEPT جلوتر از DB است (SUBMITTED → باید IN_REVIEW)",
    });
  }

  if (
    db.status === "SUBMITTED" &&
    flow.currentNode === "in_review" &&
    (!lastSubmission || lastSubmission.decision !== "ACCEPT" || !lastSubmission.userId)
  ) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, null, {
      mode: "ambiguous",
      healable: false,
      healClass: null,
      message: "نود in_review با DB=SUBMITTED بدون lastSubmission.ACCEPT+userId قابل heal نیست",
    });
  }

  if (expectedDbStatusFromFlow && statusRank(db.status) > statusRank(expectedDbStatusFromFlow)) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "db_ahead",
      healable: false,
      healClass: null,
      message: "DB جلوتر از فلو است — heal خودکار نیست؛ cancel/restart دستی فلو را در نظر بگیر",
    });
  }

  if (expectedDbStatusFromFlow && statusRank(db.status) < statusRank(expectedDbStatusFromFlow)) {
    return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
      mode: "unsupported",
      healable: false,
      healClass: null,
      message: `فلو جلوتر است ولی کلاس heal پشتیبانی‌شده نیست (DB=${db.status} expect=${expectedDbStatusFromFlow})`,
    });
  }

  return base(db, flow, lastSubmission, expectedDbStatusFromFlow, proposedAssigneeId, {
    mode: "ambiguous",
    healable: false,
    healClass: null,
    message: "سیگنال‌ها برای تشخیص قطعی کافی نیستند",
  });
}

function base(
  db: DbInquirySnap,
  flow: FlowSnap,
  lastSubmission: LastSubmission | null,
  expectedDbStatusFromFlow: string | null,
  proposedAssigneeId: string | null,
  partial: Pick<DiagnoseResult, "mode" | "healable" | "healClass" | "message">,
): DiagnoseResult {
  return { ...partial, db, flow, expectedDbStatusFromFlow, lastSubmission, proposedAssigneeId };
}

/** Rough lifecycle order for ahead/behind — unknown statuses rank 0. */
function statusRank(status: string): number {
  const order = [
    "SUBMITTED",
    "IN_REVIEW",
    "PENDING_APPROVAL",
    "RETURNED",
    "APPROVED",
    "PUBLISHED",
    "UNPUBLISHED",
    "REJECTED",
    "CLOSED",
    "EXPIRED",
  ];
  const i = order.indexOf(status);
  return i >= 0 ? i : 0;
}

/**
 * Build heal plan from diagnose + expert row existence.
 * Never invents assignee — only lastSubmission.userId when expert is valid.
 */
export function planAcceptDesyncHeal(
  diag: DiagnoseResult,
  expert: { id: string; active: boolean; role: string } | null,
): HealPlan {
  if (diag.mode === "aligned") {
    return { action: "noop", reason: "قبلاً هم‌تراز است" };
  }

  if (diag.mode === "approved_callback_stuck" && diag.healClass === "APPROVED_PUBLISH_STUCK") {
    if (diag.db.status !== "APPROVED") {
      return { action: "refuse", code: "STATUS", reason: "فقط APPROVED قابل heal انتشار است" };
    }
    return {
      action: "set_published",
      fromStatus: "APPROVED",
      toStatus: "PUBLISHED",
      retryFlowAdvance: true,
    };
  }

  if (diag.mode !== "flow_ahead_accept" || diag.healClass !== "ACCEPT_FLOW_AHEAD") {
    return { action: "refuse", code: "NOT_HEALABLE", reason: diag.message };
  }

  const assigneeId = diag.proposedAssigneeId;
  if (!assigneeId) {
    return { action: "refuse", code: "NO_ASSIGNEE", reason: "userId در lastSubmission نیست" };
  }
  if (!expert || !expert.active || expert.role !== "LEGAL_EXPERT" || expert.id !== assigneeId) {
    return {
      action: "refuse",
      code: "ASSIGNEE_INVALID",
      reason: "کارشناس lastSubmission در جدول کاربران معتبر نیست",
    };
  }
  if (diag.db.status !== "SUBMITTED") {
    return { action: "refuse", code: "STATUS", reason: "فقط SUBMITTED قابل heal کلاس ACCEPT است" };
  }
  if (diag.db.assignedExpertId && diag.db.assignedExpertId !== assigneeId) {
    return { action: "refuse", code: "ASSIGNEE_CONFLICT", reason: "assignee دامنه با فلو تعارض دارد" };
  }

  return {
    action: "set_in_review_assignee",
    assigneeId,
    fromStatus: "SUBMITTED",
    toStatus: "IN_REVIEW",
    decision: "ACCEPT",
  };
}

/** Prod heal requires explicit LIMS_RECONCILE_HEAL=1. Non-prod always allowed for ADMIN callers. */
export function assertReconcileHealAllowed(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV === "production" && env.LIMS_RECONCILE_HEAL !== "1") {
    throw new DomainError(
      "heal تطبیق فلو در production فقط با LIMS_RECONCILE_HEAL=1 مجاز است",
      403,
      "RECONCILE_DISABLED",
    );
  }
}
