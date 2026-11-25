import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../common/errors";
import {
  assertReconcileHealAllowed,
  diagnoseInquiryFlowSync,
  planAcceptDesyncHeal,
  type DbInquirySnap,
} from "./inquiryFlowReconcile";

const dbBase: DbInquirySnap = {
  id: "cmwvr5y3z00931assawx6y6n1",
  trackingCode: "INQ-1405-000618",
  status: "SUBMITTED",
  assignedExpertId: null,
  rowVersion: 3,
};

describe("diagnoseInquiryFlowSync", () => {
  it("ACCEPT fixture: flow ahead of DB", () => {
    const diag = diagnoseInquiryFlowSync({
      db: dbBase,
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: {
          lastSubmission: { decision: "ACCEPT", userId: "user_expert", nodeId: "submitted" },
        },
      },
    });
    assert.equal(diag.mode, "flow_ahead_accept");
    assert.equal(diag.healable, true);
    assert.equal(diag.healClass, "ACCEPT_FLOW_AHEAD");
    assert.equal(diag.proposedAssigneeId, "user_expert");
  });

  it("missing instance", () => {
    const diag = diagnoseInquiryFlowSync({ db: dbBase, flow: null });
    assert.equal(diag.mode, "missing_instance");
    assert.equal(diag.healable, false);
  });

  it("aligned when statuses match", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, status: "IN_REVIEW", assignedExpertId: "user_expert" },
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "ACCEPT", userId: "user_expert" } },
      },
    });
    assert.equal(diag.mode, "aligned");
  });

  it("ambiguous when assignee conflicts with ACCEPT userId", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, assignedExpertId: "other_expert" },
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "ACCEPT", userId: "user_expert" } },
      },
    });
    assert.equal(diag.mode, "ambiguous");
    assert.equal(diag.healable, false);
  });

  it("ambiguous without lastSubmission.ACCEPT userId", () => {
    const diag = diagnoseInquiryFlowSync({
      db: dbBase,
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: {},
      },
    });
    assert.equal(diag.mode, "ambiguous");
  });

  it("db_ahead documented as non-healable", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, status: "IN_REVIEW", assignedExpertId: "user_expert" },
      flow: {
        instanceId: "inst1",
        currentNode: "submitted",
        status: "ACTIVE",
        runtimeContext: {},
      },
    });
    assert.equal(diag.mode, "db_ahead");
    assert.equal(diag.healable, false);
  });

  it("APPROVED + side_effect_publish → healable publish stuck", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, status: "APPROVED", assignedExpertId: "user_expert" },
      flow: {
        instanceId: "inst1",
        currentNode: "side_effect_publish",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "APPROVE_PUBLISH" } },
      },
    });
    assert.equal(diag.mode, "approved_callback_stuck");
    assert.equal(diag.healable, true);
    assert.equal(diag.healClass, "APPROVED_PUBLISH_STUCK");
    const plan = planAcceptDesyncHeal(diag, null);
    assert.equal(plan.action, "set_published");
  });
});

describe("planAcceptDesyncHeal", () => {
  const expert = { id: "user_expert", active: true, role: "LEGAL_EXPERT" };

  it("apply plan for ACCEPT desync", () => {
    const diag = diagnoseInquiryFlowSync({
      db: dbBase,
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: {
          lastSubmission: { decision: "ACCEPT", userId: "user_expert" },
        },
      },
    });
    const plan = planAcceptDesyncHeal(diag, expert);
    assert.equal(plan.action, "set_in_review_assignee");
    if (plan.action === "set_in_review_assignee") {
      assert.equal(plan.assigneeId, "user_expert");
      assert.equal(plan.toStatus, "IN_REVIEW");
    }
  });

  it("idempotent noop when already aligned IN_REVIEW", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, status: "IN_REVIEW", assignedExpertId: "user_expert" },
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "ACCEPT", userId: "user_expert" } },
      },
    });
    const plan = planAcceptDesyncHeal(diag, expert);
    assert.equal(plan.action, "noop");
  });

  it("refuse when expert missing", () => {
    const diag = diagnoseInquiryFlowSync({
      db: dbBase,
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "ACCEPT", userId: "ghost" } },
      },
    });
    const plan = planAcceptDesyncHeal(diag, null);
    assert.equal(plan.action, "refuse");
    if (plan.action === "refuse") assert.equal(plan.code, "ASSIGNEE_INVALID");
  });

  it("refuse ambiguous conflict", () => {
    const diag = diagnoseInquiryFlowSync({
      db: { ...dbBase, assignedExpertId: "other" },
      flow: {
        instanceId: "inst1",
        currentNode: "in_review",
        status: "ACTIVE",
        runtimeContext: { lastSubmission: { decision: "ACCEPT", userId: "user_expert" } },
      },
    });
    const plan = planAcceptDesyncHeal(diag, expert);
    assert.equal(plan.action, "refuse");
  });
});

describe("assertReconcileHealAllowed", () => {
  it("blocks prod without flag", () => {
    assert.throws(
      () => assertReconcileHealAllowed({ NODE_ENV: "production" } as NodeJS.ProcessEnv),
      (err: unknown) => err instanceof DomainError && err.code === "RECONCILE_DISABLED",
    );
  });

  it("allows prod with LIMS_RECONCILE_HEAL=1", () => {
    assert.doesNotThrow(() =>
      assertReconcileHealAllowed({ NODE_ENV: "production", LIMS_RECONCILE_HEAL: "1" } as NodeJS.ProcessEnv),
    );
  });

  it("allows non-prod", () => {
    assert.doesNotThrow(() => assertReconcileHealAllowed({ NODE_ENV: "development" } as NodeJS.ProcessEnv));
  });
});
