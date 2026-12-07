import test from "node:test";
import assert from "node:assert/strict";
import { assertTransition, type KnowledgeStatus } from "../src/lib/stateMachine";

/**
 * B-47: stateMachine.ts must be a pure validator of WORKFLOW_RUNTIME_CONTRACT §4.2.
 * Every §4.2 from→to pair accepted; pairs outside §4.2 rejected.
 */

/** §4.2 transition table as [from, to, edgeIds...]. */
const EDGE42: [string, string, string[]][] = [
  ["DRAFT", "PENDING_BRANCH", ["e.submit_proposed_branch"]],
  ["DRAFT", "UNDER_REVIEW", ["e.submit_standard"]],
  ["PENDING_BRANCH", "UNDER_REVIEW", ["e.branch_approve", "e.branch_reject_continue"]],
  ["UNDER_REVIEW", "REJECTED", ["e.reject_final"]],
  ["UNDER_REVIEW", "RETURNED", ["e.return"]],
  ["UNDER_REVIEW", "PENDING_MERGE", ["e.propose_merge"]],
  ["UNDER_REVIEW", "PUBLISHED", ["e.publish_all_approved"]],
  // e.replace_expert is a self-loop (seat replacement / KM queue), no domain from→to change
  ["RETURNED", "RE_REVIEW", ["e.resubmit"]],
  ["RETURNED", "RETURN_DEADLINE_EXPIRED", ["e.correction_expired"]],
  ["RE_REVIEW", "UNDER_REVIEW", ["e.rereview_to_under"]],
  ["RE_REVIEW", "REJECTED", ["e.rereview_reject"]],
  ["PENDING_MERGE", "MERGED", ["e.merge_apply"]],
  ["PUBLISHED", "EXPIRING", ["e.lifecycle_expiring"]],
  ["EXPIRING", "REVIEWING", ["e.lifecycle_reviewing"]],
  ["REVIEWING", "PUBLISHED", ["e.lifecycle_extend"]],
  ["REVIEWING", "ARCHIVED", ["e.lifecycle_archive", "e.lifecycle_replace"]],
  ["PUBLISHED", "BLOCKED", ["e.report_block"]],
  ["PUBLISHED", "AUTO_BLOCKED_REPORTS", ["e.auto_block_reports"]],
  ["RETURN_DEADLINE_EXPIRED", "RE_REVIEW", ["e.majority_rereview"]],
  ["RETURN_DEADLINE_EXPIRED", "AUTO_REJECTED", ["e.majority_auto_reject"]],
];

test("every §4.2 from→to pair is accepted", () => {
  for (const [from, to] of EDGE42) {
    assert.doesNotThrow(
      () => assertTransition(from as KnowledgeStatus, to as KnowledgeStatus),
      `expected ${from} → ${to} allowed (contract §4.2)`
    );
  }
});

test("non-§4.2 pairs are rejected", () => {
  const rejected: [string, string, string][] = [
    // removed direct edge: correct path is RETURNED→RE_REVIEW (e.resubmit) / RE_REVIEW→UNDER_REVIEW (e.rereview_to_under)
    ["UNDER_REVIEW", "RE_REVIEW", "removed direct edge"],
    // invented
    ["DRAFT", "ARCHIVED", "invented"],
    ["DRAFT", "PUBLISHED", "invented"],
    ["RETURNED", "PUBLISHED", "invented"],
    // §4.2 has no RETURNED→AUTO_REJECTED (majority auto-reject only from RETURN_DEADLINE_EXPIRED)
    ["RETURNED", "AUTO_REJECTED", "outside §4.2"],
    ["RE_REVIEW", "RETURNED", "outside §4.2"],
    ["RE_REVIEW", "PENDING_MERGE", "outside §4.2"],
    ["RE_REVIEW", "PUBLISHED", "outside §4.2"],
    ["PUBLISHED", "COMMERCIAL_PENDING", "outside §4.2"],
  ];
  for (const [from, to, why] of rejected) {
    assert.throws(
      () => assertTransition(from as KnowledgeStatus, to as KnowledgeStatus),
      (e: { status?: number }) => e.status === 409,
      `${from} → ${to} must be rejected with 409 (${why})`
    );
  }
});

test("terminal states reject all outgoing transitions", () => {
  const terminals: KnowledgeStatus[] = ["MERGED", "ARCHIVED", "REJECTED", "BLOCKED"];
  for (const from of terminals) {
    for (const to of ["DRAFT", "PUBLISHED", "UNDER_REVIEW"] as KnowledgeStatus[]) {
      assert.throws(() => assertTransition(from, to));
    }
  }
});
