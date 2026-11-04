/**
 * ارکستراسیون flow-runtime — ثبت نمره کارورزی v3
 * (flow-first: submitForm → pumpThrough + side-effect دامنه → آینهٔ DB)
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  GRADE_SUBMISSION_FLOW_KEY,
  GRADE_SUBMISSION_SUBJECT_TYPE,
  classGradeSubjectId,
  isClassGradeFinalLocked,
  type GradeActorRole,
} from './classGradeFlowKeys.js';
import {
  applyManagerFinalizeDomain,
  applyManagerReturnDomain,
  applyManagerUnlockDomain,
  applySupervisorSubmitDomain,
  applyWorkshopSubmitDomain,
} from './classGradeFlowDomainEffects.js';
import { applyGradeProfileMirrorFromView } from './classGradeFlowMirror.js';
import {
  supervisorSubmitStatus,
  workshopSubmitStatus,
} from './classGradeExtra.js';
import {
  appendClassGradeEvent,
  assertAllStudentsCompleteForRole,
  buildGradeProgressEventMeta,
  ensureClassGradeProfile,
  findClassGradeProfileById,
  findClassGradeProfileByOperationalClassId,
  loadOperationalClassGradeContext,
  type ClassGradeProfileRow,
  type OperationalClassGradeContext,
} from './classGradeRepo.js';
import {
  advance,
  cancelFlowInstance,
  ensureHumanTask,
  getInstance,
  pump,
  startFlowInstance,
  submitForm,
  type InstanceView,
} from './flowRuntime.js';
import { afterWizardDraftSubmit, LEGACY_DRAFT_TERMINAL_NODES } from './internshipFlowWizardDrive.js';
import { queryFlowOrchestrator } from './flowOrchestratorDb.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';
import { assertFlowAvailability } from './internshipReviewGate.js';
import { buildWizardEventMeta } from './workflowEventSnapshot.js';

const TERMINAL_NODES = new Set([
  'end_manager_approved',
  ...LEGACY_DRAFT_TERMINAL_NODES,
]);

/** نودهای bootstrap حذف‌شده در v3 — instance قدیمی restart می‌شود */
const LEGACY_REMOVED_BOOTSTRAP_NODES = new Set([
  'check_classification_complete',
  'ensure_grade_profile',
  'end_not_eligible',
]);

const INTERACTIVE_FORM_NODES = new Set([
  'supervisor_grade_entry',
  'workshop_grade_entry',
  'manager_review',
  'manager_direct_entry',
  'supervisor_after_return',
]);

const MANAGER_REVIEW_NODES = new Set(['manager_review']);

const AUTO_NODES = new Set([
  'start',
  'route_by_actor',
  'route_manager_entry',
  'route_return_section',
  'gate_supervisor_complete',
  'gate_workshop_complete',
  'gate_manager_approve_complete',
  'submit_supervisor_to_manager',
  'submit_workshop_to_manager',
  'return_supervisor_to_mentor',
  'return_workshop_to_expert',
  'unlock_supervisor_grades',
  'finalize_grades',
]);

const DOMAIN_SEND_NODES = new Set([
  'submit_supervisor_to_manager',
  'submit_workshop_to_manager',
  'return_supervisor_to_mentor',
  'return_workshop_to_expert',
]);

const DOMAIN_SIDE_EFFECT_NODES = new Set(['unlock_supervisor_grades', 'finalize_grades']);

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export class GradeFlowOrchestrationError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'GradeFlowOrchestrationError';
    this.status = status;
    this.code = code;
  }
}

export function gradeActorToFlowRole(actorRole: GradeActorRole): string {
  if (actorRole === 'supervisor') return 'SUPERVISOR';
  if (actorRole === 'workshop_expert') return 'WORKSHOP_EXPERT';
  return 'SCHOOL_MANAGER';
}

export async function assertGradeFlowRuntimeAvailable(): Promise<void> {
  const avail = await assertFlowAvailability(GRADE_SUBMISSION_FLOW_KEY);
  if (!avail.ok) {
    throw new GradeFlowOrchestrationError(
      avail.status,
      'FLOW_RUNTIME_UNAVAILABLE',
      avail.message,
    );
  }
}

