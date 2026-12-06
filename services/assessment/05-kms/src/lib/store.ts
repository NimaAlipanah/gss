import { randomUUID } from "crypto";
import { queryRead, queryWrite } from "../db/readWritePools";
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
  flow_instance_id: string | null;
  flow_key: string | null;
  ops_reason: string | null;
  needs_reconcile: boolean;
  replacement_count: number;
  round_snapshot_id: string | null;
  created_at: string;
  updated_at: string;
  search_text: string;
};

export type ReviewAssignmentRow = {
  id: string;
  knowledge_id: string;
  expert_id: string | null;
  seat_index: number;
  status: "ACTIVE" | "DONE" | "EXPIRED" | "CANCELLED" | "REPLACED";
  due_at: string | null;
  warn1_at: string | null;
  warn2_at: string | null;
  warn1_sent_at: string | null;
  warn2_sent_at: string | null;
  round_snapshot_id: string | null;
  created_at: string;
  updated_at: string;
};

type DbKnowledge = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  type_id: string | null;
  area_id: string | null;
  branch_id: string | null;
  status: KnowledgeStatus;
  version: number;
  expiry_date: string | null;
  final_score: string | number | null;
  created_by: string | null;
  organ_path: string | null;
  is_commercial: boolean;
  return_reason: string | null;
  correction_deadline_at: string | Date | null;
  return_count: number | null;
  flow_instance_id: string | null;
  flow_key: string | null;
  ops_reason: string | null;
  needs_reconcile: boolean | null;
  replacement_count: number | null;
  round_snapshot_id: string | null;
  created_at: string | Date;
  updated_at: string | Date;
};

export function newId() {
  return randomUUID();
}

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
}

function iso(v: string | Date | null | undefined): string | null {
  if (v == null) return null;
  return typeof v === "string" ? v : v.toISOString();
}

function mapKnowledge(r: DbKnowledge): KnowledgeRow {
  const title = r.title || "";
  const summary = r.summary || "";
  const body = r.body || "";
  return {
    id: r.id,
    title,
    summary,
    body,
    type_id: r.type_id,
    area_id: r.area_id,
    branch_id: r.branch_id,
    status: r.status,
    version: Number(r.version) || 1,
    expiry_date: r.expiry_date ? String(r.expiry_date).slice(0, 10) : null,
    final_score: r.final_score == null ? null : Number(r.final_score),
    created_by: r.created_by || "",
    organ_path: r.organ_path || "",
    is_commercial: !!r.is_commercial,
    return_reason: r.return_reason,
    correction_deadline_at: iso(r.correction_deadline_at),
    return_count: Number(r.return_count) || 0,
    flow_instance_id: r.flow_instance_id,
    flow_key: r.flow_key || null,
    ops_reason: r.ops_reason || null,
    needs_reconcile: !!r.needs_reconcile,
    replacement_count: Number(r.replacement_count) || 0,
    round_snapshot_id: r.round_snapshot_id || null,
    created_at: iso(r.created_at) || new Date().toISOString(),
    updated_at: iso(r.updated_at) || new Date().toISOString(),
    search_text: `${title} ${summary} ${body}`.toLowerCase(),
  };
}

/** Soft-ensure gateway user exists for FK columns (skip non-UUID / empty). */
export async function ensureUser(userId: string): Promise<void> {
  if (!userId || !isUuid(userId)) return;
  await queryWrite(
    `INSERT INTO kms.users (id) VALUES ($1::uuid) ON CONFLICT (id) DO NOTHING`,
    [userId]
  );
}

export async function audit(
  op: string,
  entity: string,
  entityId: string,
  userId: string,
  oldV: unknown,
  newV: unknown
): Promise<void> {
  await queryWrite(
    `INSERT INTO kms.audit_logs (user_id, entity_type, entity_id, operation, old_value, new_value)
     VALUES ($1::uuid, $2, $3::uuid, $4, $5::jsonb, $6::jsonb)`,
    [
      userId && isUuid(userId) ? userId : null,
      entity,
      entityId && isUuid(entityId) ? entityId : null,
      op,
      JSON.stringify(oldV ?? null),
      JSON.stringify(newV ?? null),
    ]
  );
}

