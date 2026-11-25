/**
 * ارکستراسیون چرخه استعلام روی flow-runtime از روی اسپک lims.inquiry.lifecycle.v1.
 * تصمیم‌ها فقط با submit-form پیش می‌روند — بدون sync وضعیت از getInstance به DB.
 * restStatus اعلام‌شدهٔ مقصد تصمیم برای دامنهٔ محصول جداگانه نوشته می‌شود (نه آینهٔ runtime).
 */
import { APPLICANT_ROLES, type Role } from "@lims/shared";
import type { AuthUser } from "../common/request";
import { DomainError } from "../common/errors";
import {
  advance,
  ensureHumanTask,
  findInstanceIdBySubject,
  flowIdentityFrom,
  getInstance,
  pump,
  startInquiryFlow,
  submitForm,
  assertFlowRuntimeReachable,
  type FlowIdentity,
} from "./flowRuntime";
import { flowDecisionAlreadyApplied } from "./lifecycleFlowGate";

/** restStatus مقصد هر decision در lims.inquiry.lifecycle.v1 — null = بدون تغییر دامنه / callback موتور. */
export const DECISION_REST_STATUS: Record<string, string | null> = {
  SUBMIT: "SUBMITTED",
  ACCEPT: "IN_REVIEW",
  REJECT_INITIAL: "REJECTED",
  WITHDRAW: "CLOSED",
  REFER: null,
  EXPIRE: "EXPIRED",
  SUBMIT_FOR_APPROVAL: "PENDING_APPROVAL",
  APPROVE_PUBLISH: null,
  APPROVE_PRIVATE: null,
  RETURN: "RETURNED",
  REJECT_FINAL: "REJECTED",
  UNPUBLISH: "UNPUBLISHED",
  REPUBLISH: "PUBLISHED",
};

export function productRoleToFlowRole(role: Role): string {
  if (APPLICANT_ROLES.includes(role)) return "APPLICANT";
  return role;
}

export function identityOf(user: AuthUser): FlowIdentity {
  const flowRole = productRoleToFlowRole(user.role);
  return flowIdentityFrom(user, [flowRole]);
}

/** ساخت instance پس از ثبت دامنه + SUBMIT روی نود register تا به صف کارشناس برسد. */
export async function startLifecycleAfterCreate(
  user: AuthUser,
  input: {
    inquiryId: string;
    trackingCode: string;
    province: string;
    source: string;
    title: string;
  },
): Promise<{ instanceId: string }> {
  const identity = identityOf(user);
  const avail = await assertFlowRuntimeReachable(identity);
  if (!avail.ok) throw new DomainError(avail.message, 503, "FLOW_RUNTIME_UNAVAILABLE");

  const started = await startInquiryFlow(identity, {
    subjectId: input.inquiryId,
    orgId: input.province,
    province: input.province,
    userRole: "APPLICANT",
    initialData: {
      inquiryId: input.inquiryId,
      trackingCode: input.trackingCode,
      province: input.province,
      source: input.source,
      title: input.title,
    },
  });

  const instanceId = started.ok
    ? started.instanceId
    : started.existingInstanceId;
  if (!instanceId) {
    throw new DomainError(
      started.error || "شروع گردش‌کار استعلام ناموفق بود",
      503,
      started.code || "FLOW_START_FAILED",
    );
  }

  await ensureHumanTask(identity, instanceId);
  let view = await getInstance(identity, instanceId);
  if (view?.currentNodeInfo?.type === "task.form" && view.instance.currentNode === "register") {
    const submitted = await submitForm(
      identity,
      instanceId,
      {
        decision: "SUBMIT",
        formData: {
          inquiryId: input.inquiryId,
          trackingCode: input.trackingCode,
          title: input.title,
        },
      },
      "APPLICANT",
    );
    if (!submitted.ok) {
      throw new DomainError(submitted.error || "ثبت گام اول فلو ناموفق بود", 409, "FLOW_SUBMIT_FAILED");
    }
  }
  view = (await pump(identity, instanceId)) ?? view;
  if (view?.currentNodeInfo?.type && view.currentNodeInfo.type !== "task.form" && view.instance.status === "ACTIVE") {
    await advance(identity, instanceId, {});
    await pump(identity, instanceId);
  }
  return { instanceId };
}

