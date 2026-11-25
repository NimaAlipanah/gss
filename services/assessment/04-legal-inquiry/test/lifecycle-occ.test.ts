import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../src/common/errors";
import { runClaimedFlowDecision } from "../src/lib/claimedFlowDecision";
import {
  claimInquiryForFlowDecision,
  flowDecisionAlreadyApplied,
} from "../src/lib/lifecycleFlowGate";

describe("flowDecisionAlreadyApplied", () => {
  it("skips re-submit when lastSubmission matches decision", () => {
    assert.equal(
      flowDecisionAlreadyApplied("ACCEPT", { lastSubmission: { decision: "ACCEPT" } }),
      true,
    );
  });

  it("does not skip when decision differs", () => {
    assert.equal(
      flowDecisionAlreadyApplied("ACCEPT", { lastSubmission: { decision: "REFER" } }),
      false,
    );
  });

  it("never skips REFER", () => {
    assert.equal(
      flowDecisionAlreadyApplied("REFER", { lastSubmission: { decision: "REFER" } }),
      false,
    );
  });

  it("false when runtimeContext missing", () => {
    assert.equal(flowDecisionAlreadyApplied("ACCEPT", undefined), false);
  });
});

describe("claimInquiryForFlowDecision", () => {
  it("rejects missing rowVersion before any lock work", async () => {
    let txEntered = false;
    const db = {
      $transaction: async <T>(fn: (tx: never) => Promise<T>) => {
        txEntered = true;
        return fn({} as never);
      },
    };
    await assert.rejects(
      () =>
        claimInquiryForFlowDecision(db, {
          inquiryId: "inq1",
          meta: { ip: null, userAgent: null, correlationId: null },
          actorId: "u1",
          decision: "ACCEPT",
        }),
      (err: unknown) => err instanceof DomainError && err.code === "VERSION",
    );
    assert.equal(txEntered, false);
  });

  it("rejects stale rowVersion and does not bump", async () => {
    let updated = false;
    const db = {
      $transaction: async <T>(fn: (tx: {
        $queryRaw: () => Promise<{ status: string; rowVersion: number }[]>;
        inquiry: { update: () => Promise<unknown> };
        workflowLog: { create: () => Promise<unknown> };
      }) => Promise<T>) =>
        fn({
          $queryRaw: async () => [{ status: "SUBMITTED", rowVersion: 2 }],
          inquiry: {
            update: async () => {
              updated = true;
            },
          },
          workflowLog: { create: async () => ({}) },
        }),
    };
    await assert.rejects(
      () =>
        claimInquiryForFlowDecision(db, {
          inquiryId: "inq1",
          meta: { ip: null, userAgent: null, correlationId: null, rowVersion: 0 },
          actorId: "u1",
          decision: "ACCEPT",
        }),
      (err: unknown) => err instanceof DomainError && err.code === "VERSION",
    );
    assert.equal(updated, false);
  });

  it("claims matching version and returns bumped version", async () => {
    const logs: string[] = [];
    const db = {
      $transaction: async <T>(fn: (tx: {
        $queryRaw: () => Promise<{ status: string; rowVersion: number }[]>;
        inquiry: { update: (args: { data: { rowVersion: number } }) => Promise<unknown> };
        workflowLog: { create: (args: { data: { action: string } }) => Promise<unknown> };
      }) => Promise<T>) =>
        fn({
          $queryRaw: async () => [{ status: "SUBMITTED", rowVersion: 0 }],
          inquiry: {
            update: async (args) => {
              logs.push(`v=${args.data.rowVersion}`);
            },
          },
          workflowLog: {
            create: async (args) => {
              logs.push(args.data.action);
            },
          },
        }),
    };
    const next = await claimInquiryForFlowDecision(db, {
      inquiryId: "inq1",
      meta: { ip: null, userAgent: null, correlationId: null, rowVersion: 0 },
      actorId: "u1",
      decision: "ACCEPT",
    });
    assert.equal(next, 1);
    assert.deepEqual(logs, ["v=1", "FLOW_CLAIM"]);
  });

  it("concurrent claims with same version: only one wins", async () => {
    let version = 0;
    let lock = Promise.resolve();
    const db = {
      $transaction: async <T>(fn: (tx: {
        $queryRaw: () => Promise<{ status: string; rowVersion: number }[]>;
        inquiry: { update: (args: { data: { rowVersion: number } }) => Promise<unknown> };
        workflowLog: { create: () => Promise<unknown> };
      }) => Promise<T>) => {
        const run = lock.then(async () => {
          const snapshot = version;
          const result = await fn({
            $queryRaw: async () => [{ status: "SUBMITTED", rowVersion: snapshot }],
            inquiry: {
              update: async (args) => {
                version = args.data.rowVersion;
              },
            },
            workflowLog: { create: async () => ({}) },
          });
          return result;
        });
        lock = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      },
    };
    const meta = { ip: null, userAgent: null, correlationId: null, rowVersion: 0 };
    const results = await Promise.allSettled([
      claimInquiryForFlowDecision(db, { inquiryId: "inq1", meta, actorId: "a", decision: "ACCEPT" }),
      claimInquiryForFlowDecision(db, { inquiryId: "inq1", meta, actorId: "b", decision: "ACCEPT" }),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<number>[];
    const bad = results.filter((r) => r.status === "rejected");
    assert.equal(ok.length, 1);
    assert.equal(ok[0].value, 1);
    assert.equal(bad.length, 1);
    assert.equal((bad[0] as PromiseRejectedResult).reason.code, "VERSION");
    assert.equal(version, 1);
  });
});

describe("runClaimedFlowDecision (mocked Flow Runtime)", () => {
  it("1 missing rowVersion: claim fails, advanceFlow never runs", async () => {
    let flowCalls = 0;
    await assert.rejects(
      () =>
        runClaimedFlowDecision({
          claim: async () => {
            throw new DomainError("نسخه ردیف (If-Match) الزامی است", 409, "VERSION");
          },
          advanceFlow: async () => {
            flowCalls += 1;
          },
          mutateDomain: async () => ({ ok: true }),
        }),
      (err: unknown) => err instanceof DomainError && err.code === "VERSION",
    );
    assert.equal(flowCalls, 0);
  });

  it("2 stale rowVersion: claim fails, flow not called", async () => {
    let flowCalls = 0;
    await assert.rejects(
      () =>
        runClaimedFlowDecision({
          claim: async () => {
            throw new DomainError("نسخه پرونده کهنه است. صفحه را تازه کنید", 409, "VERSION");
          },
          advanceFlow: async () => {
            flowCalls += 1;
          },
          mutateDomain: async () => ({ ok: true }),
        }),
      (err: unknown) => err instanceof DomainError && err.code === "VERSION",
    );
    assert.equal(flowCalls, 0);
  });

  it("3 happy ACCEPT: flow once then domain with claimed version", async () => {
    const calls: string[] = [];
    const result = await runClaimedFlowDecision({
      claim: async () => {
        calls.push("claim");
        return 1;
      },
      advanceFlow: async () => {
        calls.push("flow:ACCEPT");
      },
      mutateDomain: async (rv) => {
        calls.push(`domain:${rv}`);
        return { status: "IN_REVIEW", assignee: "expert1", rowVersion: rv + 1 };
      },
    });
    assert.deepEqual(calls, ["claim", "flow:ACCEPT", "domain:1"]);
    assert.equal(result.status, "IN_REVIEW");
    assert.equal(result.assignee, "expert1");
  });

  it("4 flow reject: domain mutate never runs", async () => {
    let domainCalls = 0;
    let abort = false;
    await assert.rejects(
      () =>
        runClaimedFlowDecision({
          claim: async () => 1,
          advanceFlow: async () => {
            throw new DomainError("پیش‌برد گردش‌کار ناموفق بود", 409, "FLOW_SUBMIT_FAILED");
          },
          mutateDomain: async () => {
            domainCalls += 1;
            return {};
          },
          onFlowAbort: async () => {
            abort = true;
          },
        }),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_SUBMIT_FAILED",
    );
    assert.equal(domainCalls, 0);
    assert.equal(abort, true);
  });

  it("5 concurrent claims: only one reaches flow", async () => {
    let version = 0;
    let lock = Promise.resolve();
    let flowCalls = 0;
    const claimOnce = () =>
      new Promise<number>((resolve, reject) => {
        lock = lock.then(async () => {
          const snap = version;
          if (snap !== 0) {
            reject(new DomainError("نسخه پرونده کهنه است. صفحه را تازه کنید", 409, "VERSION"));
            return;
          }
          version = 1;
          resolve(1);
        });
      });
    const run = () =>
      runClaimedFlowDecision({
        claim: claimOnce,
        advanceFlow: async () => {
          flowCalls += 1;
        },
        mutateDomain: async () => ({ ok: true }),
      });
    const settled = await Promise.allSettled([run(), run()]);
    const ok = settled.filter((s) => s.status === "fulfilled");
    const bad = settled.filter((s) => s.status === "rejected");
    assert.equal(ok.length, 1);
    assert.equal(bad.length, 1);
    assert.equal(flowCalls, 1);
  });

  it("6 flow OK / domain fail: error surfaced, retry skips duplicate flow via alreadyApplied", async () => {
    let flowCalls = 0;
    let desync = false;
    const runtime = { lastSubmission: undefined as { decision: string } | undefined };
    await assert.rejects(
      () =>
        runClaimedFlowDecision({
          claim: async () => 1,
          advanceFlow: async () => {
            flowCalls += 1;
            runtime.lastSubmission = { decision: "ACCEPT" };
          },
          mutateDomain: async () => {
            throw new Error("db down");
          },
          onDomainDesync: async () => {
            desync = true;
          },
        }),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_DOMAIN_DESYNC",
    );
    assert.equal(desync, true);
    assert.equal(flowCalls, 1);

    // retry: detect already applied → skip submitForm
    assert.equal(flowDecisionAlreadyApplied("ACCEPT", runtime), true);
    const retry = await runClaimedFlowDecision({
      claim: async () => 2,
      advanceFlow: async () => {
        if (!flowDecisionAlreadyApplied("ACCEPT", runtime)) flowCalls += 1;
      },
      mutateDomain: async () => ({ status: "IN_REVIEW" }),
    });
    assert.equal(flowCalls, 1);
    assert.equal(retry.status, "IN_REVIEW");
  });

  it("7 idempotent replay after success: no second flow submit", async () => {
    let flowCalls = 0;
    const runtime = { lastSubmission: { decision: "ACCEPT" } };
    await runClaimedFlowDecision({
      claim: async () => 3,
      advanceFlow: async () => {
        if (flowDecisionAlreadyApplied("ACCEPT", runtime)) return;
        flowCalls += 1;
      },
      mutateDomain: async () => {
        throw new DomainError("نسخه پرونده کهنه است. صفحه را تازه کنید", 409, "VERSION");
      },
    }).catch((err: DomainError) => {
      assert.equal(err.code, "VERSION");
    });
    assert.equal(flowCalls, 0);
  });
});
