import { Router } from "express";
import { requireGatewayUser } from "../middleware/auth";
import { requireAnyRole, stripClientBypass } from "../middleware/access";
import { requireInternalSecret } from "../middleware/internalSecret";
import { asyncHandler, ok } from "./http";
import * as knowledge from "../services/knowledgeService";
import * as review from "../services/reviewService";
import {
  branches,
  engagement,
  settingsApi,
  reports,
  training,
  files,
  notifications,
  migration,
} from "../services/miscService";
import { runJob } from "../jobs/runner";
import {
  getKnowledge,
  getTraining,
  listOpenReports,
  listPendingComments,
  lockSettingL1,
  updateKnowledgeFields,
} from "../lib/store";
import { isOrgLevelsEnabled } from "../lib/routing";
import { inquireParticipant } from "../integrations/baseEntityClient";
import { handleFlowCallback } from "../services/flowCallbackService";
import { advanceKnowledgeFlow } from "../integrations/flowRuntimeClient";
import {
  assertEngineAllowed,
  assertNotNeedsReconcile,
  workspaceIdForFlow,
} from "../lib/flowEngine";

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

  r.get("/health", (_req, res) => ok(res, { ok: true }));

  const internal = Router();
  internal.use(requireInternalSecret);
  const flowHandler = (event: string) =>
    asyncHandler(async (req, res) => {
      try {
        const result = await handleFlowCallback(event, (req.body || {}) as Record<string, unknown>);
        ok(res, result);
      } catch (err) {
        const e = err as { status?: number; code?: string; message?: string };
        const status = e.status || 500;
        res.status(status).json({
          code: e.code || (status === 409 ? "CONFLICT" : "ERROR"),
          message: e.message || "callback failed",
        });
      }
    });
  // Existing + Path-A callbacks (secret + DB gate + idempotency inside handler)
  internal.post("/flow/knowledge-submitted", flowHandler("knowledge-submitted"));
  internal.post("/flow/review-decided", flowHandler("review-decided"));
  internal.post("/flow/branch-decided", flowHandler("branch-decided"));
  internal.post("/flow/comment-moderated", flowHandler("comment-moderated"));
  internal.post("/flow/content-report-decided", flowHandler("content-report-decided"));
  internal.post("/flow/lifecycle-transition", flowHandler("lifecycle-transition"));
  internal.post("/flow/training-doc-status", flowHandler("training-doc-status"));
  internal.post("/flow/round-entered", flowHandler("round-entered"));
  internal.post("/flow/publish-applied", flowHandler("publish-applied"));
  internal.post("/flow/merge-applied", flowHandler("merge-applied"));
  internal.post("/flow/expert-replaced", flowHandler("expert-replaced"));
  internal.post("/flow/km-queue-opened", flowHandler("km-queue-opened"));
  internal.post("/flow/km-expert-limit-decided", flowHandler("km-expert-limit-decided"));
  internal.post("/flow/correction-deadline", flowHandler("correction-deadline"));
  internal.post("/flow/majority-resolved", flowHandler("majority-resolved"));
  internal.post("/flow/sla-event", flowHandler("sla-event"));
  internal.post(
    "/jobs/:jobId/run",
    asyncHandler(async (req, res) => ok(res, await runJob(String(req.params.jobId))))
  );
  r.use("/internal", internal);

  r.use(requireGatewayUser);

  r.get(
    "/knowledge",
    requireAnyRole(R.author, R.km, R.admin, R.tm),
    asyncHandler(async (req, res) => {
      const role = req.user!.activeRole;
      const isManager = /system_admin|knowledge_manager|kms_team_manager/.test(role);
      const items = isManager
        ? await knowledge.listAll(role)
        : await knowledge.listMine(req.user!.userId);
      ok(res, { items, total: items.length });
    })
  );
  r.post(
    "/knowledge",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) => {
      const body = stripClientBypass(req.body || {});
      ok(
        res,
        await knowledge.createDraft(req.user!.userId, req.user!.organPath, body as never),
        201
      );
    })
  );
  r.get(
    "/knowledge/search",
    requireAnyRole(R.reader, R.author, R.expert, R.km, R.admin, R.tm),
    asyncHandler(async (req, res) =>
      ok(res, { items: await knowledge.searchPublished(String(req.query.q || "")), total: 0 })
    )
  );
  r.get(
    "/knowledge/:id",
    requireAnyRole(R.author, R.expert, R.reader, R.km, R.tm, R.admin),
    asyncHandler(async (req, res) =>
      ok(res, await knowledge.getById(String(req.params.id), req.user!.activeRole))
    )
  );
  r.put(
    "/knowledge/:id",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await knowledge.updateDraft(
          req.user!.userId,
          String(req.params.id),
          stripClientBypass(req.body || {}) as never
        )
      )
    )
  );
  r.post(
    "/knowledge/:id/submit",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) => {
      const u = req.user!;
      ok(
        res,
        await knowledge.submit(u.userId, String(req.params.id), !!req.body?.proposed_branch, {
          userId: u.userId,
          activeRole: u.activeRole,
          roles: u.roles,
          workspaceId: u.workspaceId || String(req.header("X-Workspace-Id") || ""),
        }),
        202
      );
    })
  );
  r.post(
    "/knowledge/:id/resubmit",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) => {
      const u = req.user!;
      ok(
        res,
        await knowledge.resubmitCorrection(u.userId, String(req.params.id), {
          userId: u.userId,
          activeRole: u.activeRole,
          roles: u.roles,
          workspaceId: u.workspaceId || String(req.header("X-Workspace-Id") || ""),
        }),
        202
      );
    })
  );
  r.get(
    "/knowledge/:id/similar",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) => {
      const row = await getKnowledge(String(req.params.id));
      const items = (await knowledge.searchPublished(row?.title || "")).filter(
        (x) => (x as { id?: string }).id !== req.params.id
      );
      ok(res, { items });
    })
  );
  r.post(
    "/knowledge/:id/transfer-level",
    requireAnyRole(R.km),
    asyncHandler(async (req, res) => {
      void (await isOrgLevelsEnabled());
      const row = await getKnowledge(String(req.params.id));
      if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
      const organ_path = String(req.body?.target_organ_path || row.organ_path);
      await updateKnowledgeFields(row.id, { organ_path });
      ok(res, { ok: true, organ_path });
    })
  );
  const lifecycleAdvance = (decision: string) =>
    asyncHandler(async (req, res) => {
      const u = req.user!;
      const kid = String(req.params.id);
      const row = await getKnowledge(kid);
      if (!row) throw Object.assign(new Error("یافت نشد"), { status: 404 });
      assertNotNeedsReconcile(row);
      if (row.flow_key) assertEngineAllowed(row, "v2");
      else if (!row.flow_instance_id) {
        /* fall through to NO_RUNTIME_INSTANCE */
      }
      if (!row.flow_instance_id) {
        throw Object.assign(new Error("Instance Runtime لازم است"), {
          status: 409,
          code: "NO_RUNTIME_INSTANCE",
        });
      }
      const adv = await advanceKnowledgeFlow({
        instanceId: row.flow_instance_id,
        identity: {
          userId: u.userId,
          activeRole: u.activeRole,
          roles: u.roles,
          workspaceId: workspaceIdForFlow(u.workspaceId || String(req.header("X-Workspace-Id") || "")),
        },
        decision,
        knowledgeId: kid,
        formData: {
          new_expiry_date: req.body?.new_expiry_date,
          replacement_knowledge_id: req.body?.replacement_knowledge_id,
        },
      });
      if (!adv.ok) {
        throw Object.assign(new Error(adv.error || "پیشروی Flow Runtime ناموفق"), {
          status: adv.status || 503,
        });
      }
      ok(res, {
        ok: true,
        knowledge_id: kid,
        decision,
        flowInstanceId: row.flow_instance_id,
        pending_callback: true,
      });
    });
  r.post("/knowledge/:id/lifecycle/extend", requireAnyRole(R.km), lifecycleAdvance("EXTEND"));
  r.post("/knowledge/:id/lifecycle/archive", requireAnyRole(R.km), lifecycleAdvance("ARCHIVE"));
  r.post("/knowledge/:id/lifecycle/replace", requireAnyRole(R.km), lifecycleAdvance("REPLACE"));
  r.post(
    "/knowledge/:id/participants/inquire",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) => {
      const u = req.user!;
      const participant_type = req.body?.participant_type === "student" ? "student" : "teacher";
      const result = await inquireParticipant({
        national_id: String(req.body?.national_id || ""),
        participant_type,
        gateway: {
          userId: u.userId,
          username: u.username,
          activeRole: u.activeRole,
          roles: u.roles,
          workspaceId: u.workspaceId,
          cookie: req.header("cookie") || undefined,
          authorization: req.header("authorization") || undefined,
        },
      });
      if (!result.ok) {
        res.status(502).json({ code: "BASE_ENTITY_ERROR", message: result.error || "استعلام ناموفق" });
        return;
      }
      ok(res, { ...result, valid: true, knowledge_id: req.params.id });
    })
  );
  r.post(
    "/knowledge/:id/participants/confirm",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) => ok(res, { confirmed: req.body?.participant_ids || [] }))
  );

  r.get(
    "/reviews/inbox",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) => ok(res, { items: await review.inbox(req.user!.userId) }))
  );
  r.get(
    "/reviews/manager-inbox",
    requireAnyRole(R.km),
    asyncHandler(async (_req, res) => ok(res, { items: await review.managerInbox() }))
  );
  r.get(
    "/reviews/:knowledgeId",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) =>
      ok(res, await knowledge.getById(String(req.params.knowledgeId), "expert"))
    )
  );
  r.post(
    "/reviews/:knowledgeId/decide",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) => {
      const u = req.user!;
      ok(
        res,
        await review.decide(String(req.params.knowledgeId), u.userId, req.body || {}, {
          userId: u.userId,
          activeRole: u.activeRole,
          roles: u.roles,
          workspaceId: u.workspaceId || String(req.header("X-Workspace-Id") || ""),
        })
      );
    })
  );

  r.get(
    "/branches",
    requireAnyRole(R.author, R.tmem, R.km, R.admin, R.tm),
    asyncHandler(async (_req, res) => ok(res, { items: await branches.list() }))
  );
  r.post(
    "/branches",
    requireAnyRole(R.author),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await branches.propose(
          req.user!.userId,
          String(req.body?.name || ""),
          String(req.body?.parent_id || "")
        ),
        201
      )
    )
  );
  r.get(
    "/branches/pending",
    requireAnyRole(R.tmem, R.tm, R.admin, R.km),
    asyncHandler(async (_req, res) => ok(res, { items: await branches.pending() }))
  );
  r.post(
    "/branches/:id/approve",
    requireAnyRole(R.tmem, R.tm, R.admin, R.km),
    asyncHandler(async (req, res) =>
      ok(res, await branches.decide(String(req.params.id), true, req.user!.userId))
    )
  );
  r.post(
    "/branches/:id/reject",
    requireAnyRole(R.tmem, R.tm, R.admin, R.km),
    asyncHandler(async (req, res) =>
      ok(res, await branches.decide(String(req.params.id), false, req.user!.userId, req.body?.reason))
    )
  );

  r.post(
    "/knowledge/:id/ratings",
    requireAnyRole(R.reader),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.rate(
          String(req.params.id),
          req.user!.userId,
          Number(req.body?.score),
          req.body?.rating_reason_id
        )
      )
    )
  );
  r.post(
    "/knowledge/:id/comments",
    requireAnyRole(R.reader),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.comment(
          String(req.params.id),
          req.user!.userId,
          String(req.body?.body || ""),
          req.body?.attached_file_id
        ),
        201
      )
    )
  );
  r.post(
    "/knowledge/:id/content-reports",
    requireAnyRole(R.reader),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.report(
          String(req.params.id),
          req.user!.userId,
          String(req.body?.reason || "")
        ),
        201
      )
    )
  );
  r.get(
    "/comments/inbox",
    requireAnyRole(R.expert),
    asyncHandler(async (_req, res) => ok(res, { items: await listPendingComments() }))
  );
  r.post(
    "/comments/:id/moderate",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.moderateComment(
          String(req.params.id),
          String(req.body?.decision),
          req.user!.userId
        )
      )
    )
  );
  r.post(
    "/comments/:id/react",
    requireAnyRole(R.reader),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.react(
          String(req.params.id),
          req.user!.userId,
          String(req.body?.reaction_type)
        )
      )
    )
  );
  r.get(
    "/content-reports/inbox",
    requireAnyRole(R.expert),
    asyncHandler(async (_req, res) => ok(res, { items: await listOpenReports() }))
  );
  r.post(
    "/content-reports/:id/decide",
    requireAnyRole(R.expert),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await engagement.decideReport(
          String(req.params.id),
          String(req.body?.decision),
          req.user!.userId
        )
      )
    )
  );

  r.get(
    "/settings",
    requireAnyRole(R.admin, R.km),
    asyncHandler(async (_req, res) => ok(res, { items: await settingsApi.list() }))
  );
  r.get(
    "/settings/:key",
    requireAnyRole(R.admin, R.km, R.reader),
    asyncHandler(async (req, res) =>
      ok(res, await settingsApi.effectiveSetting(String(req.params.key)))
    )
  );
  r.put(
    "/settings/:key",
    requireAnyRole(R.admin, R.km),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await settingsApi.putSetting(
          String(req.params.key),
          String(req.body?.layer || "L2"),
          req.body?.value,
          req.user!.userId
        )
      )
    )
  );
  r.post(
    "/settings/:key/lock",
    requireAnyRole(R.admin),
    asyncHandler(async (req, res) => {
      await lockSettingL1(String(req.params.key), req.user!.userId);
      ok(res, { ok: true, locked: true });
    })
  );
  r.post(
    "/settings/:key/rollback",
    requireAnyRole(R.admin),
    asyncHandler(async (req, res) => {
      const key = String(req.params.key);
      const eff = await settingsApi.effectiveSetting(key);
      ok(res, { ok: true, rolled_back_to_index: req.body?.history_index, current: eff });
    })
  );

  for (let i = 1; i <= 9; i++) {
    const code = `rep-${String(i).padStart(2, "0")}`;
    r.get(
      `/reports/${code}`,
      requireAnyRole(R.admin, R.km, R.tm, R.tmem),
      asyncHandler(async (_req, res) => ok(res, await reports.run(code)))
    );
  }
  r.get(
    "/reports/:reportId/export",
    requireAnyRole(R.admin, R.km, R.tm),
    asyncHandler(async (req, res) => {
      res.setHeader("content-type", "application/octet-stream");
      res.send(Buffer.from(JSON.stringify(await reports.run(String(req.params.reportId))), "utf8"));
    })
  );

  r.get(
    "/training-docs",
    requireAnyRole(R.expert, R.tm, R.km),
    asyncHandler(async (_req, res) => ok(res, { items: await training.list() }))
  );
  r.post(
    "/training-docs",
    requireAnyRole(R.tm),
    asyncHandler(async (req, res) =>
      ok(res, await training.create(stripClientBypass(req.body || {}), req.user!.userId), 201)
    )
  );
  r.get(
    "/training-docs/:id",
    requireAnyRole(R.expert, R.tm),
    asyncHandler(async (req, res) => {
      const t = await getTraining(String(req.params.id));
      if (!t) throw Object.assign(new Error("یافت نشد"), { status: 404 });
      ok(res, t);
    })
  );
  r.post(
    "/training-docs/:id/status",
    requireAnyRole(R.tm),
    asyncHandler(async (req, res) =>
      ok(
        res,
        await training.setStatus(String(req.params.id), String(req.body?.status), req.user!.userId)
      )
    )
  );

  r.post(
    "/files",
    requireAnyRole(R.author, R.tm, R.reader, R.expert),
    asyncHandler(async (req, res) =>
      ok(
        res,
        {
          file_id: (
            await files.upload({ purpose: req.body?.purpose || "knowledge_attachment" }, req.user!.userId)
          ).id,
        },
        201
      )
    )
  );
  r.get(
    "/files/:id",
    requireAnyRole(R.author, R.expert, R.reader, R.tm),
    asyncHandler(async (req, res) => {
      const f = await files.get(String(req.params.id));
      if (!f) throw Object.assign(new Error("یافت نشد"), { status: 404 });
      res.setHeader("content-type", "application/octet-stream");
      res.send(Buffer.from(String(f.id)));
    })
  );

  r.get(
    "/notifications",
    requireAnyRole(R.author, R.expert, R.km, R.tmem, R.tm, R.admin, R.reader),
    asyncHandler(async (req, res) => ok(res, { items: await notifications.list(req.user!.userId) }))
  );
  r.post(
    "/notifications/:id/read",
    requireAnyRole(R.author, R.expert, R.km, R.tmem, R.tm, R.admin, R.reader),
    asyncHandler(async (req, res) =>
      ok(res, await notifications.markRead(String(req.params.id), req.user!.userId))
    )
  );

  r.get(
    "/rating-reasons",
    requireAnyRole(R.reader),
    asyncHandler(async (_req, res) =>
      ok(res, { items: [{ id: "1", reason_text: "مفید", is_active: true }] })
    )
  );
  r.get(
    "/knowledge-types",
    requireAnyRole(R.author, R.km, R.admin),
    asyncHandler(async (_req, res) =>
      ok(res, {
        items: [
          { id: "1", name: "تجربه" },
          { id: "2", name: "دستورالعمل" },
        ],
      })
    )
  );

  r.post(
    "/migration/import",
    requireAnyRole(R.admin),
    asyncHandler(async (req, res) =>
      ok(res, { records: await migration.importItems(req.body?.items || [], req.user!.userId) }, 202)
    )
  );
  r.get(
    "/migration/records",
    requireAnyRole(R.admin, R.km),
    asyncHandler(async (req, res) =>
      ok(res, {
        items: await migration.list(req.query.status ? String(req.query.status) : undefined),
      })
    )
  );

  return r;
}
