/**
 * اجرای درخواست ویرایش/ابطال مجوز تکمیل‌شده (per-item).
 */
import { query } from '../db/index.js';
import type { PermissionItem } from './workflow.js';
import { deleteFlowInstance } from './hqInternshipReset.js';
import { recordPermitEvent } from './permitRequestsRepo.js';
import {
  deleteOperationalClassDraft,
  softDeleteOperationalClass,
} from './operationalClassesRepo.js';
import { isOperationalClassDraftRow } from './operationalClassDelete.js';
import {
  buildPostCompletionActionsForItem,
  evaluatePostCompletionActions,
  loadPermitItemDependencies,
  loadPermitRequestStatus,
  requireNonEmptyReason,
  resolvePermitItemLifecycle,
  type PostCompletionActionsDto,
} from './timingPermitItemPostCompletion.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type TimingPermitItemMutationResult =
  | {
      ok: true;
      caseId: string;
      itemId: string;
      actions: PostCompletionActionsDto;
      cascadedClassIds: string[];
      message: string;
    }
  | { ok: false; status: number; message: string; code?: string; actions?: PostCompletionActionsDto };

function resetItemForRevision(item: PermissionItem): PermissionItem {
  const next: PermissionItem = { ...item };
  delete next.flowInstanceId;
  delete next.permitNumber;
  delete next.issuedAt;
  next.state = 'draft_stage_1';
  next.currentStage = 1;
  next.isLocked = false;
  next.submitMode = 'draft';
  next.postCompletionRevision = true;
  if (next.workflow && typeof next.workflow === 'object') {
    next.workflow = {
      ...(next.workflow as Record<string, unknown>),
      state: 'draft_stage_1',
      locked: false,
      finalDecision: null,
    };
  }
  return next;
}

function markItemRevoked(item: PermissionItem): PermissionItem {
  const next: PermissionItem = { ...item };
  next.state = 'cancelled_by_manager';
  next.isLocked = true;
  next.currentStage = Number(item.currentStage || 0);
  if (next.workflow && typeof next.workflow === 'object') {
    next.workflow = {
      ...(next.workflow as Record<string, unknown>),
      state: 'cancelled_by_manager',
      locked: true,
      finalDecision: 'cancelled',
    };
  }
  return next;
}

function deriveCaseStatusFromItems(items: PermissionItem[]): string {
  if (!items.length) return 'draft';
  const active = items.filter((it) => {
    const st = str(it.state);
    return st !== 'cancelled_by_manager' && st !== 'revoked' && st !== 'rejected_at_any_stage';
  });
  if (!active.length) {
    const anyApprovedHistory = items.some((it) => Boolean(it.permitNumber) || str(it.state) === 'cancelled_by_manager');
    return anyApprovedHistory ? 'cancelled' : 'draft';
  }
  const allLocked = active.every((it) => Boolean(it.isLocked));
  if (!allLocked) return 'in_progress';
  const anyApproved = active.some((it) => str(it.state) === 'approved_final');
  return anyApproved ? 'approved' : 'rejected';
}

async function persistCaseItems(caseId: string, items: PermissionItem[]): Promise<void> {
  const hasAnyFlow = items.some((it) => str(it.flowInstanceId));
  const status = hasAnyFlow ? deriveCaseStatusFromItems(items) : deriveCaseStatusFromItems(items);
  await query(
    `UPDATE internship.timing_permission_cases
     SET items = $2::jsonb,
         status = $3,
         flow_key = CASE WHEN $4 THEN flow_key ELSE NULL END,
         updated_at = NOW()
     WHERE id = $1`,
    [caseId, JSON.stringify(items), status, hasAnyFlow],
  );
}

async function listInstanceIdsForItem(caseId: string, itemId: string, item: PermissionItem): Promise<string[]> {
  const ids = new Set<string>();
  const fromItem = str(item.flowInstanceId);
  if (fromItem) ids.add(fromItem);
  const pr = await query<{ instance_id: string }>(
    `SELECT instance_id
     FROM internship.permit_requests
     WHERE case_id = $1::uuid AND item_id = $2`,
    [caseId, itemId],
  );
  for (const row of pr.rows) {
    const id = str(row.instance_id);
    if (id) ids.add(id);
  }
  return [...ids];
}

async function revokePermitRequestMirrors(instanceIds: string[], actorUserId: string, reason: string): Promise<void> {
  for (const instanceId of instanceIds) {
    await query(
      `UPDATE internship.permit_requests
       SET status = 'REVOKED',
           current_node = COALESCE(current_node, 'end_revoked'),
           updated_at = NOW()
       WHERE instance_id = $1`,
      [instanceId],
    );
    await recordPermitEvent({
      instanceId,
      eventType: 'MANAGER_REVOKE',
      toNode: 'end_revoked',
      actorUserId,
      actorRole: 'manager',
      comment: reason,
      meta: { source: 'post_completion_revoke' },
    });
  }
}

async function deletePermitRequestMirrors(instanceIds: string[]): Promise<void> {
  for (const instanceId of instanceIds) {
    await query(`DELETE FROM internship.permit_request_events WHERE instance_id = $1`, [instanceId]);
    await query(`DELETE FROM internship.permit_requests WHERE instance_id = $1`, [instanceId]);
  }
}

export async function getTimingPermitItemPostCompletionActions(
  caseId: string,
  item: PermissionItem,
): Promise<PostCompletionActionsDto> {
  return buildPostCompletionActionsForItem(caseId, item);
}