const K_SELECT = `SELECT id, title, summary, body, type_id, area_id, branch_id, status::text AS status,
  version, expiry_date::text AS expiry_date, final_score, created_by, organ_path, is_commercial,
  return_reason, correction_deadline_at, return_count, flow_instance_id, flow_key, ops_reason,
  COALESCE(needs_reconcile, FALSE) AS needs_reconcile,
  COALESCE(replacement_count, 0) AS replacement_count, round_snapshot_id,
  created_at, updated_at
  FROM kms.knowledge WHERE deleted_at IS NULL`;

export async function listAllKnowledge(): Promise<KnowledgeRow[]> {
  const rows = await queryRead<DbKnowledge>(K_SELECT);
  return rows.map(mapKnowledge);
}

export async function listKnowledgeByAuthor(userId: string): Promise<KnowledgeRow[]> {
  const rows = await queryRead<DbKnowledge>(`${K_SELECT} AND created_by = $1::uuid`, [userId]);
  return rows.map(mapKnowledge);
}

export async function listKnowledgeByStatuses(statuses: KnowledgeStatus[]): Promise<KnowledgeRow[]> {
  const rows = await queryRead<DbKnowledge>(`${K_SELECT} AND status::text = ANY($1::text[])`, [
    statuses,
  ]);
  return rows.map(mapKnowledge);
}

export async function searchPublishedKnowledge(q: string): Promise<KnowledgeRow[]> {
  const qq = (q || "").trim().toLowerCase();
  const rows = await queryRead<DbKnowledge>(
    `${K_SELECT} AND status = 'PUBLISHED'::kms.knowledge_status
     AND (title ILIKE $1 OR summary ILIKE $1 OR body ILIKE $1)`,
    [`%${qq}%`]
  );
  return rows.map(mapKnowledge);
}

export async function getKnowledge(id: string): Promise<KnowledgeRow | null> {
  const rows = await queryRead<DbKnowledge>(`${K_SELECT} AND id = $1::uuid`, [id]);
  return rows[0] ? mapKnowledge(rows[0]) : null;
}

export async function insertKnowledge(row: KnowledgeRow): Promise<KnowledgeRow> {
  await ensureUser(row.created_by);
  await queryWrite(
    `INSERT INTO kms.knowledge (
      id, title, summary, body, type_id, area_id, branch_id, status, version,
      expiry_date, final_score, created_by, organ_path, is_commercial,
      return_reason, correction_deadline_at, return_count, flow_instance_id,
      flow_key, ops_reason, needs_reconcile, replacement_count, round_snapshot_id
    ) VALUES (
      $1::uuid, $2, $3, $4, $5::uuid, $6::uuid, $7::uuid, $8::kms.knowledge_status, $9,
      $10::date, $11, $12::uuid, $13, $14,
      $15, $16::timestamptz, $17, $18,
      $19, $20, $21, $22, $23::uuid
    )`,
    [
      row.id,
      row.title,
      row.summary || null,
      row.body,
      row.type_id,
      row.area_id,
      row.branch_id,
      row.status,
      row.version,
      row.expiry_date,
      row.final_score,
      row.created_by,
      row.organ_path,
      row.is_commercial,
      row.return_reason,
      row.correction_deadline_at,
      row.return_count,
      row.flow_instance_id,
      row.flow_key,
      row.ops_reason,
      !!row.needs_reconcile,
      row.replacement_count || 0,
      row.round_snapshot_id,
    ]
  );
  return (await getKnowledge(row.id))!;
}

