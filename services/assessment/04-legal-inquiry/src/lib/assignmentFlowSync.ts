/**
 * Domain assignee changes vs lims.inquiry.lifecycle.v1 human tasks.
 *
 * Spec: REFER keeps restStatus and loops same expert node (submitted | in_review | returned).
 * No RELEASE decision exists — pool release is DB unassign + heal role task only.
 *
 * Policy:
 * - reassign (DG) → same as expert refer: flow decision REFER under OCC (flowRoleOverride LEGAL_EXPERT).
 * - release → DB-only when no active instance; else fail-closed if node ≠ submitted or heal fails.
 */
import { DomainError } from "../common/errors";
import type { AuthUser } from "../common/request";
import {
  assertFlowRuntimeReachable,
  ensureHumanTask,
  findInstanceIdBySubject,
  getInstance,
  type FlowIdentity,
  type InstanceView,
} from "./flowRuntime";
import { identityOf } from "./inquiryFlowOrchestration";

/** Director reassign must hit the same flow edge as expert-to-expert refer. */
export const REASSIGN_FLOW = {
  decision: "REFER",
  flowRoleOverride: "LEGAL_EXPERT",
} as const;

/** Release is only safe while lifecycle sits on the SUBMITTED expert queue. */
export function releaseCompatibleWithFlowNode(currentNode: string | null | undefined): boolean {
  return currentNode == null || currentNode === "submitted";
}

export type ReleaseFlowPrep =
  | { mode: "db_only" }
  | { mode: "heal"; instanceId: string };

export type ReleaseFlowDeps = {
  identityOf: (user: AuthUser) => FlowIdentity;
  findInstanceIdBySubject: (user: FlowIdentity, subjectId: string) => Promise<string | null>;
  assertFlowRuntimeReachable: (
    user: FlowIdentity,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  getInstance: (user: FlowIdentity, instanceId: string) => Promise<InstanceView | null>;
  ensureHumanTask: (
    user: FlowIdentity,
    instanceId: string,
  ) => Promise<{ ok: boolean; currentNode?: string; error?: string }>;
};

const defaultDeps: ReleaseFlowDeps = {
  identityOf,
  findInstanceIdBySubject,
  assertFlowRuntimeReachable,
  getInstance,
  ensureHumanTask,
};

/**
 * Before DB unassign: refuse conflicting active flow work; heal LEGAL_EXPERT task when on submitted.
 */
export async function prepareReleaseFlowSync(
  user: AuthUser,
  inquiryId: string,
  deps: ReleaseFlowDeps = defaultDeps,
): Promise<ReleaseFlowPrep> {
  const identity = deps.identityOf(user);
  const instanceId = await deps.findInstanceIdBySubject(identity, inquiryId);
  if (!instanceId) return { mode: "db_only" };

  const avail = await deps.assertFlowRuntimeReachable(identity);
  if (!avail.ok) throw new DomainError(avail.message, 503, "FLOW_RUNTIME_UNAVAILABLE");

  const view = await deps.getInstance(identity, instanceId);
  if (view?.instance.status === "ACTIVE" && !releaseCompatibleWithFlowNode(view.instance.currentNode)) {
    throw new DomainError(
      "آزادسازی با نود فعال فلو ناسازگار است؛ وضعیت دامنه و فلو همگام نیست",
      409,
      "FLOW_ASSIGNMENT_CONFLICT",
    );
  }

  const healed = await deps.ensureHumanTask(identity, instanceId);
  if (!healed.ok) {
    throw new DomainError(
      healed.error || "همگام‌سازی تسک فلو برای آزادسازی ناموفق بود",
      409,
      "FLOW_RELEASE_HEAL_FAILED",
    );
  }
  return { mode: "heal", instanceId };
}
