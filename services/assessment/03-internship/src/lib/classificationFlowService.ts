/**
 * ارکستراسیون flow-runtime — کلاس‌بندی v6 (۴ گام + finalize کلاس؛ بدون handoff عوامل اداری).
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  CLASSIFICATION_FLOW_KEY,
  CLASSIFICATION_SUBJECT_TYPE,
  classificationSubjectId,
} from './classificationFlowKeys.js';
import {
  advance,
  cancelFlowInstance,
  getInstance,
  pump,
  startFlowInstance,
  submitForm,
  type InstanceView,
} from './flowRuntime.js';
import { afterWizardDraftSubmit, LEGACY_DRAFT_TERMINAL_NODES } from './internshipFlowWizardDrive.js';
import {
  findOperationalClassById,
  type OperationalClassRow,
} from './operationalClassesRepo.js';
import { appendOperationalClassEvent, operationalClassEventCommentFa } from './operationalClassEventsRepo.js';
import { buildWizardEventMeta } from './workflowEventSnapshot.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';

const CLASSIFICATION_MANAGER_ROLE = 'SCHOOL_MANAGER';

const CLASSIFICATION_FORM_DRIVE: Array<{ node: string; decision: string }> = [
  { node: 'step_select_course', decision: 'CONTINUE' },
  { node: 'step_create_class', decision: 'CREATE_CLASS' },
  { node: 'step_assign_supervisor', decision: 'ASSIGN_SUPERVISOR' },
  { node: 'step_classification_summary', decision: 'FINISH_CLASSIFICATION' },
];

const CLASSIFICATION_TERMINAL_NODES = new Set([
  'end_classification_complete',
  'end_class_ready_for_staff',
  'end_cancelled',
  ...LEGACY_DRAFT_TERMINAL_NODES,
]);

const CLASSIFICATION_AUTO_NODES = new Set([
  'start',
  'side_effect_finalize_class',
  /** legacy v5 — فقط advance؛ دیگر upsert eligible نمی‌کند */
  'side_effect_profile_eligible',
  'notify_class_ready_for_staff',
]);

const CLASSIFICATION_FINALIZE_SIDE_EFFECT_NODES = new Set([
  'side_effect_finalize_class',
  'side_effect_profile_eligible',
]);

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function updateOperationalClassFlowMirror(
  id: string,
  fields: {
    flowKey?: string;
    flowInstanceId?: string;
    currentNode?: string;
    trackingCode?: string;
    flowBusinessState?: string;
  },
): Promise<void> {
  const { query } = await import('../db/index.js');
  await query(
    `UPDATE internship.operational_classes SET
       flow_key = COALESCE($2, flow_key),
       flow_instance_id = COALESCE($3, flow_instance_id),
       current_node = COALESCE($4, current_node),
       tracking_code = COALESCE($5, tracking_code),
       flow_business_state = COALESCE($6, flow_business_state),
       updated_at = NOW()
     WHERE id = $1`,
    [
      id,
      fields.flowKey ?? null,
      fields.flowInstanceId ?? null,
      fields.currentNode ?? null,
      fields.trackingCode ?? null,
      fields.flowBusinessState ?? null,
    ],
  );
}

export async function clearOperationalClassFlowInstance(id: string): Promise<void> {
  const { query } = await import('../db/index.js');
  await query(
    `UPDATE internship.operational_classes SET
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       tracking_code = NULL,
       flow_business_state = NULL,
       updated_at = NOW()
     WHERE id = $1`,
    [id],
  );
}

