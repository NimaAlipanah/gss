import {
  newId,
  audit,
  listBranches,
  insertBranch,
  getBranch,
  updateBranch,
  upsertRating,
  insertComment,
  updateComment,
  upsertCommentReaction,
  insertReport,
  getReport,
  updateReport,
  listSettingsRows,
  insertTraining,
  listTraining,
  updateTrainingStatus,
  insertFile,
  getFile,
  listNotifications,
  insertNotification,
  markNotificationRead,
  insertMigrationRecord,
  listMigrationRecords,
  listAllKnowledge,
  getFeatureFlag,
} from "../lib/store";
import { putSetting, effectiveSetting } from "../lib/settingsEngine";
import { advanceKnowledgeStatus } from "./knowledgeService";
import type { FlowIdentity } from "../integrations/flowRuntimeClient";

export const branches = {
  list: async () => listBranches("active"),
  propose: async (userId: string, name: string, parent_id: string) => {
    return insertBranch({
      id: newId(),
      name,
      parent_id: parent_id || null,
      status: "proposed",
      proposer_id: userId,
    });
  },
  pending: async () => listBranches("proposed"),
  decide: async (id: string, ok: boolean, userId: string, _reason?: string) => {
    const b = await getBranch(id);
    if (!b) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    const updated = await updateBranch(id, {
      status: ok ? "active" : "rejected",
      decision_by: userId,
    });
    await audit("branch.decide", "branch", id, userId, "proposed", updated?.status);
    return updated;
  },
};

export const engagement = {
  rate: async (kid: string, uid: string, score: number, reason?: string) => {
    return upsertRating({
      knowledge_id: kid,
      user_id: uid,
      score,
      rating_reason_id: reason || null,
    });
  },
  comment: async (kid: string, uid: string, body: string, file?: string) => {
    return insertComment({
      id: newId(),
      knowledge_id: kid,
      user_id: uid,
      body,
      attached_doc: file || null,
      status: "pending",
    });
  },
  react: async (cid: string, uid: string, reaction_type: string) => {
    await upsertCommentReaction(cid, uid, reaction_type);
    return { ok: true };
  },
  report: async (kid: string, uid: string, reason: string) => {
    return insertReport({
      id: newId(),
      knowledge_id: kid,
      reporter_id: uid,
      reason,
    });
  },
  moderateComment: async (id: string, decision: string, userId: string) => {
    const c = await updateComment(id, {
      status: decision === "approve" ? "approved" : "rejected",
      reviewed_by: userId,
    });
    if (!c) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    return c;
  },
  decideReport: async (
    id: string,
    decision: string,
    userId: string,
    identity?: FlowIdentity
  ) => {
    const r = await getReport(id);
    if (!r) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    const updated = await updateReport(id, { decision, decision_by: userId });
    // B-50: PUBLISHED→BLOCKED (e.report_block) only via Runtime; fail-closed without instance.
    if (decision === "approve") {
      if (!identity) {
        throw Object.assign(
          new Error("Runtime identity برای تصمیم report لازم است"),
          { status: 409, code: "FLOW_IDENTITY_REQUIRED" }
        );
      }
      await advanceKnowledgeStatus(userId, String(r.knowledge_id), "REPORT_BLOCK", identity);
    }
    return updated;
  },
};

export const settingsApi = {
  putSetting,
  effectiveSetting,
  list: async () => {
    const rows = await listSettingsRows();
    const keys = [...new Set(rows.map((s) => String(s.key)))];
    return Promise.all(keys.map((k) => effectiveSetting(k)));
  },
};

export const reports = {
  run: async (code: string) => {
    const all = await listAllKnowledge();
    const byStatus: Record<string, number> = {};
    for (const k of all) byStatus[k.status] = (byStatus[k.status] || 0) + 1;
    return { report: code, total: all.length, byStatus, generated_at: new Date().toISOString() };
  },
};

export const training = {
  list: async () => listTraining(),
  create: async (input: Record<string, unknown>, _userId: string) => {
    return insertTraining({ id: newId(), ...input, status: "draft" });
  },
  setStatus: async (id: string, status: string, userId: string) => {
    const t = await updateTrainingStatus(id, status);
    if (!t) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    await audit("training.status", "training", id, userId, null, status);
    return t;
  },
};

export const files = {
  upload: async (meta: Record<string, unknown>, userId: string) => {
    const id = newId();
    return insertFile({
      id,
      ...meta,
      storage_key: String(meta.storage_key || id),
      uploaded_by: userId,
    });
  },
  get: async (id: string) => getFile(id),
};

export const notifications = {
  list: async (uid: string) => listNotifications(uid),
  markRead: async (id: string, uid: string) => {
    const n = await markNotificationRead(id, uid);
    if (!n) throw Object.assign(new Error("یافت نشد"), { status: 404 });
    return n;
  },
  enqueue: async (uid: string, content: string, channel: "internal" | "messenger" = "internal") => {
    const messengerOn = await getFeatureFlag("kms.messenger.bale.enabled");
    return insertNotification({
      id: newId(),
      user_id: uid,
      content,
      channel,
      type: "info",
      status: channel === "messenger" && !messengerOn ? "queued_flag_off" : "pending",
    });
  },
};

export const migration = {
  importItems: async (items: { source_id: string; payload?: unknown }[], userId: string) => {
    const out = [];
    for (const it of items) {
      const row = await insertMigrationRecord({
        id: newId(),
        source_id: it.source_id,
        status: "partial",
        payload: it.payload || {},
        error_reason: "cutover out of scope (D7)",
      });
      out.push(row);
    }
    await audit("migration.import", "migration", newId(), userId, null, { count: out.length });
    return out;
  },
  list: async (status?: string) => listMigrationRecords(status),
};