export async function requestTimingPermitItemRevision(input: {
  caseId: string;
  item: PermissionItem;
  items: PermissionItem[];
  actorUserId: string;
  reason: unknown;
}): Promise<TimingPermitItemMutationResult> {
  const caseId = str(input.caseId);
  const itemId = str(input.item.id);
  const actions = await buildPostCompletionActionsForItem(caseId, input.item);
  const reasonGate = requireNonEmptyReason(input.reason, actions.policy.requireReason);
  if (!reasonGate.ok) {
    return { ok: false, status: 400, message: reasonGate.message, code: 'REASON_REQUIRED', actions };
  }

  if (!actions.canRequestRevision.allowed) {
    return {
      ok: false,
      status: 409,
      message: actions.canRequestRevision.message,
      code: actions.canRequestRevision.code,
      actions,
    };
  }

  const instanceIds = await listInstanceIdsForItem(caseId, itemId, input.item);
  for (const instanceId of instanceIds) {
    const flowDel = await deleteFlowInstance(instanceId);
    if (!flowDel.ok) {
      return {
        ok: false,
        status: 502,
        message: 'بازگشایی فلو برای ویرایش ناموفق بود؛ دادهٔ مجوز دست‌نخورده مانده است.',
        code: 'FLOW_DELETE_FAILED',
        actions,
      };
    }
  }
  await deletePermitRequestMirrors(instanceIds);

  const nextItems = input.items.map((it) =>
    str(it.id) === itemId ? resetItemForRevision(it) : it,
  );
  await persistCaseItems(caseId, nextItems);

  await query(
    `INSERT INTO internship.timing_permission_history
       (case_id, item_id, actor_id, actor_role, action, stage, comment)
     VALUES ($1,$2,$3,'manager','request_revision',NULL,$4)`,
    [caseId, itemId, input.actorUserId, reasonGate.reason],
  );

  const refreshed = nextItems.find((it) => str(it.id) === itemId)!;
  const nextActions = await buildPostCompletionActionsForItem(caseId, refreshed);

  return {
    ok: true,
    caseId,
    itemId,
    actions: nextActions,
    cascadedClassIds: [],
    message:
      'مجوز برای ویرایش باز شد. پس از اصلاح اطلاعات، دوباره ارسال کنید تا مسیر بررسی از نو طی شود.',
  };
}

export async function revokeTimingPermitItem(input: {
  caseId: string;
  item: PermissionItem;
  items: PermissionItem[];
  actorUserId: string;
  reason: unknown;
  confirmCascade?: unknown;
}): Promise<TimingPermitItemMutationResult> {
  const caseId = str(input.caseId);
  const itemId = str(input.item.id);
  const actions = await buildPostCompletionActionsForItem(caseId, input.item);
  const reasonGate = requireNonEmptyReason(input.reason, actions.policy.requireReason);
  if (!reasonGate.ok) {
    return { ok: false, status: 400, message: reasonGate.message, code: 'REASON_REQUIRED', actions };
  }

  if (!actions.canRevoke.allowed) {
    return {
      ok: false,
      status: 409,
      message: actions.canRevoke.message,
      code: actions.canRevoke.code,
      actions,
    };
  }

  const confirmCascade =
    input.confirmCascade === true ||
    input.confirmCascade === 'true' ||
    input.confirmCascade === 1 ||
    input.confirmCascade === '1';

  if (actions.canRevoke.requiresCascadeConfirm && !confirmCascade) {
    return {
      ok: false,
      status: 409,
      message: actions.canRevoke.message,
      code: 'REQUIRES_CASCADE_CONFIRM',
      actions,
    };
  }

  const deps = await loadPermitItemDependencies(caseId, itemId);
  const cascadedClassIds: string[] = [];

  for (const cls of deps.classes) {
    const row = {
      status: cls.status,
      classification_complete: cls.classificationComplete,
      created_by: input.actorUserId,
    };
    try {
      if (isOperationalClassDraftRow(row)) {
        await deleteOperationalClassDraft(cls.id);
        cascadedClassIds.push(cls.id);
      } else if (cls.classificationComplete) {
        await softDeleteOperationalClass(cls.id, input.actorUserId, 'manager');
        cascadedClassIds.push(cls.id);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حذف کلاس وابسته ناموفق بود.';
      return {
        ok: false,
        status: 409,
        message: `حذف وابسته‌ها متوقف شد: ${message}`,
        code: 'CASCADE_FAILED',
        actions,
      };
    }
  }

  const instanceIds = await listInstanceIdsForItem(caseId, itemId, input.item);
  for (const instanceId of instanceIds) {
    await deleteFlowInstance(instanceId);
  }
  await revokePermitRequestMirrors(instanceIds, input.actorUserId, reasonGate.reason);

  const nextItems = input.items.map((it) => (str(it.id) === itemId ? markItemRevoked(it) : it));
  await persistCaseItems(caseId, nextItems);

  await query(
    `INSERT INTO internship.timing_permission_history
       (case_id, item_id, actor_id, actor_role, action, stage, comment)
     VALUES ($1,$2,$3,'manager','revoke_item',NULL,$4)`,
    [
      caseId,
      itemId,
      input.actorUserId,
      `${reasonGate.reason}${cascadedClassIds.length ? ` | cascadedClasses=${cascadedClassIds.length}` : ''}`,
    ],
  );

  const refreshed = nextItems.find((it) => str(it.id) === itemId)!;
  const permitStatus = await loadPermitRequestStatus(caseId, itemId);
  const lifecycle = resolvePermitItemLifecycle(refreshed, permitStatus);
  const nextDeps = await loadPermitItemDependencies(caseId, itemId);
  const nextActions = evaluatePostCompletionActions({ lifecycle, deps: nextDeps });

  return {
    ok: true,
    caseId,
    itemId,
    actions: nextActions,
    cascadedClassIds,
    message: cascadedClassIds.length
      ? `مجوز ابطال شد و ${cascadedClassIds.length} کلاس وابسته حذف گردید.`
      : 'مجوز با موفقیت ابطال شد.',
  };
}