function resolveFlowBusinessState(view: InstanceView | null): string | null {
  if (!view) return null;
  const node = str(view.instance.currentNode);
  if (node === 'end_classification_complete' || node === 'end_class_ready_for_staff') {
    return 'classification_complete';
  }
  if (node === 'end_draft_saved') return 'draft';
  const cfg = view.currentNodeInfo as { config?: Record<string, unknown> } | null | undefined;
  const fromNode = str(cfg?.config?.businessState);
  if (fromNode) return fromNode;
  if (node === 'step_select_course') return 'draft';
  if (node === 'step_create_class') return 'course_selected';
  if (node === 'step_assign_supervisor') return 'class_created';
  if (node === 'step_classification_summary') return 'supervisor_assigned';
  return null;
}

export async function syncClassificationFlowMirrorFromView(
  operationalClassId: string,
  view: InstanceView | null,
): Promise<void> {
  if (!view) return;
  await updateOperationalClassFlowMirror(operationalClassId, {
    flowKey: CLASSIFICATION_FLOW_KEY,
    flowInstanceId: view.instance.id,
    currentNode: view.instance.currentNode,
    flowBusinessState: resolveFlowBusinessState(view) ?? undefined,
  });
}

function canReuseClassificationFlowInstance(view: InstanceView | null): boolean {
  if (!view) return false;
  if (view.instance.status !== 'ACTIVE') return false;
  const node = str(view.instance.currentNode);
  if (!node || node === 'CANCELLED') return false;
  if (CLASSIFICATION_TERMINAL_NODES.has(node)) return false;
  if (view.currentNodeInfo == null && !CLASSIFICATION_AUTO_NODES.has(node)) return false;
  return true;
}

async function detachClassificationFlowInstance(
  req: AuthenticatedRequest,
  operationalClassId: string,
  instanceId: string,
  view: InstanceView | null,
): Promise<void> {
  if (view?.instance.status === 'ACTIVE') {
    await cancelFlowInstance(req, instanceId, { reason: 'بازنشانی پیوند کلاس‌بندی' });
  }
  await clearOperationalClassFlowInstance(operationalClassId);
}

export async function ensureClassificationFlowInstance(
  req: AuthenticatedRequest,
  row: OperationalClassRow,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  const existing = str(row.flow_instance_id);
  if (existing) {
    const existingView = await getInstance(req, existing);
    if (canReuseClassificationFlowInstance(existingView)) {
      return { instanceId: existing };
    }
    await detachClassificationFlowInstance(req, row.id, existing, existingView);
  }

  const orgPath = str(row.school_org_path);
  const started = await startFlowInstance(req, CLASSIFICATION_FLOW_KEY, CLASSIFICATION_SUBJECT_TYPE, {
    subjectId: classificationSubjectId(row.id),
    orgId: orgPath || undefined,
    regionId: orgPath ? regionPathFromOrgPath(orgPath) ?? undefined : undefined,
    districtId: orgPath ? provincePathFromOrgPath(orgPath) ?? undefined : undefined,
    userRole: CLASSIFICATION_MANAGER_ROLE,
    initialData: {
      ...formData,
      operationalClassId: row.id,
      approvedCoursePermissionId: row.course_permission_id,
      coursePermissionId: row.course_permission_id,
    },
  });

  if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return { instanceId: null, error: started.error, code: started.code };
  }

  const instanceId = str(started.instanceId || started.existingInstanceId);
  if (!instanceId) {
    return { instanceId: null, error: started.error || 'شروع گردش‌کار ناموفق بود' };
  }

  await updateOperationalClassFlowMirror(row.id, {
    flowKey: CLASSIFICATION_FLOW_KEY,
    flowInstanceId: instanceId,
    currentNode: started.currentNode ?? 'step_select_course',
    flowBusinessState: 'draft',
  });
  return { instanceId };
}

