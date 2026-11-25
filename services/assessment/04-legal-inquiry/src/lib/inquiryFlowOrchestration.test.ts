import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DECISION_REST_STATUS, productRoleToFlowRole } from "./inquiryFlowOrchestration";
import { flowDecisionAlreadyApplied } from "./lifecycleFlowGate";

describe("inquiryFlowOrchestration", () => {
  it("maps lifecycle decisions to restStatus from lims.inquiry.lifecycle.v1", () => {
    assert.equal(DECISION_REST_STATUS.ACCEPT, "IN_REVIEW");
    assert.equal(DECISION_REST_STATUS.SUBMIT_FOR_APPROVAL, "PENDING_APPROVAL");
    assert.equal(DECISION_REST_STATUS.APPROVE_PUBLISH, null);
    assert.equal(DECISION_REST_STATUS.APPROVE_PRIVATE, null);
    assert.equal(DECISION_REST_STATUS.REFER, null);
    assert.equal(DECISION_REST_STATUS.REJECT_FINAL, "REJECTED");
  });

  it("maps product roles to flow roles without inventing names", () => {
    assert.equal(productRoleToFlowRole("LEGAL_EXPERT"), "LEGAL_EXPERT");
    assert.equal(productRoleToFlowRole("DIRECTOR_GENERAL"), "DIRECTOR_GENERAL");
    assert.equal(productRoleToFlowRole("STUDENT"), "APPLICANT");
    assert.equal(productRoleToFlowRole("CULTURAL"), "APPLICANT");
  });

  it("idempotent skip for ACCEPT when lastSubmission already ACCEPT", () => {
    assert.equal(flowDecisionAlreadyApplied("ACCEPT", { lastSubmission: { decision: "ACCEPT" } }), true);
  });
});
