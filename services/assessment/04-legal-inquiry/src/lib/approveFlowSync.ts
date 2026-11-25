/**
 * APPROVE is mutate-then-flow (signature must land in DB before task.send).
 * If flow advance fails after domain commit, leave APPROVED and surface FLOW_SYNC_PENDING
 * so a retry can sync flow without re-signing.
 */
import { DomainError } from "../common/errors";

export function isApproveFlowSyncPending(input: {
  status: string;
  responseApprovalStatus: string | null | undefined;
}): boolean {
  return input.status === "APPROVED" && input.responseApprovalStatus === "APPROVED";
}

export function approveAlreadyTerminal(status: string): boolean {
  return status === "PUBLISHED" || status === "CLOSED";
}

/** Run flow advance after domain approve; never pretend publish/close succeeded. */
export async function finishApproveAfterDomain(input: {
  advanceFlow: () => Promise<unknown>;
  readStatus: () => Promise<string | null | undefined>;
  onFlowSyncPending?: (error: unknown) => Promise<void>;
}): Promise<{ status: string }> {
  try {
    await input.advanceFlow();
  } catch (error) {
    await input.onFlowSyncPending?.(error);
    throw new DomainError(
      "تأیید در دامنه ثبت شد ولی همگام‌سازی فلو ناموفق بود؛ دوباره تلاش کنید",
      409,
      "FLOW_SYNC_PENDING",
      { cause: error instanceof Error ? error.message : String(error) },
    );
  }
  const status = (await input.readStatus()) ?? "APPROVED";
  return { status };
}
