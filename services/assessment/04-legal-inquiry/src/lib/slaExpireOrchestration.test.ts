import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../common/errors";
import type { AuthUser } from "../common/request";
import { expireFlowRoleForStatus } from "./inquiryFlowOrchestration";
import { runSlaExpireAligned } from "./slaExpireOrchestration";

const user: AuthUser = {
  id: "user_system",
  username: "system",
  fullName: "سامانه",
  role: "ADMIN",
  scope: "NATIONAL",
  province: null,
  sessionId: "sla-scheduler",
};

const inquiry = {
  id: "inq_1",
  trackingCode: "INQ-1",
  province: "تهران",
  source: "PORTAL",
  title: "مهلت",
  status: "IN_REVIEW",
};

describe("expireFlowRoleForStatus", () => {
  it("uses director role on PENDING_APPROVAL else expert", () => {
    assert.equal(expireFlowRoleForStatus("PENDING_APPROVAL"), "DIRECTOR_GENERAL");
    assert.equal(expireFlowRoleForStatus("SUBMITTED"), "LEGAL_EXPERT");
    assert.equal(expireFlowRoleForStatus("IN_REVIEW"), "LEGAL_EXPERT");
  });
});

describe("runSlaExpireAligned", () => {
  it("active past SLA: flow then domain EXPIRED", async () => {
    let open = true;
    let flowCalls = 0;
    let mutated = 0;
    let seenRole: string | undefined;
    const out = await runSlaExpireAligned({
      user,
      inquiry,
      stillOpen: async () => open,
      advanceExpire: async (_u, _i, flowRole) => {
        flowCalls += 1;
        seenRole = flowRole;
        return {};
      },
      mutateExpired: async () => {
        mutated += 1;
        open = false;
        return true;
      },
      onFlowFailed: async () => {
        throw new Error("must not run");
      },
    });
    assert.equal(out, "expired");
    assert.equal(flowCalls, 1);
    assert.equal(mutated, 1);
    assert.equal(seenRole, "LEGAL_EXPERT");
  });

  it("already EXPIRED / not open → idempotent no-op without mutate", async () => {
    let flowCalls = 0;
    let mutated = 0;
    const out = await runSlaExpireAligned({
      user,
      inquiry: { ...inquiry, status: "EXPIRED" },
      stillOpen: async () => false,
      advanceExpire: async () => {
        flowCalls += 1;
        return { idempotent: true };
      },
      mutateExpired: async () => {
        mutated += 1;
        return true;
      },
      onFlowFailed: async () => {},
    });
    assert.equal(out, "idempotent");
    assert.equal(flowCalls, 0);
    assert.equal(mutated, 0);
  });

  it("flow reject → DB not mutated", async () => {
    let mutated = 0;
    let logged = false;
    const out = await runSlaExpireAligned({
      user,
      inquiry,
      stillOpen: async () => true,
      advanceExpire: async () => {
        throw new DomainError("موتور در دسترس نیست", 503, "FLOW_RUNTIME_UNAVAILABLE");
      },
      mutateExpired: async () => {
        mutated += 1;
        return true;
      },
      onFlowFailed: async () => {
        logged = true;
      },
    });
    assert.equal(out, "flow_failed");
    assert.equal(mutated, 0);
    assert.equal(logged, true);
  });
});
