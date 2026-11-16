import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { verifyFlowRuntimeInternalSecret, assertFlowCallbackSecretConfiguredForDeploy } from "../src/lib/flowCallbackAuth";
import { FlowCallbackGate } from "../src/lib/flowCallbackGate";

/** گیت secret — الگو: flowCallbackAuth.test.ts کارورزی */
describe("flow callback auth", () => {
  it("rejects callbacks without the shared secret when one is configured", () => {
    const previous = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
    process.env.FLOW_RUNTIME_INTERNAL_SECRET = "s3cret";
    try {
      assert.equal(verifyFlowRuntimeInternalSecret({ headers: { "x-internal-secret": "s3cret" } } as never), true);
      assert.equal(verifyFlowRuntimeInternalSecret({ headers: {} } as never), false);
      assert.equal(verifyFlowRuntimeInternalSecret({ headers: { "x-internal-secret": "wrong" } } as never), false);
    } finally {
      if (previous == null) delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
      else process.env.FLOW_RUNTIME_INTERNAL_SECRET = previous;
    }
  });

  it("fails closed in strict mode even without a configured secret", () => {
    const secret = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
    const strict = process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET;
    process.env.FLOW_RUNTIME_INTERNAL_SECRET = "";
    process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET = "1";
    try {
      assert.equal(verifyFlowRuntimeInternalSecret({ headers: {} } as never), false);
    } finally {
      if (secret == null) delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
      else process.env.FLOW_RUNTIME_INTERNAL_SECRET = secret;
      if (strict == null) delete process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET;
      else process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET = strict;
    }
  });

  it("blocks production boot without a secret in strict mode", () => {
    const nodeEnv = process.env.NODE_ENV;
    const secret = process.env.FLOW_RUNTIME_INTERNAL_SECRET;
    const strict = process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET;
    process.env.NODE_ENV = "production";
    process.env.FLOW_RUNTIME_INTERNAL_SECRET = "";
    process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET = "1";
    try {
      assert.throws(() => assertFlowCallbackSecretConfiguredForDeploy(), /FLOW_RUNTIME_INTERNAL_SECRET/);
    } finally {
      if (nodeEnv == null) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = nodeEnv;
      if (secret == null) delete process.env.FLOW_RUNTIME_INTERNAL_SECRET;
      else process.env.FLOW_RUNTIME_INTERNAL_SECRET = secret;
      if (strict == null) delete process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET;
      else process.env.LIMS_REQUIRE_FLOW_CALLBACK_SECRET = strict;
    }
  });
});

/** گیت بیزینسی — وضعیت مجاز فقط از ردیف آینه DB، نه از body callback. */
describe("flow callback business gate", () => {
  const gate = new FlowCallbackGate({ inquiry: { findUnique: async () => null } } as never);

  it("rejects everything for a missing inquiry row", async () => {
    assert.equal((await gate.assertPublishAllowed("missing")).ok, false);
    assert.equal((await gate.assertCloseAnsweredAllowed("missing")).ok, false);
    assert.equal((await gate.assertExpireAllowed("missing")).ok, false);
    assert.equal((await gate.assertPargarOutboundAllowed("missing")).ok, false);
  });

  it("publish gate: only from APPROVED, idempotent when already PUBLISHED", async () => {
    const findUnique = async ({ where }: { where: { id: string } }) => {
      const rows: Record<string, { id: string; status: string; publishedAt: Date | null }> = {
        a: { id: "a", status: "APPROVED", publishedAt: null },
        b: { id: "b", status: "PUBLISHED", publishedAt: new Date() },
        c: { id: "c", status: "IN_REVIEW", publishedAt: null },
      };
      return rows[where.id] ?? null;
    };
    const g = new FlowCallbackGate({ inquiry: { findUnique } } as never);
    assert.deepEqual(await g.assertPublishAllowed("a"), { ok: true });
    assert.deepEqual(await g.assertPublishAllowed("b"), { ok: true, idempotent: true });
    const denied = await g.assertPublishAllowed("c");
    assert.equal(denied.ok, false);
  });

  it("pargar gate: only post-approval, idempotent with an existing letter number", async () => {
    const findUnique = async ({ where }: { where: { id: string } }) => {
      const rows: Record<string, { id: string; status: string; pargarLetterNo: string | null }> = {
        a: { id: "a", status: "CLOSED", pargarLetterNo: "PG-1" },
        b: { id: "b", status: "APPROVED", pargarLetterNo: null },
        c: { id: "c", status: "SUBMITTED", pargarLetterNo: null },
      };
      return rows[where.id] ?? null;
    };
    const g = new FlowCallbackGate({ inquiry: { findUnique } } as never);
    assert.deepEqual(await g.assertPargarOutboundAllowed("a"), { ok: true, idempotent: true });
    assert.deepEqual(await g.assertPargarOutboundAllowed("b"), { ok: true });
    assert.equal((await g.assertPargarOutboundAllowed("c")).ok, false);
  });

  it("expire gate: only from active flow statuses", async () => {
    const findUnique = async ({ where }: { where: { id: string } }) => {
      const rows: Record<string, { id: string; status: string }> = {
        a: { id: "a", status: "PUBLISHED" },
        b: { id: "b", status: "RETURNED" },
        c: { id: "c", status: "EXPIRED" },
      };
      return rows[where.id] ?? null;
    };
    const g = new FlowCallbackGate({ inquiry: { findUnique } } as never);
    assert.equal((await g.assertExpireAllowed("a")).ok, false);
    assert.deepEqual(await g.assertExpireAllowed("b"), { ok: true });
    assert.deepEqual(await g.assertExpireAllowed("c"), { ok: true, idempotent: true });
  });

  it("notification payload must be complete", () => {
    assert.equal(gate.assertNotificationPayload({}).ok, false);
    assert.equal(gate.assertNotificationPayload({ eventCode: "X", recipientIds: [], title: "t" }).ok, false);
    assert.equal(gate.assertNotificationPayload({ eventCode: "X", recipientIds: ["u1"], title: "t" }).ok, true);
  });
});