export async function updateKnowledgeFields(
  id: string,
  patch: Partial<KnowledgeRow>
): Promise<KnowledgeRow | null> {
  const cur = await getKnowledge(id);
  if (!cur) return null;
  const next: KnowledgeRow = {
    ...cur,
    ...patch,
    id: cur.id,
    updated_at: new Date().toISOString(),
  };
  await queryWrite(
    `UPDATE kms.knowledge SET
      title = $2, summary = $3, body = $4, type_id = $5::uuid, area_id = $6::uuid,
      branch_id = $7::uuid, status = $8::kms.knowledge_status, version = $9,
      expiry_date = $10::date, final_score = $11, organ_path = $12, is_commercial = $13,
      return_reason = $14, correction_deadline_at = $15::timestamptz, return_count = $16,
      flow_instance_id = $17, flow_key = $18, ops_reason = $19, needs_reconcile = $20,
      replacement_count = $21, round_snapshot_id = $22::uuid, updated_at = NOW(),
      archived_at = CASE WHEN $8 = 'ARCHIVED' THEN COALESCE(archived_at, NOW()) ELSE archived_at END
     WHERE id = $1::uuid AND deleted_at IS NULL`,
    [
      id,
      next.title,
      next.summary || null,
      next.body,
      next.type_id,
      next.area_id,
      next.branch_id,
      next.status,
      next.version,
      next.expiry_date,
      next.final_score,
      next.organ_path,
      next.is_commercial,
      next.return_reason,
      next.correction_deadline_at,
      next.return_count,
      next.flow_instance_id,
      next.flow_key,
      next.ops_reason,
      !!next.needs_reconcile,
      next.replacement_count || 0,
      next.round_snapshot_id,
    ]
  );
  return getKnowledge(id);
}

export async function insertReview(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  const reviewerId = String(row.reviewer_id || "");
  await ensureUser(reviewerId);
  const decisionRaw = String(row.decision || "");
  const decisionMap: Record<string, string> = {
    APPROVE: "approve",
    REJECT_FINAL: "reject",
    RETURN: "return",
    PROPOSE_MERGE: "propose_merge",
    approve: "approve",
    reject: "reject",
    return: "return",
    propose_merge: "propose_merge",
  };
  const decision = decisionMap[decisionRaw] || null;
  await queryWrite(
    `INSERT INTO kms.reviews (id, knowledge_id, reviewer_id, decision, score, reason, decision_date)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, NOW())`,
    [
      id,
      row.knowledge_id,
      reviewerId,
      decision,
      row.score ?? null,
      row.reason ?? null,
    ]
  );
  return { ...row, id, decision };
}

export async function listBranches(status?: string): Promise<Record<string, unknown>[]> {
  if (status) {
    return queryRead(
      `SELECT id, parent_id, name, status, proposer_id, decision_by, decision_date
       FROM kms.knowledge_branches WHERE deleted_at IS NULL AND status = $1`,
      [status]
    );
  }
  return queryRead(
    `SELECT id, parent_id, name, status, proposer_id, decision_by, decision_date
     FROM kms.knowledge_branches WHERE deleted_at IS NULL`
  );
}

export async function getBranch(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT id, parent_id, name, status, proposer_id, decision_by, decision_date
     FROM kms.knowledge_branches WHERE id = $1::uuid AND deleted_at IS NULL`,
    [id]
  );
  return rows[0] || null;
}

export async function insertBranch(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  if (row.proposer_id) await ensureUser(String(row.proposer_id));
  await queryWrite(
    `INSERT INTO kms.knowledge_branches (id, parent_id, name, status, proposer_id)
     VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid)`,
    [id, row.parent_id || null, row.name, row.status || "proposed", row.proposer_id || null]
  );
  return (await getBranch(id))!;
}

export async function updateBranch(
  id: string,
  patch: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const cur = await getBranch(id);
  if (!cur) return null;
  if (patch.decision_by) await ensureUser(String(patch.decision_by));
  await queryWrite(
    `UPDATE kms.knowledge_branches SET
      status = COALESCE($2, status),
      decision_by = COALESCE($3::uuid, decision_by),
      decision_date = CASE WHEN $2 IS NOT NULL THEN CURRENT_DATE ELSE decision_date END,
      updated_at = NOW()
     WHERE id = $1::uuid`,
    [id, patch.status ?? null, patch.decision_by ?? null]
  );
  return getBranch(id);
}

export async function upsertRating(row: {
  knowledge_id: string;
  user_id: string;
  score: number;
  rating_reason_id?: string | null;
}): Promise<Record<string, unknown>> {
  await ensureUser(row.user_id);
  const rows = await queryWrite<Record<string, unknown>>(
    `INSERT INTO kms.user_ratings (knowledge_id, user_id, score, rating_reason_id, rated_date)
     VALUES ($1::uuid, $2::uuid, $3, $4::uuid, NOW())
     ON CONFLICT (knowledge_id, user_id) DO UPDATE SET
       score = EXCLUDED.score,
       rating_reason_id = EXCLUDED.rating_reason_id,
       rated_date = NOW()
     RETURNING *`,
    [row.knowledge_id, row.user_id, row.score, row.rating_reason_id || null]
  );
  return rows[0];
}

export async function insertComment(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  await ensureUser(String(row.user_id));
  await queryWrite(
    `INSERT INTO kms.comments (id, knowledge_id, user_id, body, attached_doc, status)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6)`,
    [
      id,
      row.knowledge_id,
      row.user_id,
      row.body,
      row.attached_doc || null,
      row.status || "pending",
    ]
  );
  return (await getComment(id))!;
}

export async function getComment(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.comments WHERE id = $1::uuid AND deleted_at IS NULL`,
    [id]
  );
  return rows[0] || null;
}