export async function updateClassGradeProfileFlowMirror(
  profileId: string,
  fields: {
    flowKey?: string;
    flowInstanceId?: string;
    currentNode?: string;
    trackingCode?: string;
    flowBusinessState?: string;
    workflowStatus?: string;
  },
): Promise<void> {
  await query(
    `UPDATE internship.class_grade_profiles SET
       flow_key = COALESCE($2, flow_key),
       flow_instance_id = COALESCE($3, flow_instance_id),
       current_node = COALESCE($4, current_node),
       tracking_code = COALESCE($5, tracking_code),
       flow_business_state = COALESCE($6, flow_business_state),
       workflow_status = COALESCE($7, workflow_status),
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [
      profileId,
      fields.flowKey ?? null,
      fields.flowInstanceId ?? null,
      fields.currentNode ?? null,
      fields.trackingCode ?? null,
      fields.flowBusinessState ?? null,
      fields.workflowStatus ?? null,
    ],
  );
}

export async function clearClassGradeProfileFlowInstance(profileId: string): Promise<void> {
  await query(
    `UPDATE internship.class_grade_profiles SET
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       tracking_code = NULL,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId],
  );
}

export function buildGradeFormMirror(
  profile: ClassGradeProfileRow,
  classCtx: OperationalClassGradeContext,
  actorRole: GradeActorRole,
  formData: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    profileId: profile.id,
    operationalClassId: profile.operational_class_id,
    schoolOrgPath: profile.school_org_path,
    coursePermissionId: profile.course_permission_id,
    academicYear: profile.academic_year,
    className: classCtx.class_name,
    actorRole,
    workflowStatus: profile.workflow_status,
    managerComment: profile.manager_comment,
    managerDecision: profile.manager_decision,
    gradeLines: formData.gradeLines ?? formData.lines ?? formData.students,
    section: formData.section,
    comment: formData.comment,
    ...formData,
  };
}

function canReuseGradeFlowInstance(view: InstanceView | null): boolean {
  if (!view) return false;
  if (view.instance.status !== 'ACTIVE') return false;
  const node = str(view.instance.currentNode);
  if (!node || node === 'CANCELLED') return false;
  if (TERMINAL_NODES.has(node)) return false;
  if (view.currentNodeInfo == null && !AUTO_NODES.has(node)) return false;
  return true;
}

function isGradeFlowTerminalSuccess(view: InstanceView | null): boolean {
  if (!view) return false;
  const node = str(view.instance.currentNode);
  const status = str(view.instance.status);
  return (
    node === 'end_manager_approved' &&
    (status === 'COMPLETED' || status === 'ACTIVE')
  );
}

function isGradeFlowStaleAutoInstance(view: InstanceView | null): boolean {
  if (!canReuseGradeFlowInstance(view)) return false;
  const node = str(view!.instance.currentNode);
  if (INTERACTIVE_FORM_NODES.has(node)) return false;
  return node === 'start' || LEGACY_REMOVED_BOOTSTRAP_NODES.has(node);
}

function defaultFormNodeForActor(
  actorRole: GradeActorRole,
  profile: ClassGradeProfileRow,
): string {
  if (actorRole === 'workshop_expert') return 'workshop_grade_entry';
  if (actorRole === 'manager') {
    const sup = supervisorSubmitStatus(profile);
    const ws = workshopSubmitStatus(profile);
    if (sup === 'submitted' || ws === 'submitted') return 'manager_review';
    return 'manager_direct_entry';
  }
  if (
    profile.workflow_status === 'returned_to_supervisor' ||
    profile.workflow_status === 'supervisor_returned'
  ) {
    return 'supervisor_after_return';
  }
  return 'supervisor_grade_entry';
}

