import {
  getFeatureFlag,
  getKnowledge,
  listActiveAssignments,
  listKnowledgeByStatuses,
  listMessengerNotifications,
  claimIdempotencyKey,
} from "../lib/store";
import { notifications } from "../services/miscService";
import { emitSlaEvent, advanceKnowledgeFlow, type FlowIdentity } from "../integrations/flowRuntimeClient";
import { workspaceIdForFlow } from "../lib/flowEngine";
import { runReconcile } from "../services/reconcileService";

const systemIdentity = (): FlowIdentity => ({
  userId: "system:job",
  activeRole: "apps.kms.roles.system_admin",
  workspaceId: workspaceIdForFlow(),
});

/**
 * JOB-01 / JOB-02 — emit SLA_WARN_1 / SLA_WARN_2 / SLA_EXPIRE to Runtime.
 * MUST NOT directly UPDATE knowledge.status.
 * Scope: assignments in UNDER_REVIEW / RE_REVIEW only.
 * RE_REVIEW: no auto-replace on expire (Runtime → km-queue path).
 */
async function emitSlaForAssignments(jobId: string) {
  const now = Date.now();
  const assignments = await listActiveAssignments();
  let emitted = 0;
  const details: Record<string, unknown>[] = [];

  for (const a of assignments) {
    const k = await getKnowledge(a.knowledge_id);
    if (!k) continue;
    if (k.status !== "UNDER_REVIEW" && k.status !== "RE_REVIEW") continue;
    if (!k.flow_instance_id) continue;

    let eventType: "SLA_WARN_1" | "SLA_WARN_2" | "SLA_EXPIRE" | null = null;
    if (a.due_at && Date.parse(a.due_at) <= now) eventType = "SLA_EXPIRE";
    else if (a.warn2_at && Date.parse(a.warn2_at) <= now && !a.warn2_sent_at) eventType = "SLA_WARN_2";
    else if (a.warn1_at && Date.parse(a.warn1_at) <= now && !a.warn1_sent_at) eventType = "SLA_WARN_1";
    if (!eventType) continue;

    const idem = `kms:sla:${eventType}:${a.id}`;
    const claim = await claimIdempotencyKey(idem);
    if (claim === "exists") continue;

    const payload = {
      knowledge_id: k.id,
      assignment_id: a.id,
      expert_id: a.expert_id || "",
      event_type: eventType,
      due_at: a.due_at || new Date().toISOString(),
      replacement_count: k.replacement_count,
      idempotency_key: idem,
      round_snapshot_id: a.round_snapshot_id,
    };

    const result = await emitSlaEvent({
      instanceId: k.flow_instance_id,
      identity: systemIdentity(),
      knowledgeId: k.id,
      payload,
    });
    details.push({
      assignment_id: a.id,
      knowledge_id: k.id,
      eventType,
      ok: result.ok,
      error: result.error,
      re_review_no_auto_replace: k.status === "RE_REVIEW" && eventType === "SLA_EXPIRE",
    });
    if (result.ok) emitted++;
  }

  return { jobId, emitted, details };
}

export async function runJob(jobId: string) {
  if (jobId === "JOB-01" || jobId === "JOB-02" || jobId === "JOB-SLA") {
    return emitSlaForAssignments(jobId);
  }
  if (jobId === "JOB-03") {
    // Emit correction-deadline to Runtime — do not locally AUTO_REJECT
    let n = 0;
    const now = Date.now();
    const returned = await listKnowledgeByStatuses(["RETURNED"]);
    const details: Record<string, unknown>[] = [];
    for (const k of returned) {
      if (!k.correction_deadline_at || Date.parse(k.correction_deadline_at) >= now) continue;
      if (!k.flow_instance_id) {
        details.push({ id: k.id, skipped: "no_instance" });
        continue;
      }
      const idem = `kms:correction-deadline:${k.id}:${k.correction_deadline_at}`;
      const claim = await claimIdempotencyKey(idem);
      if (claim === "exists") continue;
      const adv = await advanceKnowledgeFlow({
        instanceId: k.flow_instance_id,
        identity: systemIdentity(),
        decision: "CORRECTION_EXPIRED",
        knowledgeId: k.id,
        formData: { idempotency_key: idem },
      });
      details.push({ id: k.id, ok: adv.ok, error: adv.error });
      if (adv.ok) n++;
    }
    return { jobId, correctionDeadlineEmitted: n, details };
  }
  if (jobId === "JOB-04") {
    // Lifecycle expiring: emit to Runtime rather than local-only status SoT
    let n = 0;
    const now = Date.now();
    const published = await listKnowledgeByStatuses(["PUBLISHED"]);
    for (const k of published) {
      if (!k.expiry_date || Date.parse(k.expiry_date) > now) continue;
      if (!k.flow_instance_id) continue;
      const idem = `kms:lifecycle-expiring:${k.id}:${k.expiry_date}`;
      const claim = await claimIdempotencyKey(idem);
      if (claim === "exists") continue;
      const adv = await advanceKnowledgeFlow({
        instanceId: k.flow_instance_id,
        identity: systemIdentity(),
        decision: "LIFECYCLE_EXPIRING",
        knowledgeId: k.id,
        formData: { idempotency_key: idem },
      });
      if (adv.ok) {
        await notifications.enqueue(
          k.created_by,
          "دانش در آستانه انقضا — ارجاع به مدیر دانش",
          "internal"
        );
        n++;
      }
    }
    return { jobId, expiringEmitted: n };
  }
  if (jobId === "JOB-05") {
    return { jobId, note: "threshold check stub — emit AUTO_BLOCK via Runtime when wired" };
  }
  if (jobId === "JOB-06") {
    const on = await getFeatureFlag("kms.incentives.enabled");
    return { jobId, incentives: on ? "send" : "flag_off_record_only" };
  }
  if (jobId === "JOB-07") {
    const queued = await listMessengerNotifications();
    const on = await getFeatureFlag("kms.messenger.bale.enabled");
    if (!on) {
      return { jobId, processed: 0, logged: queued.length, flag: false };
    }
    return { jobId, processed: queued.length, flag: true };
  }
  if (jobId === "JOB-RECONCILE" || jobId === "reconcile") {
    return { jobId, ...(await runReconcile()) };
  }
  throw Object.assign(new Error("unknown job"), { status: 404 });
}