export async function listPendingComments(): Promise<Record<string, unknown>[]> {
  return queryRead(`SELECT * FROM kms.comments WHERE status = 'pending' AND deleted_at IS NULL`);
}

export async function updateComment(
  id: string,
  patch: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const cur = await getComment(id);
  if (!cur) return null;
  if (patch.reviewed_by) await ensureUser(String(patch.reviewed_by));
  await queryWrite(
    `UPDATE kms.comments SET
      status = COALESCE($2, status),
      reviewed_by = COALESCE($3::uuid, reviewed_by),
      reviewed_date = CASE WHEN $2 IS NOT NULL THEN NOW() ELSE reviewed_date END,
      updated_at = NOW()
     WHERE id = $1::uuid`,
    [id, patch.status ?? null, patch.reviewed_by ?? null]
  );
  return getComment(id);
}

export async function upsertCommentReaction(
  commentId: string,
  userId: string,
  reactionType: string
): Promise<Record<string, unknown>> {
  await ensureUser(userId);
  const rows = await queryWrite<Record<string, unknown>>(
    `INSERT INTO kms.comment_reactions (comment_id, user_id, reaction_type)
     VALUES ($1::uuid, $2::uuid, $3)
     ON CONFLICT (comment_id, user_id) DO UPDATE SET
       reaction_type = EXCLUDED.reaction_type, updated_at = NOW()
     RETURNING *`,
    [commentId, userId, reactionType]
  );
  return rows[0];
}

export async function insertReport(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  await ensureUser(String(row.reporter_id));
  await queryWrite(
    `INSERT INTO kms.content_reports (id, knowledge_id, reporter_id, reason)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4)`,
    [id, row.knowledge_id, row.reporter_id, row.reason]
  );
  return (await getReport(id))!;
}

