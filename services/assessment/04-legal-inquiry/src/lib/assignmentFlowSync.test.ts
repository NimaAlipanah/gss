import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../common/errors";
import type { AuthUser } from "../common/request";
import type { FlowIdentity, InstanceView } from "./flowRuntime";
import {
  prepareReleaseFlowSync,
  REASSIGN_FLOW,
  releaseCompatibleWithFlowNode,
  type ReleaseFlowDeps,
} from "./assignmentFlowSync";

const user = {
  id: "user_expert",
  role: "LEGAL_EXPERT",
} as AuthUser;

const identity: FlowIdentity = { userId: "user_expert", roles: ["LEGAL_EXPERT"], activeRole: "LEGAL_EXPERT" };

function deps(partial: Partial<ReleaseFlowDeps>): ReleaseFlowDeps {
  return {
    identityOf: () => identity,
    findInstanceIdBySubject: async () => null,
    assertFlowRuntimeReachable: async () => ({ ok: true }),
    getInstance: async () => null,
    ensureHumanTask: async () => ({ ok: true }),
    ...partial,
  };
}

function activeView(currentNode: string): InstanceView {
  return {
    instance: {
      id: "inst1",
      status: "ACTIVE",
      currentNode,
      subjectId: "inq1",
    },
    currentNodeInfo: { type: "task.form", assignedRole: "LEGAL_EXPERT" },
  };
}

describe("assignmentFlowSync policy", () => {
  it("reassign uses REFER + LEGAL_EXPERT override (spec same-node)", () => {
    assert.equal(REASSIGN_FLOW.decision, "REFER");
    assert.equal(REASSIGN_FLOW.flowRoleOverride, "LEGAL_EXPERT");
  });

  it("release compatible only with submitted (or no node)", () => {
    assert.equal(releaseCompatibleWithFlowNode(null), true);
    assert.equal(releaseCompatibleWithFlowNode(undefined), true);
    assert.equal(releaseCompatibleWithFlowNode("submitted"), true);
    assert.equal(releaseCompatibleWithFlowNode("in_review"), false);
    assert.equal(releaseCompatibleWithFlowNode("returned"), false);
  });
});

describe("prepareReleaseFlowSync", () => {
  it("db_only when no active instance", async () => {
    const prep = await prepareReleaseFlowSync(user, "inq1", deps({}));
    assert.deepEqual(prep, { mode: "db_only" });
  });

  it("heal when instance on submitted + ensureHumanTask ok", async () => {
    let healed = false;
    const prep = await prepareReleaseFlowSync(
      user,
      "inq1",
      deps({
        findInstanceIdBySubject: async () => "inst1",
        getInstance: async () => activeView("submitted"),
        ensureHumanTask: async () => {
          healed = true;
          return { ok: true, currentNode: "submitted" };
        },
      }),
    );
    assert.deepEqual(prep, { mode: "heal", instanceId: "inst1" });
    assert.equal(healed, true);
  });

  it("409 FLOW_ASSIGNMENT_CONFLICT when active node is not submitted", async () => {
    await assert.rejects(
      () =>
        prepareReleaseFlowSync(
          user,
          "inq1",
          deps({
            findInstanceIdBySubject: async () => "inst1",
            getInstance: async () => activeView("in_review"),
            ensureHumanTask: async () => {
              throw new Error("must not heal");
            },
          }),
        ),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_ASSIGNMENT_CONFLICT",
    );
  });

  it("503 when flow runtime unreachable with active instance", async () => {
    await assert.rejects(
      () =>
        prepareReleaseFlowSync(
          user,
          "inq1",
          deps({
            findInstanceIdBySubject: async () => "inst1",
            assertFlowRuntimeReachable: async () => ({ ok: false, message: "down" }),
          }),
        ),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_RUNTIME_UNAVAILABLE",
    );
  });

  it("409 FLOW_RELEASE_HEAL_FAILED when ensureHumanTask fails", async () => {
    await assert.rejects(
      () =>
        prepareReleaseFlowSync(
          user,
          "inq1",
          deps({
            findInstanceIdBySubject: async () => "inst1",
            getInstance: async () => activeView("submitted"),
            ensureHumanTask: async () => ({ ok: false, error: "no task" }),
          }),
        ),
      (err: unknown) => err instanceof DomainError && err.code === "FLOW_RELEASE_HEAL_FAILED",
    );
  });
});
