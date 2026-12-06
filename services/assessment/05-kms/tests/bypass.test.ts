import test from "node:test";
import assert from "node:assert/strict";
import { stripClientBypass } from "../src/middleware/access";
import { assertTransition } from "../src/lib/stateMachine";
import { toExpertReviewDto, toPublicKnowledgeDto } from "../src/lib/dto";

test("stripClientBypass removes status", () => {
  const clean = stripClientBypass({ title: "a", status: "PUBLISHED", final_score: 9 });
  assert.equal(clean.title, "a");
  assert.equal(clean.status, undefined);
  assert.equal(clean.final_score, undefined);
});

test("illegal transition rejected", () => {
  assert.throws(() => assertTransition("DRAFT", "PUBLISHED"));
});

test("DTO privacy strips identities", () => {
  const row = { id: "1", title: "t", body: "b", created_by: "u1", national_id: "x", reviewer_ids: ["r1"], final_score: 5 };
  const ex = toExpertReviewDto(row);
  assert.equal((ex as { created_by?: string }).created_by, undefined);
  const pub = toPublicKnowledgeDto(row);
  assert.equal((pub as { reviewer_ids?: string[] }).reviewer_ids, undefined);
  assert.equal(pub.final_score, 5);
});
