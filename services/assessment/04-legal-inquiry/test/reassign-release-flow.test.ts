import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REASSIGN_FLOW } from "../src/lib/assignmentFlowSync";
import { DECISION_REST_STATUS } from "../src/lib/inquiryFlowOrchestration";
import { flowDecisionAlreadyApplied } from "../src/lib/lifecycleFlowGate";

/**
 * TASK 13 — reassign/release vs lims.inquiry.lifecycle.v1
 * Policy A (reassign→REFER) + Policy C/B hybrid (release heal / refuse conflict).
 */
describe("reassign/release flow policy (TASK 13)", () => {
  it("REFER does not change restStatus (assignment-only in domain)", () => {
    assert.equal(DECISION_REST_STATUS.REFER, null);
  });

  it("reassign maps to REFER so OCC never treats it as ACCEPT-style skip", () => {
    assert.equal(REASSIGN_FLOW.decision, "REFER");
    assert.equal(
      flowDecisionAlreadyApplied("REFER", { lastSubmission: { decision: "REFER" } }),
      false,
      "REFER is REPEATABLE — no duplicate ACCEPT desync path",
    );
    assert.equal(
      flowDecisionAlreadyApplied("ACCEPT", { lastSubmission: { decision: "ACCEPT" } }),
      true,
    );
  });
});