function defaultExpectedNodes(
  decision: string,
  actorRole: GradeActorRole,
  profile: ClassGradeProfileRow,
  section?: 'supervisor' | 'workshop',
): string[] {
  const d = str(decision).toUpperCase();
  if (d === 'SAVE_DRAFT') {
    if (actorRole === 'supervisor') {
      return profile.workflow_status === 'returned_to_supervisor' ||
        profile.workflow_status === 'supervisor_returned'
        ? ['supervisor_after_return']
        : ['supervisor_grade_entry'];
    }
    if (actorRole === 'workshop_expert') return ['workshop_grade_entry'];
    if (actorRole === 'manager') {
      const sup = supervisorSubmitStatus(profile);
      const ws = workshopSubmitStatus(profile);
      if (sup === 'submitted' || ws === 'submitted') return ['manager_review'];
      return ['manager_direct_entry', 'manager_review'];
    }
  }
  if (d === 'SUBMIT') {
    if (actorRole === 'supervisor' || actorRole === 'workshop_expert') {
      return ['manager_review'];
    }
  }
  if (d === 'UNLOCK') return ['manager_review'];
  if (d === 'RETURN') {
    if (section === 'workshop') return ['manager_review'];
    return ['supervisor_after_return'];
  }
  if (d === 'APPROVE') return ['end_manager_approved'];
  return [];
}

