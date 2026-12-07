import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { requireGatewayUser } from "../src/middleware/auth";
import { canViewRow } from "../src/services/knowledgeService";
import type { KnowledgeRow } from "../src/lib/store";

const UUID_A = "11111111-2222-4333-8444-555555555555";
const UUID_B = "99999999-8888-4777-8666-555555555555";
const FAKE_ID = "CMPpr0001";

const AUTHOR_ROLE = "apps.kms.roles.author";
const READER_ROLE = "apps.kms.roles.reader";
const EXPERT_ROLE = "apps.kms.roles.expert";
const KM_ROLE = "apps.kms.roles.knowledge_manager";

function headers(userId: string, role: string) {
  return {
    "X-User-Id": userId,
    "X-Active-Role": role,
    "X-User-Roles": role,
  };
}

function listen(app: express.Express) {
  return new Promise<{ server: import("http").Server; port: number }>((resolve) => {
    const s = app.listen(0, () => {
      const addr = s.address();
      assert.ok(addr && typeof addr === "object");
      resolve({ server: s, port: (addr as { port: number }).port });
    });
  });
}

function close(server: import("http").Server) {
  return new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
}

// ---- B-49: IDOR gate on GET /knowledge/:id (pure decision table) ----

test("B-49 happy: author can view own unpublished row", () => {
  const row = { status: "UNDER_REVIEW", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, AUTHOR_ROLE, { userId: UUID_A }), true);
});

test("B-49 bypass: author cannot view another user's unpublished row", () => {
  const row = { status: "UNDER_REVIEW", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, AUTHOR_ROLE, { userId: UUID_B }), false);
});

test("B-49 bypass: reader cannot view another user's unpublished row (live repro case)", () => {
  const row = { status: "UNDER_REVIEW", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, READER_ROLE, { userId: UUID_B }), false);
});

test("B-49: reader can view published row", () => {
  const row = { status: "PUBLISHED", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, READER_ROLE, { userId: UUID_B }), true);
});

test("B-49: expert sees unpublished row only when assigned", () => {
  const row = { status: "UNDER_REVIEW", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, EXPERT_ROLE, { userId: UUID_B }, false), false);
  assert.equal(canViewRow(row, EXPERT_ROLE, { userId: UUID_B }, true), true);
});

test("B-49: manager (knowledge_manager) views any row (management view)", () => {
  const row = { status: "DRAFT", created_by: UUID_A } as Pick<KnowledgeRow, "status" | "created_by">;
  assert.equal(canViewRow(row, KM_ROLE, { userId: UUID_B }), true);
});

// ---- B-48: non-UUID X-User-Id → 400 INVALID_USER_ID, not 500 ----

test("B-48 bypass: non-UUID X-User-Id (CMPpr0001) → 400, not 500", async () => {
  const app = express();
  app.use(express.json());
  app.post("/knowledge", requireGatewayUser, (_req, res) => res.json({ ok: true }));
  const { server, port } = await listen(app);
  const res = await fetch(`http://127.0.0.1:${port}/knowledge`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers(FAKE_ID, AUTHOR_ROLE) },
    body: JSON.stringify({ title: "t" }),
  });
  assert.equal(res.status, 400);
  const body = (await res.json()) as { code?: string };
  assert.equal(body.code, "INVALID_USER_ID");
  await close(server);
});

test("B-48 happy: valid UUID X-User-Id passes identity middleware", async () => {
  const app = express();
  app.use(express.json());
  app.post(
    "/knowledge",
    requireGatewayUser,
    (req, res) => res.json({ ok: true, user: req.user?.userId })
  );
  const { server, port } = await listen(app);
  const res = await fetch(`http://127.0.0.1:${port}/knowledge`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers(UUID_A, AUTHOR_ROLE) },
    body: JSON.stringify({ title: "t" }),
  });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { user?: string };
  assert.equal(body.user, UUID_A);
  await close(server);
});
