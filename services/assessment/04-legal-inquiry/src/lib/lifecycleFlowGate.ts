/**
 * OCC gate before Flow Runtime submit.
 * Claim bumps rowVersion under FOR UPDATE so a second concurrent decision
 * with the same client version cannot call submitForm.
 * Residual window after claim+successful submitForm and before domain mutate
 * is not covered by a distributed transaction — retries must use
 * flowDecisionAlreadyApplied to avoid duplicate submitForm.
 */
import type { InquiryStatus, Prisma } from "@prisma/client";
import { DomainError } from "../common/errors";
import type { RequestMeta } from "../common/request";

export type FlowClaimClient = {
  $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => Promise<T>;
};

/** Decisions that may legally repeat on the same node (do not skip submitForm). */
const REPEATABLE_FLOW_DECISIONS = new Set(["REFER"]);

/**
 * True when Flow Runtime already recorded this decision on the instance
 * (retry after flow-success / domain-fail). REFER is never skipped.
 */
export function flowDecisionAlreadyApplied(
  decision: string,
  runtimeContext: Record<string, unknown> | undefined,
): boolean {
  if (REPEATABLE_FLOW_DECISIONS.has(decision)) return false;
  const last = runtimeContext?.lastSubmission as { decision?: string } | undefined;
  return Boolean(last?.decision && last.decision === decision);
}

/**
 * Exclusive OCC claim: FOR UPDATE + rowVersion match + bump.
 * Returns the rowVersion the subsequent domain mutate must use.
 */
export async function claimInquiryForFlowDecision(
  db: FlowClaimClient,
  input: { inquiryId: string; meta: RequestMeta; actorId: string; decision: string },
): Promise<number> {
  const { inquiryId, meta, actorId, decision } = input;
  if (meta.rowVersion == null || Number.isNaN(Number(meta.rowVersion))) {
    throw new DomainError("نسخه ردیف (If-Match) الزامی است", 409, "VERSION");
  }
  const expected = Number(meta.rowVersion);

  return db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ status: InquiryStatus; rowVersion: number }[]>`
      SELECT status, "rowVersion" FROM inquiries WHERE id = ${inquiryId} FOR UPDATE
    `;
    if (!locked.length) throw new DomainError("پرونده یافت نشد", 404, "NOT_FOUND");
    if (locked[0].rowVersion !== expected) {
      throw new DomainError("نسخه پرونده کهنه است. صفحه را تازه کنید", 409, "VERSION");
    }
    const nextVersion = locked[0].rowVersion + 1;
    await tx.inquiry.update({
      where: { id: inquiryId },
      data: { rowVersion: nextVersion },
    });
    await tx.workflowLog.create({
      data: {
        inquiryId,
        action: "FLOW_CLAIM",
        fromStatus: locked[0].status,
        toStatus: locked[0].status,
        actorId,
        note: decision,
      },
    });
    return nextVersion;
  });
}