export async function getReport(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.content_reports WHERE id = $1::uuid`,
    [id]
  );
  return rows[0] || null;
}

export async function listOpenReports(): Promise<Record<string, unknown>[]> {
  return queryRead(`SELECT * FROM kms.content_reports WHERE decision IS NULL`);
}

export async function updateReport(
  id: string,
  patch: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  const cur = await getReport(id);
  if (!cur) return null;
  if (patch.decision_by) await ensureUser(String(patch.decision_by));
  await queryWrite(
    `UPDATE kms.content_reports SET
      decision = COALESCE($2, decision),
      decision_by = COALESCE($3::uuid, decision_by),
      updated_at = NOW()
     WHERE id = $1::uuid`,
    [id, patch.decision ?? null, patch.decision_by ?? null]
  );
  return getReport(id);
}

export async function listSettingsRows(key?: string): Promise<Record<string, unknown>[]> {
  if (key) {
    return queryRead(`SELECT * FROM kms.system_settings WHERE key = $1`, [key]);
  }
  return queryRead(`SELECT * FROM kms.system_settings`);
}

export async function upsertSetting(row: {
  key: string;
  layer: string;
  value: unknown;
  is_locked?: boolean;
  history?: unknown[];
  organ_path?: string;
  last_modified_by?: string;
}): Promise<Record<string, unknown>> {
  const organ = row.organ_path ?? "";
  if (row.last_modified_by) await ensureUser(row.last_modified_by);
  const rows = await queryWrite<Record<string, unknown>>(
    `INSERT INTO kms.system_settings (key, layer, value, is_locked, history, organ_path, last_modified_by, updated_at)
     VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, $6, $7::uuid, NOW())
     ON CONFLICT (key, layer, organ_path) DO UPDATE SET
       value = EXCLUDED.value,
       is_locked = EXCLUDED.is_locked,
       history = EXCLUDED.history,
       last_modified_by = EXCLUDED.last_modified_by,
       updated_at = NOW()
     RETURNING *`,
    [
      row.key,
      row.layer,
      JSON.stringify(row.value ?? null),
      !!row.is_locked,
      JSON.stringify(row.history || []),
      organ,
      row.last_modified_by || null,
    ]
  );
  return rows[0];
}

export async function lockSettingL1(key: string, userId: string): Promise<void> {
  await ensureUser(userId);
  await queryWrite(
    `INSERT INTO kms.system_settings (key, layer, value, is_locked, history, organ_path, last_modified_by, updated_at)
     VALUES ($1, 'L1', 'null'::jsonb, TRUE, '[]'::jsonb, '', $2::uuid, NOW())
     ON CONFLICT (key, layer, organ_path) DO UPDATE SET
       is_locked = TRUE, last_modified_by = EXCLUDED.last_modified_by, updated_at = NOW()`,
    [key, userId]
  );
}

export async function listNotifications(userId: string): Promise<Record<string, unknown>[]> {
  return queryRead(
    `SELECT * FROM kms.notifications WHERE user_id = $1::uuid ORDER BY created_at DESC`,
    [userId]
  );
}

export async function getNotification(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.notifications WHERE id = $1::uuid`,
    [id]
  );
  return rows[0] || null;
}

export async function insertNotification(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  await ensureUser(String(row.user_id));
  await queryWrite(
    `INSERT INTO kms.notifications (id, user_id, knowledge_id, type, content, channel, status)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7)`,
    [
      id,
      row.user_id,
      row.knowledge_id || null,
      row.type || "info",
      row.content,
      row.channel || "internal",
      row.status || "pending",
    ]
  );
  return (await getNotification(id))!;
}

export async function markNotificationRead(
  id: string,
  userId: string
): Promise<Record<string, unknown> | null> {
  const rows = await queryWrite<Record<string, unknown>>(
    `UPDATE kms.notifications SET read_at = NOW()
     WHERE id = $1::uuid AND user_id = $2::uuid
     RETURNING *`,
    [id, userId]
  );
  return rows[0] || null;
}

export async function listMessengerNotifications(): Promise<Record<string, unknown>[]> {
  return queryRead(`SELECT * FROM kms.notifications WHERE channel = 'messenger'`);
}

export async function insertFile(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  if (row.uploaded_by) await ensureUser(String(row.uploaded_by));
  await queryWrite(
    `INSERT INTO kms.attached_files (id, knowledge_id, storage_key, file_name, mime_type, purpose, uploaded_by)
     VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::uuid)`,
    [
      id,
      row.knowledge_id || null,
      row.storage_key || id,
      row.file_name || null,
      row.mime_type || null,
      row.purpose || null,
      row.uploaded_by || null,
    ]
  );
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.attached_files WHERE id = $1::uuid`,
    [id]
  );
  return rows[0];
}

export async function getFile(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.attached_files WHERE id = $1::uuid AND deleted_at IS NULL`,
    [id]
  );
  return rows[0] || null;
}

export async function listTraining(): Promise<Record<string, unknown>[]> {
  return queryRead(
    `SELECT * FROM kms.expert_training_documents WHERE deleted_at IS NULL AND status <> 'soft_deleted'`
  );
}

