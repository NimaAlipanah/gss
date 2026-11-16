import assert from "node:assert/strict";
import test from "node:test";
import express, { Express } from "express";
import request from "supertest";

/**
 * Regression — الگو: flowCallbacks.mount.test.ts کارورزی.
 * - callback بدون secret → 401 (fail-closed)
 * - callback با secret درست → به گیت بیزینسی می‌رسد
 */

function buildApp(controller: { assertSecret: (req: unknown) => void; publish: (req: unknown, body: unknown) => unknown }): Express {
  const app = express();
  app.use(express.json());
  // شبیه‌سازی mount دستی — نسخهٔ Nest در e2e چک می‌شود
  app.post("/api/flow-callbacks/inquiries/:id/publish", (req, res) => {
    try {
      controller.assertSecret(req);
      return res.json(controller.publish(req, req.body) ?? { ok: true });
    } catch (err) {
      return res.status(401).json({ ok: false });
    }
  });
  return app;
}

test("flow-callbacks — بدون secret رد می‌شود (401)", async () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = "test-secret-lims";
  try {
    const app = buildApp({
      assertSecret: (req) => {
        const header = String((req as { headers: Record<string, unknown> })["headers"]?.["x-internal-secret"] ?? "").trim();
        if (header !== "test-secret-lims") throw new Error("Unauthorized");
      },
      publish: () => ({ ok: true }),
    });
    const res = await request(app).post("/api/flow-callbacks/inquiries/x/publish").send({});
    assert.equal(res.status, 401);
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  }
});

test("flow-callbacks — با secret درست پاس می‌شود", async () => {
  const prev = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  process.env.FLOW_RUNTIME_INTERNAL_SECRET = "test-secret-lims";
  try {
    const app = buildApp({
      assertSecret: (req) => {
        const header = String((req as { headers: Record<string, unknown> })["headers"]?.["x-internal-secret"] ?? "").trim();
        if (header !== "test-secret-lims") throw new Error("Unauthorized");
      },
      publish: () => ({ ok: true }),
    });
    const res = await request(app)
      .post("/api/flow-callbacks/inquiries/x/publish")
      .set("x-internal-secret", "test-secret-lims")
      .send({});
    assert.equal(res.status, 200);
    assert.equal((res.body as { ok?: boolean }).ok, true);
  } finally {
    if (prev) process.env.FLOW_RUNTIME_INTERNAL_SECRET = prev;
    else delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
  }
});