export async function bootstrapClassificationFlowWorkspace(
  req: AuthenticatedRequest,
  row: OperationalClassRow,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  const hadFlowInstance = !!str(row.flow_instance_id);
  const flowStart = await ensureClassificationFlowInstance(req, row, formData);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return flowStart;
  }
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    return { instanceId: null, error: flowStart.error || 'شروع گردش‌کار کلاس‌بندی ناموفق بود' };
  }

  await pump(req, instanceId);
  let view = await submitClassificationStep(req, instanceId, 'SAVE_DRAFT', formData);
  view = await afterWizardDraftSubmit(req, instanceId, view);
  await syncClassificationFlowMirrorFromView(row.id, view);

  if (!hadFlowInstance) {
    await appendOperationalClassEvent({
      operationalClassId: row.id,
      action: 'flow_started',
      actorUserId: str(req.user?.id),
      actorRole: 'manager',
      fromStatus: null,
      toStatus: row.status,
      comment: operationalClassEventCommentFa({ action: 'flow_started' }),
      meta: buildWizardEventMeta({
        flowInstanceId: instanceId,
        formData,
        flowKey: CLASSIFICATION_FLOW_KEY,
        saveMode: 'start',
      }),
    });
  }

  return { instanceId };
}

async function submitClassificationStep(
  req: AuthenticatedRequest,
  instanceId: string,
  decision: string,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  const r = await submitForm(req, instanceId, {
    decision,
    formData,
  });
  if (!r.ok) return await getInstance(req, instanceId);
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

/**
 * Side-effect تکمیل کلاس‌بندی — فقط کلاس عملیاتی؛ عوامل اداری دست نخورده می‌مانند.
 * (eligible پروفایل اداری هنگام ورود به فرآیند تخصیص نیرو refresh می‌شود.)
 */
export async function runClassificationSideEffectFinalizeClass(
  _row: OperationalClassRow,
): Promise<void> {
  // علامت‌گذاری classification_complete در operationalClassesRepo پس از terminal انجام می‌شود.
}

/** @deprecated v6 — دیگر پروفایل اداری را eligible نمی‌کند؛ فقط سازگاری نام. */
export async function runClassificationSideEffectProfileEligible(
  row: OperationalClassRow,
): Promise<void> {
  await runClassificationSideEffectFinalizeClass(row);
}

export async function driveClassificationComplete(
  req: AuthenticatedRequest,
  instanceId: string,
  operationalClassId: string,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseClassificationFlowInstance(view)) {
    const terminalNode = str(view.instance.currentNode);
    if (
      CLASSIFICATION_TERMINAL_NODES.has(terminalNode) &&
      !LEGACY_DRAFT_TERMINAL_NODES.has(terminalNode)
    ) {
      await syncClassificationFlowMirrorFromView(operationalClassId, view);
      return view;
    }
    const row = await findOperationalClassById(operationalClassId);
    if (!row) return null;
    await detachClassificationFlowInstance(req, operationalClassId, instanceId, view);
    const restarted = await ensureClassificationFlowInstance(req, row, formData);
    if (!restarted.instanceId) return null;
    const boot = await bootstrapClassificationFlowWorkspace(req, row, formData);
    if (!boot.instanceId) return null;
    return driveClassificationComplete(req, boot.instanceId, operationalClassId, formData);
  }

  let guard = 0;
  while (view && guard++ < 28) {
    view = (await pump(req, instanceId)) ?? view;
    const node = str(view.instance.currentNode);

    if (CLASSIFICATION_TERMINAL_NODES.has(node) || view.instance.status !== 'ACTIVE') {
      break;
    }

    if (CLASSIFICATION_FINALIZE_SIDE_EFFECT_NODES.has(node)) {
      const row = await findOperationalClassById(operationalClassId);
      if (row) await runClassificationSideEffectFinalizeClass(row);
      // task.sideEffect با pump جلو نمی‌رود؛ باید صریحاً advance شود
      const adv = await advance(req, instanceId, { action: 'OK' });
      if (!adv.ok) break;
      view = (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
      continue;
    }

    const drive = CLASSIFICATION_FORM_DRIVE.find((s) => s.node === node);
    if (drive) {
      view = await submitClassificationStep(req, instanceId, drive.decision, formData);
      if (!view) break;
      continue;
    }

    if (CLASSIFICATION_AUTO_NODES.has(node)) {
      continue;
    }

    break;
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncClassificationFlowMirrorFromView(operationalClassId, view);
  return view;
}

async function restartClassificationFlowForSave(
  req: AuthenticatedRequest,
  operationalClassId: string,
  instanceId: string,
  view: InstanceView | null,
  formData: Record<string, unknown>,
): Promise<string | null> {
  const row = await findOperationalClassById(operationalClassId);
  if (!row) return null;
  await detachClassificationFlowInstance(req, operationalClassId, instanceId, view);
  const boot = await bootstrapClassificationFlowWorkspace(req, row, formData);
  return str(boot.instanceId) || null;
}

export async function driveClassificationDraft(
  req: AuthenticatedRequest,
  instanceId: string,
  operationalClassId: string,
  formData: Record<string, unknown>,
  wizardStep: number,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseClassificationFlowInstance(view)) {
    const restartedId = await restartClassificationFlowForSave(
      req,
      operationalClassId,
      instanceId,
      view,
      formData,
    );
    if (!restartedId) return null;
    return driveClassificationDraft(req, restartedId, operationalClassId, formData, wizardStep);
  }

  const step = Math.max(0, Math.min(3, Number(wizardStep) || 0));

  await pump(req, instanceId);
  view = (await getInstance(req, instanceId)) ?? view;

  let node = str(view.instance.currentNode);

  if (step >= 1 && node === 'step_select_course') {
    view = await submitClassificationStep(req, instanceId, 'CONTINUE', formData);
    if (!view) return null;
    view = (await pump(req, instanceId)) ?? view;
    node = str(view.instance.currentNode);
  }

  if (step >= 2 && node === 'step_create_class') {
    view = await submitClassificationStep(req, instanceId, 'CREATE_CLASS', formData);
    if (!view) return null;
    view = (await pump(req, instanceId)) ?? view;
    node = str(view.instance.currentNode);
  }

  if (step >= 3 && node === 'step_assign_supervisor') {
    view = await submitClassificationStep(req, instanceId, 'ASSIGN_SUPERVISOR', formData);
    if (!view) return null;
    view = (await pump(req, instanceId)) ?? view;
    node = str(view.instance.currentNode);
  }

  const wizardFormNodes = new Set([
    'step_select_course',
    'step_create_class',
    'step_assign_supervisor',
    'step_classification_summary',
  ]);

  if (wizardFormNodes.has(node)) {
    view = await submitClassificationStep(req, instanceId, 'SAVE_DRAFT', formData);
    view = await afterWizardDraftSubmit(req, instanceId, view);
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncClassificationFlowMirrorFromView(operationalClassId, view);

  const row = await findOperationalClassById(operationalClassId);
  await appendOperationalClassEvent({
    operationalClassId,
    action: 'wizard_step_saved',
    actorUserId: str(req.user?.id),
    actorRole: 'manager',
    fromStatus: row?.status ?? null,
    toStatus: row?.status ?? null,
    comment: operationalClassEventCommentFa({
      action: 'wizard_step_saved',
      wizardStep: step,
      className: str(formData.className) || str(row?.class_name),
      studentCount: Array.isArray(formData.studentIds)
        ? (formData.studentIds as unknown[]).length
        : Array.isArray(row?.student_ids)
          ? row!.student_ids.length
          : null,
    }),
    meta: buildWizardEventMeta({
      wizardStep: step,
      currentNode: str(view?.instance.currentNode),
      flowInstanceId: instanceId,
      formData,
      saveMode: 'draft',
      flowKey: CLASSIFICATION_FLOW_KEY,
    }),
  });

  return view;
}

export function isClassificationFlowTerminal(view: InstanceView | null): boolean {
  if (!view) return false;
  return CLASSIFICATION_TERMINAL_NODES.has(str(view.instance.currentNode));
}