async function advancePastSideEffect(
  req: AuthenticatedRequest,
  instanceId: string,
): Promise<InstanceView | null> {
  const adv = await advance(req, instanceId, { action: 'OK' });
  if (!adv.ok) {
    const bare = await advance(req, instanceId, {});
    if (!bare.ok) return getInstance(req, instanceId);
  }
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

async function forceGradeFlowInstanceToNode(
  req: AuthenticatedRequest,
  instanceId: string,
  targetNode: string,
): Promise<InstanceView | null> {
  await queryFlowOrchestrator(
    `UPDATE flow_instances
     SET current_node = $2, updated_at = NOW()
     WHERE id = $1 AND status = 'ACTIVE'`,
    [instanceId, targetNode],
  );
  await ensureHumanTask(req, instanceId).catch(() => undefined);
  return getInstance(req, instanceId);
}

async function advancePastSendNode(
  req: AuthenticatedRequest,
  instanceId: string,
  fallbackNode: string,
): Promise<InstanceView | null> {
  let next = await advancePastSideEffect(req, instanceId);
  if (str(next?.instance.currentNode) !== fallbackNode) {
    next = await forceGradeFlowInstanceToNode(req, instanceId, fallbackNode);
  }
  return next;
}

async function detachGradeFlowInstance(
  req: AuthenticatedRequest,
  profileId: string,
  instanceId: string,
  view: InstanceView | null,
): Promise<void> {
  if (view?.instance.status === 'ACTIVE') {
    await cancelFlowInstance(req, instanceId, { reason: 'بازنشانی پیوند ثبت نمره' });
  }
  await clearClassGradeProfileFlowInstance(profileId);
}

async function touchGradeFlowInstanceUpdatedAt(instanceId: string): Promise<void> {
  const id = str(instanceId);
  if (!id) return;
  await queryFlowOrchestrator(
    `UPDATE flow_instances SET updated_at = NOW() WHERE id = $1`,
    [id],
  );
}

/**
 * برای هر subject حداکثر یک اینستنس ACTIVE مجاز است.
 * اینستنس‌های ACTIVE خواهر (duplicate از ensure/start تکراری) را لغو می‌کند.
 */
async function cancelSiblingActiveGradeFlowInstances(
  req: AuthenticatedRequest,
  subjectId: string,
  keepInstanceId: string,
  _reason: string,
): Promise<number> {
  const subject = str(subjectId);
  if (!subject) return 0;
  const keep = str(keepInstanceId);

  const listed = await queryFlowOrchestrator<{ id: string }>(
    keep
      ? `SELECT id::text AS id
         FROM flow_instances
         WHERE flow_key = $1
           AND subject_id = $2
           AND status = 'ACTIVE'
           AND id::text <> $3`
      : `SELECT id::text AS id
         FROM flow_instances
         WHERE flow_key = $1
           AND subject_id = $2
           AND status = 'ACTIVE'`,
    keep ? [GRADE_SUBMISSION_FLOW_KEY, subject, keep] : [GRADE_SUBMISSION_FLOW_KEY, subject],
  );

  let cancelled = 0;
  for (const row of listed.rows) {
    const id = str(row.id);
    if (!id) continue;
    const result = await cancelFlowInstance(req, id, { reason: _reason });
    if (result.ok) cancelled += 1;
  }
  if (keep && cancelled > 0) {
    await touchGradeFlowInstanceUpdatedAt(keep);
  }
  return cancelled;
}

async function advanceReturnSectionGate(
  req: AuthenticatedRequest,
  instanceId: string,
  section?: 'supervisor' | 'workshop',
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;
  if (str(view.instance.currentNode) !== 'route_return_section') return view;

  const action = section === 'workshop' ? 'WORKSHOP' : 'SUPERVISOR';
  const adv = await advance(req, instanceId, { action });
  if (!adv.ok) return view;
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

async function advanceRouteByActor(
  req: AuthenticatedRequest,
  instanceId: string,
  actorRole: GradeActorRole,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;
  if (str(view.instance.currentNode) !== 'route_by_actor') return view;
  const adv = await advance(req, instanceId, { action: gradeActorToFlowRole(actorRole) });
  if (!adv.ok) return view;
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

async function advanceManagerRouteGate(
  req: AuthenticatedRequest,
  instanceId: string,
  profile: ClassGradeProfileRow,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;
  if (str(view.instance.currentNode) !== 'route_manager_entry') return view;

  const sup = supervisorSubmitStatus(profile);
  const ws = workshopSubmitStatus(profile);
  let action = 'NO_SUBMIT_YET';
  if (sup === 'submitted' && ws === 'submitted') action = 'SUPERVISOR_SUBMITTED';
  else if (sup === 'submitted') action = 'SUPERVISOR_SUBMITTED';
  else if (ws === 'submitted') action = 'WORKSHOP_ONLY_SUBMITTED';
  else if (profile.workflow_status === 'manager_in_progress') action = 'MANAGER_IN_PROGRESS';

  const adv = await advance(req, instanceId, { action });
  if (!adv.ok) return view;
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

async function startOrAdoptGradeFlowInstance(
  req: AuthenticatedRequest,
  profile: ClassGradeProfileRow,
  classCtx: OperationalClassGradeContext,
  actorRole: GradeActorRole,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  if (isClassGradeFinalLocked(profile.workflow_status)) {
    return { instanceId: str(profile.flow_instance_id) || null };
  }

  const orgPath = str(profile.school_org_path);
  const mirror = buildGradeFormMirror(profile, classCtx, actorRole, formData);
  const startInput = {
    subjectId: classGradeSubjectId(profile.operational_class_id),
    orgId: orgPath || undefined,
    regionId: orgPath ? regionPathFromOrgPath(orgPath) ?? undefined : undefined,
    districtId: orgPath ? provincePathFromOrgPath(orgPath) ?? undefined : undefined,
    userRole: gradeActorToFlowRole(actorRole),
    initialData: mirror,
  };

  let started = await startFlowInstance(
    req,
    GRADE_SUBMISSION_FLOW_KEY,
    GRADE_SUBMISSION_SUBJECT_TYPE,
    startInput,
  );
  if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return { instanceId: null, error: started.error, code: started.code };
  }

  let instanceId = str(started.instanceId || started.existingInstanceId);
  if (!instanceId) {
    return { instanceId: null, error: started.error || 'شروع گردش‌کار ثبت نمره ناموفق بود' };
  }

  let view = await getInstance(req, instanceId);
  if (isGradeFlowStaleAutoInstance(view)) {
    await cancelFlowInstance(req, instanceId, {
      reason: 'اینستنس گیرکرده روی نود خودکار؛ شروع مجدد ثبت نمره',
    });
    await clearClassGradeProfileFlowInstance(profile.id);
    started = await startFlowInstance(
      req,
      GRADE_SUBMISSION_FLOW_KEY,
      GRADE_SUBMISSION_SUBJECT_TYPE,
      startInput,
    );
    if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
      return { instanceId: null, error: started.error, code: started.code };
    }
    instanceId = str(started.instanceId || started.existingInstanceId);
    if (!instanceId) {
      return { instanceId: null, error: started.error || 'شروع مجدد گردش‌کار ثبت نمره ناموفق بود' };
    }
    view = await getInstance(req, instanceId);
  }

  await updateClassGradeProfileFlowMirror(profile.id, {
    flowKey: GRADE_SUBMISSION_FLOW_KEY,
    flowInstanceId: instanceId,
    currentNode: str(view?.instance.currentNode) || started.currentNode || 'start',
    flowBusinessState: 'in_progress',
    workflowStatus:
      profile.workflow_status === 'not_started' ? 'in_progress' : undefined,
  });

  await cancelSiblingActiveGradeFlowInstances(
    req,
    classGradeSubjectId(profile.operational_class_id),
    instanceId,
    'لغو اینستنس تکراری ACTIVE ثبت نمره (یک subject / یک ACTIVE)',
  );

  return { instanceId };
}

export async function ensureGradeSubmissionFlowInstance(
  req: AuthenticatedRequest,
  profile: ClassGradeProfileRow,
  classCtx: OperationalClassGradeContext,
  actorRole: GradeActorRole,
  formData: Record<string, unknown> = {},
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  if (!classCtx.classification_complete) {
    return {
      instanceId: null,
      error: 'کلاس‌بندی این کلاس تکمیل نشده است.',
      code: 'CLASSIFICATION_INCOMPLETE',
    };
  }

  if (isClassGradeFinalLocked(profile.workflow_status)) {
    const lockedId = str(profile.flow_instance_id);
    if (lockedId) {
      await cancelSiblingActiveGradeFlowInstances(
        req,
        classGradeSubjectId(profile.operational_class_id),
        lockedId,
        'لغو اینستنس یتیم ACTIVE پس از قفل تأیید نمره',
      );
      const lockedView = await getInstance(req, lockedId);
      if (lockedView && (isGradeFlowTerminalSuccess(lockedView) || canReuseGradeFlowInstance(lockedView))) {
        return { instanceId: lockedId };
      }
      return { instanceId: lockedId };
    }
    return { instanceId: null };
  }

  const existing = str(profile.flow_instance_id);
  if (existing) {
    const existingView = await getInstance(req, existing);
    if (isGradeFlowTerminalSuccess(existingView)) {
      await applyGradeProfileMirrorFromView(profile.id, existingView);
      await cancelSiblingActiveGradeFlowInstances(
        req,
        classGradeSubjectId(profile.operational_class_id),
        existing,
        'لغو اینستنس یتیم ACTIVE کنار اینستنس تکمیل‌شده ثبت نمره',
      );
      return { instanceId: existing };
    }
    if (canReuseGradeFlowInstance(existingView) && !isGradeFlowStaleAutoInstance(existingView)) {
      return { instanceId: existing };
    }
    if (
      profile.workflow_status === 'returned_to_supervisor' &&
      existingView?.instance.status === 'ACTIVE'
    ) {
      const node = str(existingView.instance.currentNode);
      if (
        node === 'return_supervisor_to_mentor' ||
        node === 'supervisor_after_return' ||
        INTERACTIVE_FORM_NODES.has(node)
      ) {
        return { instanceId: existing };
      }
    }
    if (
      profile.workflow_status === 'workshop_returned' &&
      existingView?.instance.status === 'ACTIVE'
    ) {
      const node = str(existingView.instance.currentNode);
      if (
        node === 'return_workshop_to_expert' ||
        node === 'workshop_grade_entry' ||
        INTERACTIVE_FORM_NODES.has(node)
      ) {
        return { instanceId: existing };
      }
    }
    if (
      MANAGER_REVIEW_NODES.has(str(existingView?.instance.currentNode)) &&
      existingView?.instance.status === 'ACTIVE'
    ) {
      return { instanceId: existing };
    }
    await detachGradeFlowInstance(req, profile.id, existing, existingView);
  }

  return startOrAdoptGradeFlowInstance(req, profile, classCtx, actorRole, formData);
}

async function pumpThroughGradeAutoNodes(
  req: AuthenticatedRequest,
  instanceId: string,
  profileId: string,
  profile: ClassGradeProfileRow,
  formData: Record<string, unknown>,
  actorRole: GradeActorRole,
  decisionContext?: { section?: 'supervisor' | 'workshop'; comment?: string },
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  let guard = 0;
  while (view && guard++ < 28) {
    view = (await pump(req, instanceId)) ?? view;
    const node = str(view.instance.currentNode);

    if (TERMINAL_NODES.has(node) || INTERACTIVE_FORM_NODES.has(node)) break;
    if (!AUTO_NODES.has(node)) break;

    if (node === 'route_by_actor') {
      view = (await advanceRouteByActor(req, instanceId, actorRole)) ?? view;
      continue;
    }

    if (node === 'route_manager_entry') {
      view = (await advanceManagerRouteGate(req, instanceId, profile)) ?? view;
      continue;
    }

    if (node === 'route_return_section') {
      view =
        (await advanceReturnSectionGate(req, instanceId, decisionContext?.section)) ?? view;
      continue;
    }

    if (
      node === 'gate_supervisor_complete' ||
      node === 'gate_workshop_complete' ||
      node === 'gate_manager_approve_complete'
    ) {
      const gateRole =
        node === 'gate_supervisor_complete'
          ? ('supervisor' as const)
          : node === 'gate_workshop_complete'
            ? ('workshop_expert' as const)
            : ('manager' as const);
      const gate = await assertAllStudentsCompleteForRole(profileId, gateRole);
      if (!gate.ok) {
        throw new GradeFlowOrchestrationError(409, 'GATE_INCOMPLETE', gate.message);
      }
      const adv = await advance(req, instanceId, { action: 'COMPLETE' });
      if (!adv.ok) break;
      view = (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
      continue;
    }

    if (node === 'submit_supervisor_to_manager') {
      await applySupervisorSubmitDomain(profileId, str(req.user?.id));
      view = (await advancePastSendNode(req, instanceId, 'manager_review')) ?? view;
      continue;
    }

    if (node === 'submit_workshop_to_manager') {
      await applyWorkshopSubmitDomain(profileId, str(req.user?.id));
      view = (await advancePastSendNode(req, instanceId, 'manager_review')) ?? view;
      continue;
    }

    if (node === 'return_supervisor_to_mentor') {
      const comment = str(decisionContext?.comment ?? formData.comment ?? formData.managerComment);
      await applyManagerReturnDomain(profileId, 'supervisor', comment, str(req.user?.id));
      view = (await advancePastSendNode(req, instanceId, 'supervisor_after_return')) ?? view;
      continue;
    }

    if (node === 'return_workshop_to_expert') {
      const comment = str(decisionContext?.comment ?? formData.comment ?? formData.managerComment);
      await applyManagerReturnDomain(profileId, 'workshop', comment, str(req.user?.id));
      view = (await advancePastSendNode(req, instanceId, 'manager_review')) ?? view;
      continue;
    }

    if (node === 'unlock_supervisor_grades') {
      const section =
        decisionContext?.section ??
        (str(formData.section) === 'workshop' ? 'workshop' : 'supervisor');
      await applyManagerUnlockDomain(profileId, section);
      view = (await advancePastSideEffect(req, instanceId)) ?? view;
      continue;
    }

    if (node === 'finalize_grades') {
      await applyManagerFinalizeDomain(profileId, str(req.user?.id));
      view = (await advancePastSideEffect(req, instanceId)) ?? view;
      continue;
    }

    if (DOMAIN_SEND_NODES.has(node) || DOMAIN_SIDE_EFFECT_NODES.has(node)) {
      break;
    }

    view = (await pump(req, instanceId)) ?? view;
  }

  await applyGradeProfileMirrorFromView(profileId, view);
  return view;
}

async function healToInteractiveNode(
  req: AuthenticatedRequest,
  instanceId: string,
  profile: ClassGradeProfileRow,
  actorRole: GradeActorRole,
  mirror: Record<string, unknown>,
  view: InstanceView | null,
): Promise<InstanceView | null> {
  let current = view;
  if (!current) return null;

  current =
    (await pumpThroughGradeAutoNodes(
      req,
      instanceId,
      profile.id,
      profile,
      mirror,
      actorRole,
    )) ?? current;

  const targetNode = defaultFormNodeForActor(actorRole, profile);
  const node = str(current.instance.currentNode);
  if (!INTERACTIVE_FORM_NODES.has(node) && AUTO_NODES.has(node)) {
    current =
      (await pumpThroughGradeAutoNodes(
        req,
        instanceId,
        profile.id,
        profile,
        mirror,
        actorRole,
      )) ?? current;
  }
  if (!INTERACTIVE_FORM_NODES.has(str(current.instance.currentNode)) && targetNode !== str(current.instance.currentNode)) {
    const onRoute = str(current.instance.currentNode);
    if (onRoute === 'route_by_actor' || onRoute === 'route_manager_entry') {
      current = (await advanceRouteByActor(req, instanceId, actorRole)) ?? current;
      if (actorRole === 'manager') {
        current = (await advanceManagerRouteGate(req, instanceId, profile)) ?? current;
      }
    }
  }
  return current;
}

export async function bootstrapGradeFlowWorkspace(
  req: AuthenticatedRequest,
  profile: ClassGradeProfileRow,
  classCtx: OperationalClassGradeContext,
  actorRole: GradeActorRole,
  formData: Record<string, unknown> = {},
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  if (isClassGradeFinalLocked(profile.workflow_status)) {
    const lockedId = str(profile.flow_instance_id);
    if (!lockedId) return { instanceId: null };
    const lockedView = await getInstance(req, lockedId);
    if (lockedView) await applyGradeProfileMirrorFromView(profile.id, lockedView);
    return { instanceId: lockedId };
  }

  const hadFlowInstance = !!str(profile.flow_instance_id);
  const flowStart = await ensureGradeSubmissionFlowInstance(req, profile, classCtx, actorRole, formData);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') return flowStart;
  if (flowStart.code === 'CLASSIFICATION_INCOMPLETE') {
    return {
      instanceId: null,
      error: flowStart.error,
      code: flowStart.code,
    };
  }
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    return { instanceId: null, error: flowStart.error || 'شروع گردش‌کار ثبت نمره ناموفق بود' };
  }

  const mirror = buildGradeFormMirror(profile, classCtx, actorRole, formData);
  let view = await getInstance(req, instanceId);
  view = await healToInteractiveNode(req, instanceId, profile, actorRole, mirror, view);
  const node = str(view?.instance.currentNode);

  if (INTERACTIVE_FORM_NODES.has(node)) {
    const draftView = await submitForm(
      req,
      instanceId,
      { decision: 'SAVE_DRAFT', formData: mirror },
      gradeActorToFlowRole(actorRole),
    );
    if (draftView.ok) {
      view = (await pump(req, instanceId)) ?? view;
      view = await afterWizardDraftSubmit(req, instanceId, view);
    }
  }

  await applyGradeProfileMirrorFromView(profile.id, view);

  if (!hadFlowInstance) {
    const progressMeta = await buildGradeProgressEventMeta(profile.id, actorRole);
    await appendClassGradeEvent({
      profileId: profile.id,
      operationalClassId: profile.operational_class_id,
      action: 'flow_started',
      actorUserId: str(req.user?.id),
      actorRole,
      fromStatus: profile.workflow_status,
      toStatus: profile.workflow_status === 'not_started' ? 'in_progress' : profile.workflow_status,
      meta: {
        ...buildWizardEventMeta({
          flowInstanceId: instanceId,
          formData: mirror,
          flowKey: GRADE_SUBMISSION_FLOW_KEY,
          saveMode: 'start',
          currentNode: str(view?.instance.currentNode),
        }),
        ...progressMeta,
        entryPath:
          actorRole === 'manager'
            ? 'manager_direct_entry'
            : actorRole === 'workshop_expert'
              ? 'workshop_grade_entry'
              : 'supervisor_grade_entry',
      },
    });
  }

  return { instanceId };
}

export async function submitGradeFlowDecision(
  req: AuthenticatedRequest,
  operationalClassId: string,
  actorRole: GradeActorRole,
  decision: string,
  input: {
    formData?: Record<string, unknown>;
    section?: 'supervisor' | 'workshop';
    comment?: string;
    expectedNodes?: string[];
  } = {},
): Promise<InstanceView | null> {
  await assertGradeFlowRuntimeAvailable();

  const classCtx = await loadOperationalClassGradeContextOrThrow(operationalClassId);
  let profile =
    (await findClassGradeProfileByOperationalClassId(operationalClassId)) ??
    (await ensureClassGradeProfile(operationalClassId, classCtx.school_org_path));

  const mirror = buildGradeFormMirror(profile, classCtx, actorRole, {
    ...input.formData,
    section: input.section,
    comment: input.comment,
  });

  const flowStart = await ensureGradeSubmissionFlowInstance(req, profile, classCtx, actorRole, mirror);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    throw new GradeFlowOrchestrationError(
      503,
      flowStart.code,
      flowStart.error || 'موتور گردش‌کار در دسترس نیست.',
    );
  }
  if (flowStart.code === 'CLASSIFICATION_INCOMPLETE') {
    throw new GradeFlowOrchestrationError(
      409,
      flowStart.code,
      flowStart.error || 'کلاس‌بندی این کلاس تکمیل نشده است.',
    );
  }
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    throw new GradeFlowOrchestrationError(
      502,
      'FLOW_INSTANCE_MISSING',
      flowStart.error || 'ایجاد نمونهٔ گردش‌کار ثبت نمره ناموفق بود.',
    );
  }

  let view = await getInstance(req, instanceId);
  view = await healToInteractiveNode(req, instanceId, profile, actorRole, mirror, view);

  const decisionUpper = str(decision).toUpperCase();
  const nodeAfterHeal = str(view?.instance.currentNode);
  if (decisionUpper === 'APPROVE' && nodeAfterHeal === 'end_manager_approved') {
    await applyGradeProfileMirrorFromView(profile.id, view);
    return view;
  }

  const flowRole = gradeActorToFlowRole(actorRole);
  const submitResult = await submitForm(
    req,
    instanceId,
    {
      decision,
      formData: mirror,
      comment: input.comment,
    },
    flowRole,
  );
  if (!submitResult.ok) {
    throw new GradeFlowOrchestrationError(
      502,
      'FLOW_SUBMIT_FAILED',
      submitResult.error || 'ثبت تصمیم در موتور گردش‌کار ناموفق بود.',
    );
  }

  profile = (await findClassGradeProfileById(profile.id)) ?? profile;
  view =
    (await pumpThroughGradeAutoNodes(
      req,
      instanceId,
      profile.id,
      profile,
      mirror,
      actorRole,
      { section: input.section, comment: input.comment },
    )) ?? view;
  view = (await getInstance(req, instanceId)) ?? view;

  await applyGradeProfileMirrorFromView(profile.id, view);

  const expected =
    input.expectedNodes ??
    defaultExpectedNodes(decision, actorRole, profile, input.section);
  if (expected.length > 0 && view) {
    const node = str(view.instance.currentNode);
    if (!expected.includes(node)) {
      throw new GradeFlowOrchestrationError(
        409,
        'UNEXPECTED_FLOW_NODE',
        `نود فلو (${node}) با نتیجهٔ مورد انتظار (${expected.join(' | ')}) هم‌خوان نیست.`,
      );
    }
  }

  if (str(decision).toUpperCase() === 'SAVE_DRAFT') {
    view = await afterWizardDraftSubmit(req, instanceId, view);
    await applyGradeProfileMirrorFromView(profile.id, view);
  }

  return view;
}

async function loadOperationalClassGradeContextOrThrow(
  operationalClassId: string,
): Promise<OperationalClassGradeContext> {
  const classCtx = await loadOperationalClassGradeContext(operationalClassId);
  if (!classCtx) {
    throw new GradeFlowOrchestrationError(404, 'CLASS_NOT_FOUND', 'کلاس یافت نشد.');
  }
  return classCtx;
}

export async function driveGradeDraft(
  req: AuthenticatedRequest,
  operationalClassId: string,
  actorRole: GradeActorRole,
  formData: Record<string, unknown> = {},
): Promise<InstanceView | null> {
  return submitGradeFlowDecision(req, operationalClassId, actorRole, 'SAVE_DRAFT', { formData });
}