export async function getTraining(id: string): Promise<Record<string, unknown> | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.expert_training_documents WHERE id = $1::uuid AND deleted_at IS NULL`,
    [id]
  );
  return rows[0] || null;
}

export async function insertTraining(row: Record<string, unknown>): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  await queryWrite(
    `INSERT INTO kms.expert_training_documents (id, title, file_id, area_id, knowledge_type_id, role_scope, version, status)
     VALUES ($1::uuid, $2, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8)`,
    [
      id,
      row.title || "",
      row.file_id || null,
      row.area_id || null,
      row.knowledge_type_id || row.type_id || null,
      row.role_scope || null,
      row.version || null,
      row.status || "draft",
    ]
  );
  return (await getTraining(id))!;
}

export async function updateTrainingStatus(
  id: string,
  status: string
): Promise<Record<string, unknown> | null> {
  const rows = await queryWrite<Record<string, unknown>>(
    `UPDATE kms.expert_training_documents SET status = $2, updated_at = NOW(),
       deleted_at = CASE WHEN $2 = 'soft_deleted' THEN NOW() ELSE deleted_at END
     WHERE id = $1::uuid
     RETURNING *`,
    [id, status]
  );
  return rows[0] || null;
}

export async function insertMigrationRecord(
  row: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const id = String(row.id || newId());
  await queryWrite(
    `INSERT INTO kms.migration_records (id, source_id, target_knowledge_id, status, error_reason, payload)
     VALUES ($1::uuid, $2, $3::uuid, $4, $5, $6::jsonb)`,
    [
      id,
      row.source_id,
      row.target_knowledge_id || null,
      row.status || "partial",
      row.error_reason || null,
      JSON.stringify(row.payload ?? {}),
    ]
  );
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.migration_records WHERE id = $1::uuid`,
    [id]
  );
  return rows[0];
}

export async function listMigrationRecords(status?: string): Promise<Record<string, unknown>[]> {
  if (status) {
    return queryRead(`SELECT * FROM kms.migration_records WHERE status = $1`, [status]);
  }
  return queryRead(`SELECT * FROM kms.migration_records`);
}

export async function listWorkload(): Promise<
  { expert_id: string; area_id: string; open: number; max: number }[]
> {
  const rows = await queryRead<{
    expert_id: string;
    area_id: string | null;
    current_open_items: number;
    max_open_items: number;
  }>(
    `SELECT expert_id, area_id, current_open_items, max_open_items FROM kms.expert_workload_policies`
  );
  return rows.map((r) => ({
    expert_id: r.expert_id,
    area_id: r.area_id || "default",
    open: Number(r.current_open_items) || 0,
    max: Number(r.max_open_items) || 10,
  }));
}

export async function getFeatureFlag(key: string): Promise<boolean> {
  const rows = await queryRead<{ enabled: boolean }>(
    `SELECT enabled FROM kms.feature_flags WHERE key = $1`,
    [key]
  );
  return !!rows[0]?.enabled;
}

export async function claimIdempotencyKey(key: string): Promise<"claimed" | "exists"> {
  if (!key) return "claimed";
  const rows = await queryWrite<{ key: string }>(
    `INSERT INTO kms.flow_idempotency (key) VALUES ($1)
     ON CONFLICT (key) DO NOTHING
     RETURNING key`,
    [key]
  );
  return rows[0] ? "claimed" : "exists";
}

function mapAssignment(r: Record<string, unknown>): ReviewAssignmentRow {
  return {
    id: String(r.id),
    knowledge_id: String(r.knowledge_id),
    expert_id: r.expert_id ? String(r.expert_id) : null,
    seat_index: Number(r.seat_index) || 0,
    status: String(r.status || "ACTIVE") as ReviewAssignmentRow["status"],
    due_at: iso(r.due_at as string | Date | null),
    warn1_at: iso(r.warn1_at as string | Date | null),
    warn2_at: iso(r.warn2_at as string | Date | null),
    warn1_sent_at: iso(r.warn1_sent_at as string | Date | null),
    warn2_sent_at: iso(r.warn2_sent_at as string | Date | null),
    round_snapshot_id: r.round_snapshot_id ? String(r.round_snapshot_id) : null,
    created_at: iso(r.created_at as string | Date) || new Date().toISOString(),
    updated_at: iso(r.updated_at as string | Date) || new Date().toISOString(),
  };
}

