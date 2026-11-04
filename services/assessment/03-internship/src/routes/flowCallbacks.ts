import { Router, type IRouter, type Request, type Response } from 'express';
import { query } from '../db/index.js';
import { parseSubjectId } from '../lib/flowRuntime.js';
import { dispatchInternshipFlowNotificationInBackground } from '../lib/internshipMessengerNotify.js';
import { findByFlowInstanceId } from '../lib/locationRegistrationsRepo.js';
import { resolveLocationRegistrationRow } from '../lib/locationSubjectResolve.js';
import { recordFinalizedInternshipLocation } from '../lib/finalizedInternshipLocationSnapshot.js';
import type { PermissionItem } from '../lib/workflow.js';
import { buildInternshipPermitNumber } from '../lib/permitNumber.js';
import { assertIssuePermitAllowed } from '../lib/flowCallbackIssuePermit.js';
import { requireFlowRuntimeInternalSecret } from '../lib/flowCallbackAuth.js';

/**
 * endpointهای task.send اسپک فلو internship.request.approval.
 * این‌ها به‌صورت server-to-server از flow-runtime فراخوانی می‌شوند (بدون هدر Gateway)،
 * پس قبل از میدل‌ور احراز هویت mount می‌شوند.
 *
 * فقط روی همین POSTها secret چک شود — نه router.use سراسری (در غیر این صورت با
 * FLOW_RUNTIME_INTERNAL_SECRET همهٔ APIهای مرورگر 401 می‌گیرند).
 */
const router: IRouter = Router();

/** صدور مجوز و کد رهگیری پس از تایید نهایی (idempotent) */
router.post('/requests/:id/issue-permit', requireFlowRuntimeInternalSecret, async (req: Request, res: Response) => {
  const raw = String(req.params.id || '');
  const parsed = parseSubjectId(raw);
  const caseId = parsed?.caseId || (req.body?.caseId ? String(req.body.caseId) : raw);
  const itemId = parsed?.itemId || (req.body?.itemId ? String(req.body.itemId) : '');
  if (!itemId) {
    return res.status(400).json({ ok: false, message: 'شناسه آیتم مجوز الزامی است.' });
  }

  const gate = await assertIssuePermitAllowed({ caseId, itemId });
  if (!gate.ok) {
    return res.status(403).json({ ok: false, message: gate.message });
  }

  const issuedAt = new Date().toISOString();
  const permitNumber =
    gate.trackingCode || buildInternshipPermitNumber(caseId, itemId || null);

  if (gate.idempotent) {
    return res.json({
      ok: true,
      permitNumber,
      issuedAt,
      caseId,
      itemId: itemId || null,
      idempotent: true,
    });
  }

  try {
    const row = await query<{ items: PermissionItem[] }>(
      `SELECT items FROM internship.timing_permission_cases WHERE id=$1`,
      [caseId],
    );
    const items = Array.isArray(row.rows[0]?.items) ? row.rows[0]!.items : [];
    const idx = items.findIndex((it) => String(it?.id) === String(itemId));
    if (idx >= 0) {
      const prev = items[idx]!;
      items[idx] = {
        ...prev,
        state: 'approved_final',
        isLocked: true,
        permitNumber: prev.permitNumber || permitNumber,
        issuedAt: prev.issuedAt || issuedAt,
      };
    }
    await query(
      `UPDATE internship.timing_permission_cases
       SET items=$2::jsonb, status='approved', updated_at=NOW()
       WHERE id=$1`,
      [caseId, JSON.stringify(items)],
    );

    await query(
      `UPDATE internship.permit_requests
       SET status='ISSUED',
           current_node='end_issued',
           tracking_code=COALESCE(tracking_code, $3),
           issued_at=COALESCE(issued_at, $4::timestamptz),
           updated_at=NOW()
       WHERE case_id=$1 AND item_id=$2`,
      [caseId, itemId, permitNumber, issuedAt],
    );
  } catch (err) {
    console.error('[internship] issue-permit callback failed:', err);
    return res.status(500).json({ ok: false, message: 'صدور مجوز ناموفق بود.' });
  }

  return res.json({ ok: true, permitNumber, issuedAt, caseId, itemId: itemId || null });
});

function handleNotification(kind: string, subjectId: string | undefined, body: Record<string, unknown>, res: Response) {
  dispatchInternshipFlowNotificationInBackground(kind, subjectId, body);
  return res.json({ ok: true, kind, queued: true });
}

/** task.send — تایید محل کارورزی (idempotent) */
router.post('/locations/:id/approve', requireFlowRuntimeInternalSecret, async (req: Request, res: Response) => {
  const registrationId = String(req.params.id || '').trim();
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const row =
      (await resolveLocationRegistrationRow(registrationId, body)) ??
      (body.instanceId ? await findByFlowInstanceId(String(body.instanceId)) : null);
    if (row && row.status === 'approved') {
      const channel = row.assigned_by_manager ? 'MANAGER_ASSIGNED' : 'STUDENT_SELF';
      await recordFinalizedInternshipLocation(row.id, channel);
      dispatchInternshipFlowNotificationInBackground('location-approved', row.id, {
        registrationId: row.id,
        instanceId: row.flow_instance_id,
      });
    }
  } catch (err) {
    console.error('[internship] flow callback locations/approve:', err);
  }
  return res.json({ ok: true, registrationId });
});

/** اعلان‌ها — ارسال واقعی بله/شاد (پس‌زمینه) با قالب‌های HQ */
router.post('/notifications/:kind/:subjectId', requireFlowRuntimeInternalSecret, (req: Request, res: Response) => {
  const kind = String(req.params.kind || '');
  const subjectId = String(req.params.subjectId || '') || undefined;
  const body = (req.body ?? {}) as Record<string, unknown>;
  return handleNotification(kind, subjectId, body, res);
});

router.post('/notifications/:kind', requireFlowRuntimeInternalSecret, (req: Request, res: Response) => {
  const kind = String(req.params.kind || '');
  const body = (req.body ?? {}) as Record<string, unknown>;
  return handleNotification(kind, undefined, body, res);
});

/** task.sideEffect — نهایی‌سازی نمره (idempotent) */
router.post(
  '/class-grades/callback/:operationalClassId/finalize',
  requireFlowRuntimeInternalSecret,
  async (req: Request, res: Response) => {
    const operationalClassId = String(req.params.operationalClassId || '').trim();
    if (!operationalClassId) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس الزامی است.' });
    }
    const actorUserId = String((req.body as Record<string, unknown>)?.actorUserId || 'system').trim();
    try {
      const { findClassGradeProfileByOperationalClassId } = await import(
        '../lib/classGradeRepo.js'
      );
      const { applyManagerFinalizeDomain } = await import('../lib/classGradeFlowDomainEffects.js');
      const profile = await findClassGradeProfileByOperationalClassId(operationalClassId);
      if (!profile) {
        return res.status(404).json({ ok: false, message: 'پروفایل نمره یافت نشد.' });
      }
      if (profile.workflow_status === 'manager_approved') {
        return res.json({ ok: true, idempotent: true, profileId: profile.id });
      }
      const { snapshotVersion } = await applyManagerFinalizeDomain(profile.id, actorUserId);
      return res.json({ ok: true, profileId: profile.id, snapshotVersion });
    } catch (err) {
      console.error('[internship] class-grades finalize callback:', err);
      return res.status(500).json({ ok: false, message: 'نهایی‌سازی نمره ناموفق بود.' });
    }
  },
);

export default router;