/** اگر instance نیست (دادهٔ قدیمی)، یک‌بار start+SUBMIT مثل create. */
export async function ensureLifecycleInstance(
  user: AuthUser,
  inquiry: { id: string; trackingCode: string; province: string; source: string; title: string },
): Promise<string> {
  const identity = identityOf(user);
  const existing = await findInstanceIdBySubject(identity, inquiry.id);
  if (existing) return existing;
  const started = await startLifecycleAfterCreate(user, {
    inquiryId: inquiry.id,
    trackingCode: inquiry.trackingCode,
    province: inquiry.province,
    source: inquiry.source,
    title: inquiry.title,
  });
  return started.instanceId;
}

/** پیش‌برد تصمیم اسپک؛ فقط پس از موفقیت submit-form دامنه اجازهٔ ادامه دارد. */
export async function advanceLifecycleDecision(
  user: AuthUser,
  inquiry: { id: string; trackingCode: string; province: string; source: string; title: string },
  decision: string,
  formData: Record<string, unknown> = {},
  comment?: string,
  options?: { flowRoleOverride?: string },
): Promise<{ instanceId: string; currentNode?: string; restStatus: string | null; idempotent?: boolean }> {
  if (!(decision in DECISION_REST_STATUS)) {
    throw new DomainError(`تصمیم فلو نامعتبر است: ${decision}`, 400, "FLOW_DECISION");
  }
  const identity = identityOf(user);
  const avail = await assertFlowRuntimeReachable(identity);
  if (!avail.ok) throw new DomainError(avail.message, 503, "FLOW_RUNTIME_UNAVAILABLE");

  const instanceId = await ensureLifecycleInstance(user, inquiry);
  await ensureHumanTask(identity, instanceId);
  const before = await getInstance(identity, instanceId);
  // Terminal expire node: scheduler retry after domain lag.
  if (
    decision === "EXPIRE" &&
    before &&
    (before.instance.currentNode === "end_expired" || before.instance.status !== "ACTIVE")
  ) {
    return {
      instanceId,
      currentNode: before.instance.currentNode,
      restStatus: DECISION_REST_STATUS.EXPIRE,
      idempotent: true,
    };
  }
  if (flowDecisionAlreadyApplied(decision, before?.instance.runtimeContext)) {
    const pumped = (await pump(identity, instanceId)) ?? before;
    return {
      instanceId,
      currentNode: pumped?.instance.currentNode,
      restStatus: DECISION_REST_STATUS[decision] ?? null,
      idempotent: true,
    };
  }
  const flowRole = options?.flowRoleOverride ?? productRoleToFlowRole(user.role);
  const submitted = await submitForm(
    identity,
    instanceId,
    { decision, formData, comment },
    flowRole,
  );
  if (!submitted.ok) {
    throw new DomainError(submitted.error || "پیش‌برد گردش‌کار ناموفق بود", 409, "FLOW_SUBMIT_FAILED");
  }
  await pump(identity, instanceId);
  return {
    instanceId,
    currentNode: submitted.currentNode,
    restStatus: DECISION_REST_STATUS[decision] ?? null,
  };
}

/** SLA/system EXPIRE: submit as the node assignee role (spec decisions on form nodes). */
export function expireFlowRoleForStatus(status: string): "LEGAL_EXPERT" | "DIRECTOR_GENERAL" {
  return status === "PENDING_APPROVAL" ? "DIRECTOR_GENERAL" : "LEGAL_EXPERT";
}
