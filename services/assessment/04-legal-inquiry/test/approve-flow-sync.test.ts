import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../src/common/errors";
import {
  approveAlreadyTerminal,
  finishApproveAfterDomain,
  isApproveFlowSyncPending,
} from "../src/lib/approveFlowSync";

describe("approveFlowSync helpers", () => {
  it("detects sync-pending APPROVED domain", () => {
    assert.equal(
      isApproveFlowSyncPending({ status: "APPROVED", responseApprovalStatus: "APPROVED" }),
      true,
    );
    assert.equal(
      isApproveFlowSyncPending({ status: "PENDING_APPROVAL", responseApprovalStatus: "SUBMITTED" }),
      false,
    );
  });

  it("detects terminal approve outcomes", () => {
    assert.equal(approveAlreadyTerminal("PUBLISHED"), true);
    assert.equal(approveAlreadyTerminal("CLOSED"), true);
    assert.equal(approveAlreadyTerminal("APPROVED"), false);
  });
});

describe("finishApproveAfterDomain", () => {
  it("1 mutate done / flow fails → FLOW_SYNC_PENDING, not silent success", async () => {
    let pendingLogged = false;
    await assert.rejects(
      () =>
        finishApproveAfterDomain({
          advanceFlow: async () => {
            throw new DomainError("پیش‌برد گردش‌کار ناموفق بود", 409, "FLOW_SUBMIT_FAILED");
          },
          readStatus: async () => "APPROVED",
          onFlowSyncPending: async () => {
            pendingLogged = true;
          },
        }),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_SYNC_PENDING",
    );
    assert.equal(pendingLogged, true);
  });

  it("2 flow OK → returns actual DB status (never invents PUBLISHED)", async () => {
    const out = await finishApproveAfterDomain({
      advanceFlow: async () => undefined,
      // callback not landed yet
      readStatus: async () => "APPROVED",
    });
    assert.equal(out.status, "APPROVED");
  });

  it("2b after callback landed → returns PUBLISHED", async () => {
    const out = await finishApproveAfterDomain({
      advanceFlow: async () => undefined,
      readStatus: async () => "PUBLISHED",
    });
    assert.equal(out.status, "PUBLISHED");
  });

  it("3 retry: second advance skipped when alreadyApplied, domain stays recoverable", async () => {
    let flowCalls = 0;
    const runtime = { lastSubmission: undefined as { decision: string } | undefined };
    await assert.rejects(
      () =>
        finishApproveAfterDomain({
          advanceFlow: async () => {
            flowCalls += 1;
            throw new Error("timeout");
          },
          readStatus: async () => "APPROVED",
        }),
      DomainError,
    );
    assert.equal(flowCalls, 1);

    // simulate flow eventually accepted on first attempt's side effect elsewhere
    runtime.lastSubmission = { decision: "APPROVE_PUBLISH" };
    const { flowDecisionAlreadyApplied } = await import("../src/lib/lifecycleFlowGate");
    assert.equal(flowDecisionAlreadyApplied("APPROVE_PUBLISH", runtime), true);

    const retry = await finishApproveAfterDomain({
      advanceFlow: async () => {
        if (flowDecisionAlreadyApplied("APPROVE_PUBLISH", runtime)) return;
        flowCalls += 1;
      },
      readStatus: async () => "PUBLISHED",
    });
    assert.equal(flowCalls, 1);
    assert.equal(retry.status, "PUBLISHED");
  });
});

describe("publish callback idempotency contract", () => {
  it("gate: already PUBLISHED is idempotent success shape", async () => {
    // Mirrors FlowCallbackGate.assertPublishAllowed without DB.
    function assertPublishAllowed(row: { status: string; publishedAt: Date | null }) {
      if (row.status === "PUBLISHED" && row.publishedAt) return { ok: true, idempotent: true };
      if (row.status !== "APPROVED") return { ok: false };
      return { ok: true, idempotent: false };
    }
    const first = assertPublishAllowed({ status: "APPROVED", publishedAt: null });
    assert.equal(first.ok, true);
    assert.equal(first.idempotent, false);
    const second = assertPublishAllowed({ status: "PUBLISHED", publishedAt: new Date() });
    assert.equal(second.ok, true);
    assert.equal(second.idempotent, true);
  });
});