export async function listActiveAssignments(
  knowledgeId?: string
): Promise<ReviewAssignmentRow[]> {
  const rows = knowledgeId
    ? await queryRead<Record<string, unknown>>(
        `SELECT * FROM kms.review_assignments WHERE status = 'ACTIVE' AND knowledge_id = $1::uuid`,
        [knowledgeId]
      )
    : await queryRead<Record<string, unknown>>(
        `SELECT * FROM kms.review_assignments WHERE status = 'ACTIVE'`
      );
  return rows.map(mapAssignment);
}

export async function getAssignment(id: string): Promise<ReviewAssignmentRow | null> {
  const rows = await queryRead<Record<string, unknown>>(
    `SELECT * FROM kms.review_assignments WHERE id = $1::uuid`,
    [id]
  );
  return rows[0] ? mapAssignment(rows[0]) : null;
}

export async function insertAssignment(
  row: Partial<ReviewAssignmentRow> & { knowledge_id: string }
): Promise<ReviewAssignmentRow> {
  const id = row.id || newId();
  if (row.expert_id) await ensureUser(row.expert_id);
  await queryWrite(
    `INSERT INTO kms.review_assignments (
      id, knowledge_id, expert_id, seat_index, status, due_at, warn1_at, warn2_at, round_snapshot_id
    ) VALUES (
      $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::timestamptz, $7::timestamptz, $8::timestamptz, $9::uuid
    )`,
    [
      id,
      row.knowledge_id,
      row.expert_id || null,
      row.seat_index ?? 0,
      row.status || "ACTIVE",
      row.due_at || null,
      row.warn1_at || null,
      row.warn2_at || null,
      row.round_snapshot_id || null,
    ]
  );
  return (await getAssignment(id))!;
}

export async function updateAssignment(
  id: string,
  patch: Partial<ReviewAssignmentRow>
): Promise<ReviewAssignmentRow | null> {
  const cur = await getAssignment(id);
  if (!cur) return null;
  const next = { ...cur, ...patch, id: cur.id };
  await queryWrite(
    `UPDATE kms.review_assignments SET
      expert_id = $2::uuid, status = $3, due_at = $4::timestamptz,
      warn1_at = $5::timestamptz, warn2_at = $6::timestamptz,
      warn1_sent_at = $7::timestamptz, warn2_sent_at = $8::timestamptz,
      round_snapshot_id = $9::uuid, updated_at = NOW()
     WHERE id = $1::uuid`,
    [
      id,
      next.expert_id,
      next.status,
      next.due_at,
      next.warn1_at,
      next.warn2_at,
      next.warn1_sent_at,
      next.warn2_sent_at,
      next.round_snapshot_id,
    ]
  );
  return getAssignment(id);
}

export async function cancelActiveAssignments(knowledgeId: string): Promise<number> {
  const rows = await queryWrite<{ id: string }>(
    `UPDATE kms.review_assignments SET status = 'CANCELLED', updated_at = NOW()
     WHERE knowledge_id = $1::uuid AND status = 'ACTIVE'
     RETURNING id`,
    [knowledgeId]
  );
  return rows.length;
}

/** Active cases that may need Runtime↔DB reconcile. */
export async function listReconcileCandidates(): Promise<KnowledgeRow[]> {
  const rows = await queryRead<DbKnowledge>(
    `${K_SELECT} AND (
      needs_reconcile = TRUE
      OR (flow_instance_id IS NULL AND status::text NOT IN ('DRAFT','REJECTED','MERGED','ARCHIVED','BLOCKED','AUTO_REJECTED','AUTO_BLOCKED_REPORTS'))
      OR (flow_instance_id IS NOT NULL AND status = 'DRAFT')
    )`
  );
  return rows.map(mapKnowledge);
}
