import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { requireInternalSecret } from "../src/middleware/internalSecret";
import { stripClientBypass } from "../src/middleware/access";
import { statusFromFlowEvent, assertTransition } from "../src/lib/stateMachine";
import {
  assertEngineAllowed,
  FLOW_KEY_V2,
  isV2Case,
  startIdempotencyKey,
} from "../src/lib/flowEngine";

test("forged status in body is stripped (bypass)", () => {
  const clean = stripClientBypass({
    title: "t",
    status: "PUBLISHED",
    final_score: 99,
    gateOk: true,
    _bypass: true,
    decision: "APPROVE",
  } as Record<string, unknown>);
  assert.equal(clean.status, undefined);
  assert.equal(clean.final_score, undefined);
  assert.equal((clean as { decision?: string }).decision, "APPROVE");
});

test("callback derives status server-side; ignores client status", () => {
  const forged = { status: "PUBLISHED", decision: "RETURN", knowledge_id: "x" };
  const derived = statusFromFlowEvent("review-decided", forged, "UNDER_REVIEW");
  assert.equal(derived, "RETURNED");
  assert.notEqual(derived, "PUBLISHED");
});

test("publish-applied derives PUBLISHED; sla-event does not", () => {
  assert.equal(statusFromFlowEvent("publish-applied", {}, "UNDER_REVIEW"), "PUBLISHED");
  assert.equal(
    statusFromFlowEvent("sla-event", { event_type: "SLA_EXPIRE" }, "UNDER_REVIEW"),
    null
  );
});

test("dual-engine: v2 case blocks v1 path", () => {
  const row = {
    id: "k1",
    flow_key: FLOW_KEY_V2,
    flow_instance_id: "inst-1",
  };
  assert.equal(isV2Case(row), true);
  assert.throws(
    () => assertEngineAllowed(row, "v1"),
    (e: { status?: number; code?: string }) => e.status === 409 && e.code === "DUAL_ENGINE_BLOCKED"
  );
});

test("dual-engine: v1 case blocks v2 decide", () => {
  const row = {
    id: "k2",
    flow_key: "kms.knowledge.submit-review.v1",
    flow_instance_id: "inst-v1",
  };
  assert.throws(
    () => assertEngineAllowed(row, "v2"),
    (e: { code?: string }) => e.code === "DUAL_ENGINE_BLOCKED"
  );
});

test("start idempotency key stable per intent", () => {
  const a = startIdempotencyKey("kid-1", "SUBMIT_STANDARD");
  const b = startIdempotencyKey("kid-1", "SUBMIT_STANDARD");
  const c = startIdempotencyKey("kid-1", "SUBMIT_PROPOSED");
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /kms\.knowledge\.lifecycle\.v2/);
});

test("stateMachine mirror matches §4.2 (no UNDER_REVIEW→RE_REVIEW direct)", () => {
  assert.throws(() => assertTransition("UNDER_REVIEW", "RE_REVIEW"));
  assert.doesNotThrow(() => assertTransition("RETURNED", "RE_REVIEW"));
  assert.doesNotThrow(() => assertTransition("RE_REVIEW", "UNDER_REVIEW"));
});

test("bypass without secret ⇒ 403", async () => {
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = "test-secret-path-a";
  const app = express();
  app.use(express.json());
  app.post("/internal/flow/sla-event", requireInternalSecret, (_req, res) => {
    res.json({ ok: true, sideEffect: true });
  });

  const server = await new Promise<import("http").Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const port = addr.port;

  const noSecret = await fetch(`http://127.0.0.1:${port}/internal/flow/sla-event`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ knowledge_id: "x", status: "PUBLISHED" }),
  });
  assert.equal(noSecret.status, 403);
  const body = (await noSecret.json()) as { code?: string };
  assert.equal(body.code, "FORBIDDEN");

  const withSecret = await fetch(`http://127.0.0.1:${port}/internal/flow/sla-event`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-secret": "test-secret-path-a",
    },
    body: JSON.stringify({ knowledge_id: "x" }),
  });
  assert.equal(withSecret.status, 200);

  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
});
