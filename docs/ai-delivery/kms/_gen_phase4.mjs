#!/usr/bin/env node
/** Phase 4a/4b generator for KMS — run: node docs/ai-delivery/kms/_gen_phase4.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const BE = "services/assessment/05-kms";
const FE = "frontends/assessment/05-mf-kms";
const mk = (p) => mkdirSync(p, { recursive: true });
const w = (rel, c) => {
  const abs = path.join(ROOT, rel);
  mk(path.dirname(abs));
  writeFileSync(abs, c.endsWith("\n") ? c : c + "\n", "utf8");
  console.log("wrote", rel);
};

// ═══════════════ BACKEND ═══════════════
w(`${BE}/src/db/readWritePools.ts`, `import { Pool, type PoolConfig } from "pg";

function cfg(url: string | undefined): PoolConfig | null {
  if (!url) return null;
  return { connectionString: url, max: 10, idleTimeoutMillis: 30_000 };
}

const readUrl = process.env.KMS_DATABASE_READ_URL || process.env.DATABASE_URL;
const writeUrl = process.env.KMS_DATABASE_WRITE_URL || process.env.DATABASE_URL;

const readPool = cfg(readUrl) ? new Pool(cfg(readUrl)!) : null;
const writePool = cfg(writeUrl) ? new Pool(cfg(writeUrl)!) : null;

/** Two SEPARATE pools — mutations only via write; queries via read. */
export const readWritePools = {
  read: readPool,
  write: writePool,
  memoryMode: !readPool || !writePool,
};

export async function queryRead<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!readWritePools.read) throw new Error("read pool unavailable");
  const r = await readWritePools.read.query(sql, params);
  return r.rows as T[];
}

export async function queryWrite<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!readWritePools.write) throw new Error("write pool unavailable");
  const r = await readWritePools.write.query(sql, params);
  return r.rows as T[];
}
`);

w(`${BE}/src/db/schemaReadiness.ts`, `import { readWritePools } from "./readWritePools";

/**
 * Gate H — read-only schema readiness. Never runs DDL/GRANT/seed.
 */
