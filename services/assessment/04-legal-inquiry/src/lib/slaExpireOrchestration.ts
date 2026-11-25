/**
 * SLA total-expiry aligned with lims.inquiry.lifecycle.v1 EXPIRE.
 *
 * Design (flow-first, then domain — TASK01 style for system actor):
 * 1. advanceLifecycleDecision(EXPIRE) with node assignee role override
 * 2. Spec EXPIRE → end_expired (no expire task.send in current seed; product mutates DB)
 * 3. Domain EXPIRED + notifications if still OPEN
 *
 * Fail-closed if flow unavailable: skip DB mutate, log actionable sync failure, retry next tick.
 * Window after flow success / before domain: OPEN in DB, terminal in flow — retry is idempotent.
 */
import type { AuthUser } from "../common/request";
import { DomainError } from "../common/errors";
import { expireFlowRoleForStatus } from "./inquiryFlowOrchestration";

export type SlaExpireOutcome = "expired" | "idempotent" | "flow_failed" | "skipped";

export async function runSlaExpireAligned(input: {
  user: AuthUser;
  inquiry: {
    id: string;
    trackingCode: string;
    province: string;
    source: string;
    title: string;
    status: string;
  };
  /** Still eligible for expiry (OPEN + past cutoff). */
  stillOpen: () => Promise<boolean>;
  advanceExpire: (
    user: AuthUser,
    inquiry: { id: string; trackingCode: string; province: string; source: string; title: string },
    flowRole: string,
  ) => Promise<{ idempotent?: boolean }>;
  mutateExpired: () => Promise<boolean>;
  onFlowFailed: (error: unknown) => Promise<void>;
}): Promise<SlaExpireOutcome> {
  if (!(await input.stillOpen())) return "idempotent";

  const flowRole = expireFlowRoleForStatus(input.inquiry.status);
  try {
    await input.advanceExpire(input.user, input.inquiry, flowRole);
  } catch (error) {
    await input.onFlowFailed(error);
    return "flow_failed";
  }

  if (!(await input.stillOpen())) return "idempotent";
  const changed = await input.mutateExpired();
  return changed ? "expired" : "idempotent";
}

export function isFlowUnavailableError(error: unknown): boolean {
  return error instanceof DomainError && error.code === "FLOW_RUNTIME_UNAVAILABLE";
}