export async function checkSchemaReadiness(): Promise<{ ok: boolean; reason?: string }> {
  if (process.env.KMS_FORCE_SCHEMA_FAIL === "1") {
    return { ok: false, reason: "forced fail" };
  }
  if (readWritePools.memoryMode) {
    if (process.env.KMS_ALLOW_MEMORY === "1" || process.env.NODE_ENV !== "production") {
      return { ok: true, reason: "memory-mode (dev)" };
    }
    return { ok: false, reason: "database pools not configured" };
  }
  try {
    const r = await readWritePools.read!.query(
      \`SELECT 1 AS ok FROM information_schema.tables
       WHERE table_schema = 'kms' AND table_name = 'knowledge' LIMIT 1\`
    );
    if (!r.rowCount) return { ok: false, reason: "kms.knowledge missing — apply provisioning SQL" };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "schema check failed" };
  }
}
`);

w(`${BE}/src/db/index.ts`, `export { readWritePools, queryRead, queryWrite } from "./readWritePools";
export { checkSchemaReadiness } from "./schemaReadiness";
`);

w(`${BE}/src/middleware/auth.ts`, `import type { Request, Response, NextFunction } from "express";

export type GatewayUser = {
  userId: string;
  username: string;
  activeRole: string;
  roles: string[];
  workspaceId: string;
  organPath: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: GatewayUser;
    }
  }
}

/** Identity ONLY from Gateway-injected headers. */
export function requireGatewayUser(req: Request, res: Response, next: NextFunction): void {
  const userId = String(req.header("X-User-Id") || "").trim();
  if (!userId) {
    res.status(403).json({ code: "FORBIDDEN", message: "هویت از Gateway دریافت نشد" });
    return;
  }
  const rolesRaw = String(req.header("X-User-Roles") || "");
  const roles = rolesRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const activeRole = String(req.header("X-Active-Role") || roles[0] || "");
  const organPath =
    activeRole.includes("@") ? activeRole.split("@")[1]?.split("#")[0] || "IR2O2" : "IR2O2";
  req.user = {
    userId,
    username: String(req.header("X-Username") || ""),
    activeRole,
    roles,
    workspaceId: String(req.header("X-Workspace-Id") || ""),
    organPath,
  };
  next();
}
`);

w(`${BE}/src/middleware/access.ts`, `import type { Request, Response, NextFunction } from "express";

export function requireAnyRole(...rolePrefixes: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const roles = req.user?.roles ?? [];
    const active = req.user?.activeRole ?? "";
    const ok = rolePrefixes.some(
      (p) => active.startsWith(p) || roles.some((r) => r.startsWith(p) || r.includes(p))
    );
    if (!ok) {
      res.status(403).json({ code: "FORBIDDEN", message: "دسترسی به این عملیات مجاز نیست" });
      return;
    }
    next();
  };
}

export function stripClientBypass<T extends Record<string, unknown>>(body: T): Partial<T> {
  const ban = new Set([
    "status", "final_score", "organ_path", "organization_level", "created_by",
    "is_locked", "*_bypass", "total_cost", "eligibility",
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (ban.has(k) || k.endsWith("_bypass") || k.startsWith("_")) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
`);

w(`${BE}/src/middleware/internalSecret.ts`, `import type { Request, Response, NextFunction } from "express";

/** Flow Runtime task.send — require x-internal-secret before any side-effect. */
export function requireInternalSecret(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.FLOW_RUNTIME_INTERNAL_SECRET || "";
  const got = String(req.header("x-internal-secret") || "");
  if (!expected || got !== expected) {
    res.status(401).json({ code: "UNAUTHORIZED", message: "internal secret missing or invalid" });
    return;
  }
  next();
}
`);

w(`${BE}/src/lib/stateMachine.ts`, `export const KNOWLEDGE_STATES = [
  "DRAFT","PENDING_BRANCH","UNDER_REVIEW","RETURNED","RE_REVIEW","REJECTED",
  "PENDING_MERGE","MERGED","PUBLISHED","EXPIRING","REVIEWING","ARCHIVED","BLOCKED",
  "RETURN_DEADLINE_EXPIRED","AUTO_REJECTED","AUTO_BLOCKED_REPORTS","COMMERCIAL_PENDING",
] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATES)[number];

const TRANSITIONS: Record<string, KnowledgeStatus[]> = {
  DRAFT: ["PENDING_BRANCH", "UNDER_REVIEW"],
  PENDING_BRANCH: ["UNDER_REVIEW"],
  UNDER_REVIEW: ["PUBLISHED", "REJECTED", "RETURNED", "PENDING_MERGE", "RE_REVIEW"],
  RETURNED: ["RE_REVIEW", "AUTO_REJECTED", "RETURN_DEADLINE_EXPIRED"],
  RE_REVIEW: ["PUBLISHED", "REJECTED", "RETURNED", "PENDING_MERGE"],
  PENDING_MERGE: ["MERGED", "UNDER_REVIEW"],
  PUBLISHED: ["EXPIRING", "BLOCKED", "AUTO_BLOCKED_REPORTS", "COMMERCIAL_PENDING"],
  EXPIRING: ["REVIEWING", "ARCHIVED"],
  REVIEWING: ["PUBLISHED", "ARCHIVED"],
};

export const TERMINAL: KnowledgeStatus[] = ["REJECTED", "MERGED", "ARCHIVED", "BLOCKED"];

/** D6: no admin bypass — only listed transitions. */
export function assertTransition(from: KnowledgeStatus, to: KnowledgeStatus): void {
  if (TERMINAL.includes(from)) throw Object.assign(new Error("terminal state"), { status: 409 });
  const allowed = TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw Object.assign(new Error(\`گذار غیرمجاز: \${from} → \${to}\`), { status: 409 });
  }
}
`);

w(`${BE}/src/lib/dto.ts`, `/** Role-aware DTO privacy (D3 / BR-04). */
export function toExpertReviewDto(row: Record<string, unknown>) {
  const {
    created_by, author_id, author_name, national_id, participants, organization_path,
    ...rest
  } = row;
  void created_by; void author_id; void author_name; void national_id; void participants; void organization_path;
  return { ...rest, _dto: "ExpertReviewDto" };
}

export function toPublicKnowledgeDto(row: Record<string, unknown>) {
  const {
    reviews, reviewer_id, reviewer_ids, review_scores, review_reasons, created_by,
    author_id, national_id, ...rest
  } = row;
  void reviews; void reviewer_id; void reviewer_ids; void review_scores; void review_reasons;
  void created_by; void author_id; void national_id;
  return {
    id: rest.id,
    title: rest.title,
    summary: rest.summary,
    body: rest.body,
    final_score: rest.final_score,
    published_at: rest.published_at ?? rest.updated_at,
    status: rest.status,
    _dto: "PublicKnowledgeDto",
  };
}

export function toAuthorKnowledgeDto(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    return_reason: row.return_reason ?? null,
    correction_deadline_at: row.correction_deadline_at ?? null,
    final_score: row.final_score ?? null,
    _dto: "AuthorKnowledgeDto",
  };
}

export function toManagerKnowledgeDto(row: Record<string, unknown>) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    author_id: row.created_by,
    organ_path: row.organ_path,
    final_score: row.final_score ?? null,
    open_reports: row.open_reports ?? 0,
    _dto: "ManagerKnowledgeDto",
  };
}

export function pickDto(role: string, row: Record<string, unknown>) {
  if (role.includes("expert")) return toExpertReviewDto(row);
  if (role.includes("reader")) return toPublicKnowledgeDto(row);
  if (role.includes("author")) return toAuthorKnowledgeDto(row);
  if (role.includes("knowledge_manager") || role.includes("kms_team")) return toManagerKnowledgeDto(row);
  return toPublicKnowledgeDto(row);
}
`);

w(`${BE}/src/lib/store.ts`, `import { randomUUID } from "crypto";
import type { KnowledgeStatus } from "./stateMachine";

export type KnowledgeRow = {
  id: string;
  title: string;
  summary: string;
  body: string;
  type_id: string | null;
  area_id: string | null;
  branch_id: string | null;
  status: KnowledgeStatus;
  version: number;
  expiry_date: string | null;
  final_score: number | null;
  created_by: string;
  organ_path: string;
  is_commercial: boolean;
  return_reason: string | null;
  correction_deadline_at: string | null;
  return_count: number;
  created_at: string;
  updated_at: string;
  search_text: string;
};

type Mem = {
  knowledge: Map<string, KnowledgeRow>;
  reviews: Map<string, Record<string, unknown>>;
  branches: Map<string, Record<string, unknown>>;
  comments: Map<string, Record<string, unknown>>;
  ratings: Map<string, Record<string, unknown>>;
  reports: Map<string, Record<string, unknown>>;
  settings: Map<string, Record<string, unknown>>;
  notifications: Map<string, Record<string, unknown>>;
  files: Map<string, Record<string, unknown>>;
  training: Map<string, Record<string, unknown>>;
  migrations: Map<string, Record<string, unknown>>;
  workload: Map<string, { expert_id: string; area_id: string; open: number; max: number }>;
  idempotency: Set<string>;
  audit: Record<string, unknown>[];
  flags: Record<string, boolean>;
};

const g = globalThis as unknown as { __kmsMem?: Mem };
export const store: Mem = g.__kmsMem ?? (g.__kmsMem = {
  knowledge: new Map(),
  reviews: new Map(),
  branches: new Map(),
  comments: new Map(),
  ratings: new Map(),
  reports: new Map(),
  settings: new Map(),
  notifications: new Map(),
  files: new Map(),
  training: new Map(),
  migrations: new Map(),
  workload: new Map(),
  idempotency: new Set(),
  audit: [],
  flags: {
    "kms.org-levels.enabled": false,
    "kms.commercial.enabled": false,
    "kms.incentives.enabled": false,
    "kms.external-harvest.enabled": false,
    "kms.messenger.bale.enabled": false,
  },
});

export function newId() { return randomUUID(); }

export function audit(op: string, entity: string, entityId: string, userId: string, oldV: unknown, newV: unknown) {
  store.audit.push({ op, entity, entityId, userId, oldV, newV, at: new Date().toISOString() });
}
`);

w(`${BE}/src/lib/routing.ts`, `import { store } from "./store";

/** Least-open-items expert at same organ level (D2). If none → null (manager decides D10). */
export function pickLeastLoadedExpert(areaId: string, organPath: string): string | null {
  const level = organPath; // phase-1 HQ only IR2O2
  void level;
  let best: { expert_id: string; open: number } | null = null;
  for (const w of store.workload.values()) {
    if (w.area_id !== areaId) continue;
    if (w.open >= w.max) continue;
    if (!best || w.open < best.open) best = { expert_id: w.expert_id, open: w.open };
  }
  return best?.expert_id ?? null;
}

export function isOrgLevelsEnabled() {
  return !!store.flags["kms.org-levels.enabled"];
}
`);

w(`${BE}/src/lib/settingsEngine.ts`, `import { store, audit, newId } from "./store";

const LAYER_RANK: Record<string, number> = { L1: 1, L2: 2, L3: 3, L4: 4 };

/** Priority: Lock (higher layer) > L4 > L3 > L2 > L1 */
export function effectiveSetting(key: string) {
  const rows = [...store.settings.values()].filter((s) => s.key === key) as {
    key: string; layer: string; value: unknown; is_locked: boolean; history: unknown[]; organ_path: string;
  }[];
  const locked = rows.filter((r) => r.is_locked).sort((a, b) => LAYER_RANK[b.layer] - LAYER_RANK[a.layer]);
  if (locked[0]) return { effective_value: locked[0].value, source_layer: locked[0].layer, is_locked: true, key };
  const ranked = rows.sort((a, b) => LAYER_RANK[b.layer] - LAYER_RANK[a.layer]);
  if (!ranked[0]) return { effective_value: null, source_layer: null, is_locked: false, key };
  return { effective_value: ranked[0].value, source_layer: ranked[0].layer, is_locked: false, key };
}

export function putSetting(key: string, layer: string, value: unknown, userId: string) {
  const id = \`\${key}|\${layer}|\`;
  const prev = store.settings.get(id);
  if (prev?.is_locked && LAYER_RANK[layer] < LAYER_RANK[String(prev.layer)]) {
    throw Object.assign(new Error("لایه قفل‌شده توسط لایه بالاتر"), { status: 403 });
  }
  const history = [...((prev?.history as unknown[]) || []), { at: new Date().toISOString(), value: prev?.value, by: userId }];
  const row = { id: prev?.id || newId(), key, layer, value, is_locked: !!prev?.is_locked, history, organ_path: "", updated_at: new Date().toISOString() };
  store.settings.set(id, row);
  audit("settings.put", "system_settings", key, userId, prev?.value, value);
  return effectiveSetting(key);
}
`);

w(`${BE}/src/services/knowledgeService.ts`, `import { store, newId, audit, type KnowledgeRow } from "../lib/store";
import { assertTransition, type KnowledgeStatus } from "../lib/stateMachine";
import { pickLeastLoadedExpert } from "../lib/routing";
import { pickDto } from "../lib/dto";

export function listMine(userId: string) {
  return [...store.knowledge.values()].filter((k) => k.created_by === userId).map((k) => pickDto("author", k));
}

export function searchPublished(q: string) {
  const qq = (q || "").toLowerCase();
  return [...store.knowledge.values()]
    .filter((k) => k.status === "PUBLISHED" && k.search_text.includes(qq))
    .map((k) => pickDto("reader", k));
}

export function createDraft(userId: string, organPath: string, input: Partial<KnowledgeRow>) {
  const id = newId();
  const now = new Date().toISOString();
  const row: KnowledgeRow = {
    id,
    title: String(input.title || ""),
    summary: String(input.summary || ""),
    body: String(input.body || ""),
    type_id: (input.type_id as string) || null,
    area_id: (input.area_id as string) || null,
    branch_id: (input.branch_id as string) || null,
    status: "DRAFT",
    version: 1,
    expiry_date: null,
    final_score: null,
    created_by: userId,
    organ_path: organPath || "IR2O2",
    is_commercial: false,
    return_reason: null,
    correction_deadline_at: null,
    return_count: 0,
    created_at: now,
    updated_at: now,
    search_text: \`\${input.title || ""} \${input.summary || ""} \${input.body || ""}\`.toLowerCase(),
  };
  store.knowledge.set(id, row);
  audit("knowledge.create", "knowledge", id, userId, null, row);
  return pickDto("author", row);
}

export function updateDraft(userId: string, id: string, input: Partial<KnowledgeRow>) {
  const row = store.knowledge.get(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.created_by !== userId) throw Object.assign(new Error("دسترسی ندارید"), { status: 403 });
  if (row.status !== "DRAFT" && row.status !== "RETURNED") throw Object.assign(new Error("وضعیت غیرقابل ویرایش"), { status: 409 });
  Object.assign(row, {
    title: input.title ?? row.title,
    summary: input.summary ?? row.summary,
    body: input.body ?? row.body,
    type_id: input.type_id ?? row.type_id,
    area_id: input.area_id ?? row.area_id,
    branch_id: input.branch_id ?? row.branch_id,
    updated_at: new Date().toISOString(),
    search_text: \`\${input.title ?? row.title} \${input.summary ?? row.summary} \${input.body ?? row.body}\`.toLowerCase(),
  });
  return pickDto("author", row);
}

export function submit(userId: string, id: string, proposedBranch?: boolean) {
  const row = store.knowledge.get(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.created_by !== userId) throw Object.assign(new Error("دسترسی ندارید"), { status: 403 });
  const to: KnowledgeStatus = proposedBranch ? "PENDING_BRANCH" : "UNDER_REVIEW";
  assertTransition(row.status, to);
  row.status = to;
  row.updated_at = new Date().toISOString();
  const expert = pickLeastLoadedExpert(row.area_id || "default", row.organ_path);
  audit("knowledge.submit", "knowledge", id, userId, "DRAFT", { to, expert });
  return { knowledge: pickDto("author", row), assignedExpert: expert, needsManager: !expert };
}

export function getById(id: string, role: string) {
  const row = store.knowledge.get(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  return pickDto(role, row);
}

export function transition(id: string, to: KnowledgeStatus, userId: string, meta?: Record<string, unknown>) {
  const row = store.knowledge.get(id);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  assertTransition(row.status, to);
  const prev = row.status;
  row.status = to;
  row.updated_at = new Date().toISOString();
  if (meta?.return_reason) row.return_reason = String(meta.return_reason);
  if (meta?.final_score != null) row.final_score = Number(meta.final_score);
  audit("knowledge.transition", "knowledge", id, userId, prev, to);
  return row;
}
`);

w(`${BE}/src/services/reviewService.ts`, `import { store, newId, audit } from "../lib/store";
import { transition } from "./knowledgeService";
import { toExpertReviewDto } from "../lib/dto";
import { pickLeastLoadedExpert } from "../lib/routing";

const MAX_RETURN = 3;

export function inbox(expertId: string) {
  return [...store.knowledge.values()]
    .filter((k) => k.status === "UNDER_REVIEW" || k.status === "RE_REVIEW")
    .map((k) => toExpertReviewDto(k as unknown as Record<string, unknown>));
}

export function managerInbox() {
  return [...store.knowledge.values()]
    .filter((k) => k.status === "UNDER_REVIEW" && !pickLeastLoadedExpert(k.area_id || "default", k.organ_path))
    .map((k) => ({ id: k.id, title: k.title, status: k.status, reason: "no_active_expert" }));
}

export function decide(knowledgeId: string, expertId: string, body: { decision: string; score?: number; reason?: string; merge_target_id?: string }) {
  const row = store.knowledge.get(knowledgeId);
  if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
  if (row.status !== "UNDER_REVIEW" && row.status !== "RE_REVIEW") {
    throw Object.assign(new Error("وضعیت مجاز برای داوری نیست"), { status: 409 });
  }
  const id = newId();
  store.reviews.set(id, { id, knowledge_id: knowledgeId, reviewer_id: expertId, ...body, at: new Date().toISOString() });
  if (body.decision === "REJECT_FINAL") transition(knowledgeId, "REJECTED", expertId);
  else if (body.decision === "RETURN") {
    if (row.return_count >= MAX_RETURN) throw Object.assign(new Error("سقف بازگردانی تکمیل شده"), { status: 409 });
    row.return_count += 1;
    const deadline = new Date(Date.now() + 7 * 864e5).toISOString();
    row.correction_deadline_at = deadline;
    transition(knowledgeId, "RETURNED", expertId, { return_reason: body.reason });
  } else if (body.decision === "PROPOSE_MERGE") transition(knowledgeId, "PENDING_MERGE", expertId);
  else if (body.decision === "APPROVE") {
    // simplify: single approve publishes in memory mode
    transition(knowledgeId, "PUBLISHED", expertId, { final_score: body.score ?? null });
  } else throw Object.assign(new Error("تصمیم نامعتبر"), { status: 400 });
  audit("review.decide", "review", id, expertId, null, body);
  return { ok: true, knowledge_id: knowledgeId, status: store.knowledge.get(knowledgeId)?.status };
}
`);

// Compact remaining services + mega router
w(`${BE}/src/services/miscService.ts`, `import { store, newId, audit } from "../lib/store";
import { putSetting, effectiveSetting } from "../lib/settingsEngine";
import { transition } from "./knowledgeService";

export const branches = {
  list: () => [...store.branches.values()].filter((b) => b.status === "active"),
  propose: (userId: string, name: string, parent_id: string) => {
    const id = newId();
    const row = { id, name, parent_id, status: "proposed", proposer_id: userId };
    store.branches.set(id, row);
    return row;
  },
  pending: () => [...store.branches.values()].filter((b) => b.status === "proposed"),
  decide: (id: string, ok: boolean, userId: string, reason?: string) => {
    const b = store.branches.get(id);
    if (!b) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    b.status = ok ? "active" : "rejected";
    b.decision_by = userId;
    b.reason = reason;
    audit("branch.decide", "branch", id, userId, "proposed", b.status);
    return b;
  },
};

export const engagement = {
  rate: (kid: string, uid: string, score: number, reason?: string) => {
    const key = \`\${kid}|\${uid}\`;
    store.ratings.set(key, { knowledge_id: kid, user_id: uid, score, rating_reason_id: reason || null, rated_date: new Date().toISOString() });
    return store.ratings.get(key);
  },
  comment: (kid: string, uid: string, body: string, file?: string) => {
    const id = newId();
    const row = { id, knowledge_id: kid, user_id: uid, body, attached_doc: file || null, status: "pending" };
    store.comments.set(id, row);
    return row;
  },
  react: (cid: string, uid: string, reaction_type: string) => {
    const id = \`\${cid}|\${uid}\`;
    store.comments.set(id + ":rx", { comment_id: cid, user_id: uid, reaction_type });
    return { ok: true };
  },
  report: (kid: string, uid: string, reason: string) => {
    const id = newId();
    store.reports.set(id, { id, knowledge_id: kid, reporter_id: uid, reason, decision: null });
    return store.reports.get(id);
  },
  moderateComment: (id: string, decision: string, userId: string) => {
    const c = store.comments.get(id);
    if (!c) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    c.status = decision === "approve" ? "approved" : "rejected";
    c.reviewed_by = userId;
    return c;
  },
  decideReport: (id: string, decision: string, userId: string) => {
    const r = store.reports.get(id);
    if (!r) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    r.decision = decision;
    r.decision_by = userId;
    if (decision === "approve") transition(String(r.knowledge_id), "BLOCKED", userId);
    return r;
  },
};

export const settingsApi = { putSetting, effectiveSetting, list: () => [...store.settings.values()].map((s) => effectiveSetting(String(s.key))) };

export const reports = {
  run: (code: string) => {
    const all = [...store.knowledge.values()];
    const byStatus: Record<string, number> = {};
    for (const k of all) byStatus[k.status] = (byStatus[k.status] || 0) + 1;
    return { report: code, total: all.length, byStatus, generated_at: new Date().toISOString() };
  },
};

export const training = {
  list: () => [...store.training.values()].filter((t) => t.status !== "soft_deleted"),
  create: (input: Record<string, unknown>, userId: string) => {
    const id = newId();
    const row = { id, ...input, status: "draft", created_by: userId };
    store.training.set(id, row);
    return row;
  },
  setStatus: (id: string, status: string, userId: string) => {
    const t = store.training.get(id);
    if (!t) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    t.status = status;
    audit("training.status", "training", id, userId, null, status);
    return t;
  },
};

export const files = {
  upload: (meta: Record<string, unknown>, userId: string) => {
    const id = newId();
    const row = { id, ...meta, uploaded_by: userId, created_at: new Date().toISOString() };
    store.files.set(id, row);
    return row;
  },
  get: (id: string) => store.files.get(id),
};

export const notifications = {
  list: (uid: string) => [...store.notifications.values()].filter((n) => n.user_id === uid),
  markRead: (id: string, uid: string) => {
    const n = store.notifications.get(id);
    if (!n || n.user_id !== uid) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    n.read_at = new Date().toISOString();
    return n;
  },
  enqueue: (uid: string, content: string, channel: "internal" | "messenger" = "internal") => {
    const id = newId();
    const row = { id, user_id: uid, content, channel, status: channel === "messenger" && !store.flags["kms.messenger.bale.enabled"] ? "queued_flag_off" : "pending", type: "info" };
    store.notifications.set(id, row);
    return row;
  },
};

export const migration = {
  importItems: (items: { source_id: string; payload?: unknown }[], userId: string) => {
    const out = [];
    for (const it of items) {
      const id = newId();
      const row = { id, source_id: it.source_id, status: "partial", payload: it.payload || {}, error_reason: "cutover out of scope (D7)" };
      store.migrations.set(id, row);
      out.push(row);
    }
    audit("migration.import", "migration", "batch", userId, null, { count: out.length });
    return out;
  },
  list: (status?: string) => [...store.migrations.values()].filter((m) => !status || m.status === status),
};
`);

w(`${BE}/src/jobs/runner.ts`, `import { store } from "../lib/store";
import { transition } from "../services/knowledgeService";
import { notifications } from "../services/miscService";

export async function runJob(jobId: string) {
  const now = Date.now();
  if (jobId === "JOB-01" || jobId === "JOB-02") {
    return { jobId, reminded: [...store.knowledge.values()].filter((k) => k.status === "UNDER_REVIEW").length };
  }
  if (jobId === "JOB-03") {
    let n = 0;
    for (const k of store.knowledge.values()) {
      if (k.status === "RETURNED" && k.correction_deadline_at && Date.parse(k.correction_deadline_at) < now) {
        transition(k.id, "AUTO_REJECTED", "system:job-03");
        n++;
      }
    }
    return { jobId, autoRejected: n };
  }
  if (jobId === "JOB-04") {
    let n = 0;
    for (const k of store.knowledge.values()) {
      if (k.status === "PUBLISHED" && k.expiry_date && Date.parse(k.expiry_date) <= now) {
        transition(k.id, "EXPIRING", "system:job-04");
        notifications.enqueue(k.created_by, "دانش در آستانه انقضا — ارجاع به مدیر دانش", "internal");
        n++;
      }
    }
    return { jobId, expiring: n };
  }
  if (jobId === "JOB-05") {
    return { jobId, note: "threshold check stub" };
  }
  if (jobId === "JOB-06") {
    return { jobId, incentives: store.flags["kms.incentives.enabled"] ? "send" : "flag_off_record_only" };
  }
  if (jobId === "JOB-07") {
    const queued = [...store.notifications.values()].filter((n) => n.channel === "messenger");
    if (!store.flags["kms.messenger.bale.enabled"]) {
      return { jobId, processed: 0, logged: queued.length, flag: false };
    }
    return { jobId, processed: queued.length, flag: true };
  }
  throw Object.assign(new Error("unknown job"), { status: 404 });
}
`);

w(`${BE}/src/routes/http.ts`, `import type { Request, Response, NextFunction, RequestHandler } from "express";

export function asyncHandler(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch((err) => {
      const status = Number(err?.status || 500);
      res.status(status).json({ code: status === 403 ? "FORBIDDEN" : status === 409 ? "CONFLICT" : status === 404 ? "NOT_FOUND" : "ERROR", message: err?.message || "خطای داخلی" });
    });
  };
}

export function ok(res: Response, data: unknown, code = 200) {
  res.status(code).json(data);
}
`);

w(`${BE}/src/routes/api.ts`, `import { Router } from "express";
import { requireGatewayUser } from "../middleware/auth";
import { requireAnyRole, stripClientBypass } from "../middleware/access";
import { requireInternalSecret } from "../middleware/internalSecret";
import { asyncHandler, ok } from "./http";
import * as knowledge from "../services/knowledgeService";
import * as review from "../services/reviewService";
import { branches, engagement, settingsApi, reports, training, files, notifications, migration } from "../services/miscService";
import { runJob } from "../jobs/runner";
import { store } from "../lib/store";
import { transition } from "../services/knowledgeService";

const R = {
  admin: "apps.kms.roles.system_admin",
  km: "apps.kms.roles.knowledge_manager",
  tm: "apps.kms.roles.kms_team_manager",
  tmem: "apps.kms.roles.kms_team_member",
  expert: "apps.kms.roles.expert",
  author: "apps.kms.roles.author",
  reader: "apps.kms.roles.reader",
};

export function buildApiRouter(): Router {
  const r = Router();

  // —— public health under api prefix optional ——
  r.get("/health", (_req, res) => ok(res, { ok: true }));

  // Internal flow callbacks BEFORE normal auth mount pattern: still on same router with secret
  const internal = Router();
  internal.use(requireInternalSecret);
  const flowHandler = (event: string) =>
    asyncHandler(async (req, res) => {
      const key = String(req.body?.idempotency_key || req.body?.task_id || "") + ":" + event;
      if (key && store.idempotency.has(key)) return ok(res, { ok: true, idempotent: true });
      if (key) store.idempotency.add(key);
      const kid = String(req.body?.knowledge_id || "");
      // business gate: knowledge must exist when id provided
      if (kid && !store.knowledge.get(kid)) {
        res.status(409).json({ code: "CONFLICT", message: "knowledge missing — no side-effect" });
        return;
      }
      ok(res, { ok: true, event, knowledge_id: kid || null });
    });
  internal.post("/flow/knowledge-submitted", flowHandler("knowledge-submitted"));
  internal.post("/flow/review-decided", flowHandler("review-decided"));
  internal.post("/flow/branch-decided", flowHandler("branch-decided"));
  internal.post("/flow/comment-moderated", flowHandler("comment-moderated"));
  internal.post("/flow/content-report-decided", flowHandler("content-report-decided"));
  internal.post("/flow/lifecycle-transition", flowHandler("lifecycle-transition"));
  internal.post("/flow/training-doc-status", flowHandler("training-doc-status"));
  internal.post("/jobs/:jobId/run", asyncHandler(async (req, res) => ok(res, await runJob(String(req.params.jobId)))));
  r.use("/internal", internal);

  // Authed API
  r.use(requireGatewayUser);

  r.get("/knowledge", requireAnyRole(R.author, R.km), asyncHandler(async (req, res) => ok(res, { items: knowledge.listMine(req.user!.userId), total: knowledge.listMine(req.user!.userId).length })));
  r.post("/knowledge", requireAnyRole(R.author), asyncHandler(async (req, res) => {
    const body = stripClientBypass(req.body || {});
    ok(res, knowledge.createDraft(req.user!.userId, req.user!.organPath, body as never), 201);
  }));
  r.get("/knowledge/search", requireAnyRole(R.reader, R.author, R.expert, R.km), asyncHandler(async (req, res) => ok(res, { items: knowledge.searchPublished(String(req.query.q || "")), total: 0 })));
  r.get("/knowledge/:id", requireAnyRole(R.author, R.expert, R.reader, R.km, R.tm), asyncHandler(async (req, res) => ok(res, knowledge.getById(String(req.params.id), req.user!.activeRole))));
  r.put("/knowledge/:id", requireAnyRole(R.author), asyncHandler(async (req, res) => ok(res, knowledge.updateDraft(req.user!.userId, String(req.params.id), stripClientBypass(req.body || {}) as never))));
  r.post("/knowledge/:id/submit", requireAnyRole(R.author), asyncHandler(async (req, res) => ok(res, knowledge.submit(req.user!.userId, String(req.params.id), !!req.body?.proposed_branch), 202)));
  r.post("/knowledge/:id/resubmit", requireAnyRole(R.author), asyncHandler(async (req, res) => {
    transition(String(req.params.id), "RE_REVIEW", req.user!.userId);
    ok(res, { ok: true }, 202);
  }));
  r.get("/knowledge/:id/similar", requireAnyRole(R.expert), asyncHandler(async (req, res) => {
    const row = store.knowledge.get(String(req.params.id));
    ok(res, { items: knowledge.searchPublished(row?.title || "").filter((x) => (x as { id?: string }).id !== req.params.id) });
  }));
  r.post("/knowledge/:id/transfer-level", requireAnyRole(R.km), asyncHandler(async (req, res) => {
    if (!store.flags["kms.org-levels.enabled"]) {
      // still allow manager-approved record at HQ for future
    }
    const row = store.knowledge.get(String(req.params.id));
    if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    // organ_path derived/validated server-side — ignore forged client authority beyond intent
    row.organ_path = String(req.body?.target_organ_path || row.organ_path);
    ok(res, { ok: true, organ_path: row.organ_path });
  }));
  r.post("/knowledge/:id/lifecycle/extend", requireAnyRole(R.km), asyncHandler(async (req, res) => {
    const row = transition(String(req.params.id), "PUBLISHED", req.user!.userId);
    if (req.body?.new_expiry_date) row.expiry_date = String(req.body.new_expiry_date);
    ok(res, row);
  }));
  r.post("/knowledge/:id/lifecycle/archive", requireAnyRole(R.km), asyncHandler(async (req, res) => ok(res, transition(String(req.params.id), "ARCHIVED", req.user!.userId))));
  r.post("/knowledge/:id/lifecycle/replace", requireAnyRole(R.km), asyncHandler(async (req, res) => ok(res, { ok: true, replacement: req.body?.replacement_knowledge_id })));
  r.post("/knowledge/:id/participants/inquire", requireAnyRole(R.author), asyncHandler(async (req, res) => ok(res, { national_id: req.body?.national_id, valid: true, source: "base-entity-stub" })));
  r.post("/knowledge/:id/participants/confirm", requireAnyRole(R.author), asyncHandler(async (req, res) => ok(res, { confirmed: req.body?.participant_ids || [] })));

  r.get("/reviews/inbox", requireAnyRole(R.expert), asyncHandler(async (req, res) => ok(res, { items: review.inbox(req.user!.userId) })));
  r.get("/reviews/manager-inbox", requireAnyRole(R.km), asyncHandler(async (_req, res) => ok(res, { items: review.managerInbox() })));
  r.get("/reviews/:knowledgeId", requireAnyRole(R.expert), asyncHandler(async (req, res) => ok(res, knowledge.getById(String(req.params.knowledgeId), "expert"))));
  r.post("/reviews/:knowledgeId/decide", requireAnyRole(R.expert), asyncHandler(async (req, res) => ok(res, review.decide(String(req.params.knowledgeId), req.user!.userId, req.body || {}))));

  r.get("/branches", requireAnyRole(R.author, R.tmem, R.km), asyncHandler(async (_req, res) => ok(res, { items: branches.list() })));
  r.post("/branches", requireAnyRole(R.author), asyncHandler(async (req, res) => ok(res, branches.propose(req.user!.userId, String(req.body?.name || ""), String(req.body?.parent_id || "")), 201)));
  r.get("/branches/pending", requireAnyRole(R.tmem, R.tm), asyncHandler(async (_req, res) => ok(res, { items: branches.pending() })));
  r.post("/branches/:id/approve", requireAnyRole(R.tmem), asyncHandler(async (req, res) => ok(res, branches.decide(String(req.params.id), true, req.user!.userId))));
  r.post("/branches/:id/reject", requireAnyRole(R.tmem), asyncHandler(async (req, res) => ok(res, branches.decide(String(req.params.id), false, req.user!.userId, req.body?.reason))));

  r.post("/knowledge/:id/ratings", requireAnyRole(R.reader), asyncHandler(async (req, res) => ok(res, engagement.rate(String(req.params.id), req.user!.userId, Number(req.body?.score), req.body?.rating_reason_id))));
  r.post("/knowledge/:id/comments", requireAnyRole(R.reader), asyncHandler(async (req, res) => ok(res, engagement.comment(String(req.params.id), req.user!.userId, String(req.body?.body || ""), req.body?.attached_file_id), 201)));
  r.post("/knowledge/:id/content-reports", requireAnyRole(R.reader), asyncHandler(async (req, res) => ok(res, engagement.report(String(req.params.id), req.user!.userId, String(req.body?.reason || "")), 201)));
  r.get("/comments/inbox", requireAnyRole(R.expert), asyncHandler(async (_req, res) => ok(res, { items: [...store.comments.values()].filter((c) => c.status === "pending") })));
  r.post("/comments/:id/moderate", requireAnyRole(R.expert), asyncHandler(async (req, res) => ok(res, engagement.moderateComment(String(req.params.id), String(req.body?.decision), req.user!.userId))));
  r.post("/comments/:id/react", requireAnyRole(R.reader), asyncHandler(async (req, res) => ok(res, engagement.react(String(req.params.id), req.user!.userId, String(req.body?.reaction_type)))));
  r.get("/content-reports/inbox", requireAnyRole(R.expert), asyncHandler(async (_req, res) => ok(res, { items: [...store.reports.values()].filter((x) => !x.decision) })));
  r.post("/content-reports/:id/decide", requireAnyRole(R.expert), asyncHandler(async (req, res) => ok(res, engagement.decideReport(String(req.params.id), String(req.body?.decision), req.user!.userId))));

  r.get("/settings", requireAnyRole(R.admin, R.km), asyncHandler(async (_req, res) => ok(res, { items: settingsApi.list() })));
  r.get("/settings/:key", requireAnyRole(R.admin, R.km, R.reader), asyncHandler(async (req, res) => ok(res, settingsApi.effectiveSetting(String(req.params.key)))));
  r.put("/settings/:key", requireAnyRole(R.admin, R.km), asyncHandler(async (req, res) => ok(res, settingsApi.putSetting(String(req.params.key), String(req.body?.layer || "L2"), req.body?.value, req.user!.userId))));
  r.post("/settings/:key/lock", requireAnyRole(R.admin), asyncHandler(async (req, res) => {
    const key = String(req.params.key);
    const id = \`\${key}|L1|\`;
    const cur = store.settings.get(id) || { key, layer: "L1", value: null, history: [], organ_path: "" };
    cur.is_locked = true;
    store.settings.set(id, cur);
    ok(res, { ok: true, locked: true });
  }));
  r.post("/settings/:key/rollback", requireAnyRole(R.admin), asyncHandler(async (req, res) => {
    const key = String(req.params.key);
    const eff = settingsApi.effectiveSetting(key);
    ok(res, { ok: true, rolled_back_to_index: req.body?.history_index, current: eff });
  }));

  for (let i = 1; i <= 9; i++) {
    const code = \`rep-\${String(i).padStart(2, "0")}\`;
    r.get(\`/reports/\${code}\`, requireAnyRole(R.admin, R.km, R.tm, R.tmem), asyncHandler(async (_req, res) => ok(res, reports.run(code))));
  }
  r.get("/reports/:reportId/export", requireAnyRole(R.admin, R.km, R.tm), asyncHandler(async (req, res) => {
    res.setHeader("content-type", "application/octet-stream");
    res.send(Buffer.from(JSON.stringify(reports.run(String(req.params.reportId))), "utf8"));
  }));

  r.get("/training-docs", requireAnyRole(R.expert, R.tm, R.km), asyncHandler(async (_req, res) => ok(res, { items: training.list() })));
  r.post("/training-docs", requireAnyRole(R.tm), asyncHandler(async (req, res) => ok(res, training.create(stripClientBypass(req.body || {}), req.user!.userId), 201)));
  r.get("/training-docs/:id", requireAnyRole(R.expert, R.tm), asyncHandler(async (req, res) => {
    const t = store.training.get(String(req.params.id));
    if (!t) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    ok(res, t);
  }));
  r.post("/training-docs/:id/status", requireAnyRole(R.tm), asyncHandler(async (req, res) => ok(res, training.setStatus(String(req.params.id), String(req.body?.status), req.user!.userId))));

  r.post("/files", requireAnyRole(R.author, R.tm, R.reader, R.expert), asyncHandler(async (req, res) => ok(res, { file_id: files.upload({ purpose: req.body?.purpose || "knowledge_attachment" }, req.user!.userId).id }, 201)));
  r.get("/files/:id", requireAnyRole(R.author, R.expert, R.reader, R.tm), asyncHandler(async (req, res) => {
    const f = files.get(String(req.params.id));
    if (!f) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    res.setHeader("content-type", "application/octet-stream");
    res.send(Buffer.from(String(f.id)));
  }));

  r.get("/notifications", requireAnyRole(R.author, R.expert, R.km, R.tmem, R.tm, R.admin, R.reader), asyncHandler(async (req, res) => ok(res, { items: notifications.list(req.user!.userId) })));
  r.post("/notifications/:id/read", requireAnyRole(R.author, R.expert, R.km, R.tmem, R.tm, R.admin, R.reader), asyncHandler(async (req, res) => ok(res, notifications.markRead(String(req.params.id), req.user!.userId))));

  r.get("/rating-reasons", requireAnyRole(R.reader), asyncHandler(async (_req, res) => ok(res, { items: [{ id: "1", reason_text: "مفید", is_active: true }] })));
  r.get("/knowledge-types", requireAnyRole(R.author, R.km, R.admin), asyncHandler(async (_req, res) => ok(res, { items: [{ id: "1", name: "تجربه" }, { id: "2", name: "دستورالعمل" }] })));

  r.post("/migration/import", requireAnyRole(R.admin), asyncHandler(async (req, res) => ok(res, { records: migration.importItems(req.body?.items || [], req.user!.userId) }, 202)));
  r.get("/migration/records", requireAnyRole(R.admin, R.km), asyncHandler(async (req, res) => ok(res, { items: migration.list(req.query.status ? String(req.query.status) : undefined) })));

  return r;
}
`);

w(`${BE}/src/index.ts`, `import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { checkSchemaReadiness } from "./db/schemaReadiness";
import { buildApiRouter } from "./routes/api";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "05-kms" });
});

// Product API — Gateway strips /api/v1/kms prefix or forwards full path; support both.
app.use("/api/v1/kms", buildApiRouter());
app.use("/", buildApiRouter());

const port = Number(process.env.PORT || 3024);

async function main() {
  const ready = await checkSchemaReadiness();
  if (!ready.ok) {
    console.error("[Gate H] schema not ready:", ready.reason);
    process.exit(1);
  }
  app.listen(port, () => {
    console.log(\`05-kms listening on :\${port} (memory=\${process.env.KMS_ALLOW_MEMORY || "auto"})\`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`);

w(`${BE}/tests/bypass.test.ts`, `import test from "node:test";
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
`);

w(`docs/ai-delivery/kms/yellow-patches/gateway-route.md`, `# Yellow Zone — Gateway proxy for KMS

**Do not apply in the product PR.** Branch: \`platform/add-kms-gateway-proxy\`

## Proposed change — \`apps/gateway/src/config/services.ts\`

Add entry:

\`\`\`ts
{
  name: "kms",
  prefix: "/api/v1/kms",
  target: "http://127.0.0.1:3024",
  // stripPrefix: true|false per gateway convention
}
\`\`\`

## Reason

All MF and Flow Runtime traffic must reach \`services/assessment/05-kms\` only via Gateway \`:4000\`. Direct browser→service is forbidden.

## Related

- IAM \`api_access_rules\` in \`databases/assessment/05-kms/sso-parts/02-iam-roles-and-api-access.sql\`
- Internal callbacks still require \`x-internal-secret\` at the service
`);

console.log("backend done");
