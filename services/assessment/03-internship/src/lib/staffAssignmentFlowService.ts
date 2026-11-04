/**
 * ارکستراسیون flow-runtime — تخصیص نیروی اداری v8
 * (هم‌سبک کسب مجوز زمان‌بندی: APPROVE / RETURN / RESUBMIT / SUBMIT)
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  STAFF_ASSIGNMENT_FLOW_KEY,
  STAFF_ASSIGNMENT_SUBJECT_TYPE,
  isStaffAssignmentFinalLockedStatus,
  isStaleReturnDecisionOnRegionQueue,
  shouldForceSchoolEditAfterReturn,
  shouldPreserveReturnedDomainAgainstFlowView,
  STAFF_ASSIGNMENT_APPROVED_STATUS,
  staffAssignmentSubjectId,
  staffAutoLoopEntry,
  staffFlowNodeLoopAction,
  staffStuckFinalizeHealTarget,
} from './staffAssignmentFlowKeys.js';
import {
  cancelFlowInstance,
  advance,
  ensureHumanTask,
  getInstance,
  pump,
  startFlowInstance,
  submitForm,
  type InstanceView,
} from './flowRuntime.js';
import { afterWizardDraftSubmit, LEGACY_DRAFT_TERMINAL_NODES } from './internshipFlowWizardDrive.js';
import {
  findProfileById,
  appendCourseStaffAssignmentEvent,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import { buildWizardEventMeta } from './workflowEventSnapshot.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';
import {
  finalizeStaffAssignmentRegionApproval,
  applyStaffAssignmentRegionReturn,
  recordFlowDrivenRegionReturn,
} from './staffAssignmentRegionFinalize.js';
import {
  SQL_MIRROR_BLOCKS_REGION_QUEUE,
  SQL_PROFILE_NOT_FINAL_LOCKED_WHERE,
  SQL_PROFILE_QUEUE_FOR_REGION_SET,
} from './staffAssignmentProfileLock.js';
import { repairStaleReturnDecisionOnRegionQueue } from './staffAssignmentStaleReturnRepair.js';
import {
  assertAdminStaffLinesReadyForRegionFinalize,
  assertAllSupervisorsReadyCached,
  assertHasClassifiedClass,
  computeCourseHourCapSummaryCached,
} from './staffAssignmentGates.js';
import { persistHourCapOnProfile } from './courseStaffHourCap.js';
import { queryFlowOrchestrator } from './flowOrchestratorDb.js';

const MANAGER_ROLE = 'SCHOOL_MANAGER';
const REGION_ROLE = 'REGION_EXPERT';

const TERMINAL_NODES = new Set([
  'end_cancelled',
  'end_region_approved',
  'end_submitted_to_hrm', // legacy alias (pre-v9)
  'end_not_eligible',
  // legacy aliases still seen on old instances
  'end_hrm_locked',
  'end_hrm_pending',
  'end_region_rejected',
  ...LEGACY_DRAFT_TERMINAL_NODES,
]);

const STAFF_WIZARD_FORM_NODES = new Set([
  'step_hour_cap_summary',
  'step_admin_staff_table',
  'step_admin_summary',
  'school_edit_after_return',
]);

const REGION_REVIEW_NODES = new Set(['region_review', 'step_region_review']);

const FINALIZE_NODES = new Set(['finalize_assignment', 'submit_to_hrm', 'side_effect_submit_hrm']);

const AUTO_NODES = new Set([
  'start',
  'check_classification_complete',
  'gate_classification_complete',
  'compute_hour_cap',
  'side_effect_compute_hour_cap',
  'check_supervisors_before_admin',
  'gate_supervisors_before_submit',
  'notify_region_assigned',
  'side_effect_lock_and_queue_region',
  'finalize_assignment',
  'submit_to_hrm', // legacy alias (pre-v9)
  'side_effect_submit_hrm',
  'notify_return_to_school',
  'side_effect_region_reject_reopen',
]);

const MANAGER_WIZARD_DRIVE: Array<{ node: string; decision: string }> = [
  { node: 'step_hour_cap_summary', decision: 'CONTINUE' },
  { node: 'step_admin_staff_table', decision: 'CONTINUE' },
  { node: 'step_admin_summary', decision: 'SUBMIT' },
];

const RESUBMIT_NODES = new Set([
  'school_edit_after_return',
  'end_region_rejected',
  ...LEGACY_DRAFT_TERMINAL_NODES,
]);

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function nodeBusinessState(view: InstanceView | null): string | null {
  if (!view) return null;
  const node = str(view.instance.currentNode);
  const cfg = view.currentNodeInfo as { config?: Record<string, unknown> } | null | undefined;
  const fromCfg = str(cfg?.config?.businessState);
  if (fromCfg) return fromCfg;
  if (node === 'end_draft_saved') return 'admin_draft';
  if (node === 'end_not_eligible') return 'not_started';
  if (node === 'end_region_rejected' || node === 'school_edit_after_return') return 'region_returned';
  if (node === 'end_region_approved' ||
      node === 'end_submitted_to_hrm' ||
      node === 'end_hrm_pending' ||
      node === 'end_hrm_locked') {
    return STAFF_ASSIGNMENT_APPROVED_STATUS;
  }
  if (REGION_REVIEW_NODES.has(node)) return 'submitted_to_region';
  if (node === 'step_hour_cap_summary') return 'eligible';
  if (node === 'step_admin_staff_table' || node === 'step_admin_summary') return 'admin_draft';
  return null;
}

function workflowStatusFromView(view: InstanceView | null): string | null {
  if (!view) return null;
  const node = str(view.instance.currentNode);
  if (REGION_REVIEW_NODES.has(node)) return 'submitted_to_region';
  if (node === 'school_edit_after_return' || node === 'end_region_rejected') return 'region_returned';
  if (node === 'end_region_approved' ||
      node === 'end_submitted_to_hrm' ||
      node === 'end_hrm_pending' ||
      node === 'end_hrm_locked') {
    return STAFF_ASSIGNMENT_APPROVED_STATUS;
  }
  return nodeBusinessState(view);
}

export async function updateProfileFlowMirror(
  profileId: string,
  fields: {
    flowKey?: string;
    flowInstanceId?: string;
    currentNode?: string;
    trackingCode?: string;
    flowBusinessState?: string;
    workflowStatus?: string;
    regionStatus?: string;
  },
): Promise<void> {
  // آینه هرگز پروندهٔ برگشتی/تصمیم‌دار را به صف منطقه برنمی‌گرداند؛ فقط SQL_PROFILE_QUEUE_FOR_REGION_SET.
  // شرط روی همان ردیف در UPDATE است تا با بازگشت هم‌زمان کارشناس race نداشته باشد.
  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       flow_key = COALESCE($2, flow_key),
       flow_instance_id = COALESCE($3, flow_instance_id),
       current_node = COALESCE($4, current_node),
       tracking_code = COALESCE($5, tracking_code),
       flow_business_state = CASE WHEN ${SQL_MIRROR_BLOCKS_REGION_QUEUE}
         THEN flow_business_state ELSE COALESCE($6, flow_business_state) END,
       workflow_status = CASE WHEN ${SQL_MIRROR_BLOCKS_REGION_QUEUE}
         THEN workflow_status ELSE COALESCE($7, workflow_status) END,
       region_status = CASE WHEN ${SQL_MIRROR_BLOCKS_REGION_QUEUE}
         THEN region_status ELSE COALESCE($8, region_status) END,
       updated_at = NOW()
     WHERE id = $1`,
    [
      profileId,
      fields.flowKey ?? null,
      fields.flowInstanceId ?? null,
      fields.currentNode ?? null,
      fields.trackingCode ?? null,
      fields.flowBusinessState ?? null,
      fields.workflowStatus ?? null,
      fields.regionStatus ?? null,
    ],
  );
}

export async function clearProfileFlowInstance(profileId: string): Promise<void> {
  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       tracking_code = NULL,
       updated_at = NOW()
     WHERE id = $1`,
    [profileId],
  );
}

export async function syncStaffAssignmentFlowMirrorFromView(
  profileId: string,
  view: InstanceView | null,
): Promise<void> {
  if (!view) return;
  const existing = await findProfileById(profileId);
  if (existing && isStaffAssignmentFinalLockedStatus(existing.workflow_status)) {
    const linked = str(existing.flow_instance_id);
    // اینستنس تازه‌ساخته‌شده را به پروندهٔ قفل‌شده نچسبان
    if (linked && linked !== str(view.instance.id) && !isStaffFlowTerminalSuccess(view)) {
      return;
    }
    await updateProfileFlowMirror(profileId, {
      flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
      flowInstanceId: isStaffFlowTerminalSuccess(view) ? view.instance.id : linked || view.instance.id,
      currentNode: isStaffFlowTerminalSuccess(view)
        ? view.instance.currentNode
        : existing.current_node || view.instance.currentNode,
      flowBusinessState: STAFF_ASSIGNMENT_APPROVED_STATUS,
      workflowStatus: STAFF_ASSIGNMENT_APPROVED_STATUS,
      regionStatus: 'approved',
    });
    return;
  }
  const workflowStatus = workflowStatusFromView(view);
  if (
    existing &&
    shouldPreserveReturnedDomainAgainstFlowView({
      domainWorkflowStatus: existing.workflow_status,
      flowWorkflowStatus: workflowStatus,
    })
  ) {
    await updateProfileFlowMirror(profileId, {
      flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
      flowInstanceId: view.instance.id,
      currentNode: view.instance.currentNode,
      flowBusinessState: 'region_returned',
      workflowStatus: 'region_returned',
      regionStatus: 'returned',
    });
    return;
  }
  const regionStatus =
    workflowStatus === 'submitted_to_region'
      ? 'pending'
      : workflowStatus === 'region_returned' || workflowStatus === 'region_rejected'
        ? 'returned'
        : workflowStatus === STAFF_ASSIGNMENT_APPROVED_STATUS ||
            workflowStatus === 'submitted_to_hrm' ||
            workflowStatus === 'hrm_approved_locked'
          ? 'approved'
          : undefined;
  await updateProfileFlowMirror(profileId, {
    flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    flowInstanceId: view.instance.id,
    currentNode: view.instance.currentNode,
    flowBusinessState: nodeBusinessState(view) ?? undefined,
    workflowStatus: workflowStatus ?? undefined,
    regionStatus,
  });
}

function canReuseStaffFlowInstance(view: InstanceView | null): boolean {
  if (!view) return false;
  if (view.instance.status !== 'ACTIVE') return false;
  const node = str(view.instance.currentNode);
  if (!node || node === 'CANCELLED') return false;
  if (TERMINAL_NODES.has(node) && !RESUBMIT_NODES.has(node)) return false;
  if (view.currentNodeInfo == null && !AUTO_NODES.has(node)) return false;
  return true;
}

/** اینستنس پایان‌یافتهٔ موفق — برای پروندهٔ قفل‌شده نگه داشته می‌شود، restart نمی‌شود */
function isStaffFlowTerminalSuccess(view: InstanceView | null): boolean {
  if (!view) return false;
  const node = str(view.instance.currentNode);
  const status = str(view.instance.status);
  if (status !== 'COMPLETED' && status !== 'ACTIVE') return false;
  return (
    node === 'end_region_approved' ||
    node === 'end_submitted_to_hrm' ||
    node === 'end_hrm_pending' ||
    node === 'end_hrm_locked'
  );
}

/** نودهای قابل‌استفادهٔ انسان/بررسی — نه sideEffect گیرکرده */
function isStaffFlowInteractiveNode(node: string): boolean {
  const n = str(node);
  return STAFF_WIZARD_FORM_NODES.has(n) || REGION_REVIEW_NODES.has(n) || RESUBMIT_NODES.has(n);
}

/**
 * اینستنس ACTIVE که روی sideEffect/gateway ابتدایی گیر کرده و بدون orchestration دامنه
 * جلو نمی‌رود. نودهای میانی مثل notify_region_assigned را stale حساب نکن —
 * در میانهٔ drive هستند و cancel آن‌ها حلقهٔ cancel/restart می‌سازد.
 */
function isStaffFlowStaleAutoInstance(view: InstanceView | null): boolean {
  if (!canReuseStaffFlowInstance(view)) return false;
  const node = str(view!.instance.currentNode);
  if (isStaffFlowInteractiveNode(node)) return false;
  return (
    node === 'start' ||
    node === 'compute_hour_cap' ||
    node === 'side_effect_compute_hour_cap' ||
    node === 'check_classification_complete' ||
    node === 'gate_classification_complete'
  );
}

/** task.sideEffect با pump پاس‌ترو نیست — بعد از side-effect دامنه، صریحاً advance */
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

/**
 * وقتی task.send از Gateway بدون سشن 401/404 می‌دهد، نود را در DB ارکستراتور جلو می‌بریم
 * و human-task منطقه را می‌سازیم (هم‌سبک finalize مستقل از send در ماژول‌های دیگر).
 */
async function forceStaffFlowInstanceToNode(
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

async function detachStaffFlowInstance(
  req: AuthenticatedRequest,
  profileId: string,
  instanceId: string,
  view: InstanceView | null,
): Promise<void> {
  if (view?.instance.status === 'ACTIVE') {
    await cancelFlowInstance(req, instanceId, { reason: 'بازنشانی پیوند تخصیص نیرو' });
  }
  await clearProfileFlowInstance(profileId);
}

/**
 * مانیتور با ORDER BY updated_at DESC می‌چیند.
 * cancel اینستنس‌های یتیم updated_at آن‌ها را نو می‌کند و COMPLETED را زیر CANCELLED دفن می‌کند
 * (برخلاف ثبت محل که sibling cancel انبوه ندارد). keep را به بالای لیست برگردان.
 */
async function touchStaffFlowInstanceUpdatedAt(instanceId: string): Promise<void> {
  const id = str(instanceId);
  if (!id) return;
  await queryFlowOrchestrator(
    `UPDATE flow_instances SET updated_at = NOW() WHERE id = $1`,
    [id],
  );
}

/**
 * برای هر subject حداکثر یک اینستنس ACTIVE مجاز است.
 * اینستنس‌های ACTIVE خواهر (duplicate از ensure/start تکراری) را لغو می‌کند و keep را نگه می‌دارد.
 * اگر keep خالی باشد همه ACTIVE همان subject لغو می‌شوند.
 */
async function cancelSiblingActiveStaffFlowInstances(
  req: AuthenticatedRequest,
  subjectId: string,
  keepInstanceId: string,
  reason: string,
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
    keep ? [STAFF_ASSIGNMENT_FLOW_KEY, subject, keep] : [STAFF_ASSIGNMENT_FLOW_KEY, subject],
  );

  let cancelled = 0;
  for (const row of listed.rows) {
    const id = str(row.id);
    if (!id) continue;
    const result = await cancelFlowInstance(req, id, { reason });
    if (result.ok) cancelled += 1;
  }
  // بعد از cancel یتیم‌ها، keep باید جدیدترین updated_at را داشته باشد تا در مانیتور دیده شود
  if (keep && cancelled > 0) {
    await touchStaffFlowInstanceUpdatedAt(keep);
  }
  return cancelled;
}

function staffSubjectIdForProfile(profile: CourseStaffAssignmentProfileRow): string {
  return staffAssignmentSubjectId(profile.course_permission_id, str(profile.school_org_path));
}

function staffFormMirror(
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
): Record<string, unknown> {
  return {
    profileId: profile.id,
    coursePermissionId: profile.course_permission_id,
    schoolOrgPath: profile.school_org_path,
    school: profile.school,
    province: profile.province,
    region: profile.region,
    academicYear: profile.academic_year,
    timingPermissionId: profile.timing_permission_id,
    ...formData,
  };
}

async function startOrAdoptStaffFlowInstance(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  if (isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
    return { instanceId: str(profile.flow_instance_id) || null };
  }

  const orgPath = str(profile.school_org_path);
  const mirror = staffFormMirror(profile, formData);
  const startInput = {
    subjectId: staffAssignmentSubjectId(profile.course_permission_id, orgPath),
    orgId: orgPath || undefined,
    regionId: orgPath ? regionPathFromOrgPath(orgPath) ?? undefined : undefined,
    districtId: orgPath ? provincePathFromOrgPath(orgPath) ?? undefined : undefined,
    userRole: MANAGER_ROLE,
    initialData: mirror,
  };

  let started = await startFlowInstance(
    req,
    STAFF_ASSIGNMENT_FLOW_KEY,
    STAFF_ASSIGNMENT_SUBJECT_TYPE,
    startInput,
  );

  if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
    return { instanceId: null, error: started.error, code: started.code };
  }

  let instanceId = str(started.instanceId || started.existingInstanceId);
  if (!instanceId) {
    return { instanceId: null, error: started.error || 'شروع گردش‌کار تخصیص نیرو ناموفق بود' };
  }

  let view = await getInstance(req, instanceId);
  // اینستنس ACTIVE گیرکرده از درخواست قبلی (همان subject) را دور بینداز و از نو بساز
  if (isStaffFlowStaleAutoInstance(view)) {
    await cancelFlowInstance(req, instanceId, {
      reason: 'اینستنس گیرکرده روی نود خودکار؛ شروع مجدد تخصیص نیرو',
    });
    await clearProfileFlowInstance(profile.id);
    started = await startFlowInstance(
      req,
      STAFF_ASSIGNMENT_FLOW_KEY,
      STAFF_ASSIGNMENT_SUBJECT_TYPE,
      startInput,
    );
    if (started.code === 'FLOW_RUNTIME_UNAVAILABLE') {
      return { instanceId: null, error: started.error, code: started.code };
    }
    instanceId = str(started.instanceId || started.existingInstanceId);
    if (!instanceId) {
      return { instanceId: null, error: started.error || 'شروع مجدد گردش‌کار تخصیص نیرو ناموفق بود' };
    }
    view = await getInstance(req, instanceId);
    // بعد از start تازه ممکن است هنوز روی auto باشیم؛ bootstrap با pumpThrough جلو می‌برد
  }

  await updateProfileFlowMirror(profile.id, {
    flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    flowInstanceId: instanceId,
    currentNode: str(view?.instance.currentNode) || started.currentNode || 'step_hour_cap_summary',
    flowBusinessState: 'eligible',
    workflowStatus:
      profile.workflow_status === 'not_started' || profile.workflow_status === 'eligible'
        ? 'eligible'
        : undefined,
  });

  // جلوگیری از ACTIVE موازی برای همان subject (ensure/start دوبل)
  await cancelSiblingActiveStaffFlowInstances(
    req,
    staffSubjectIdForProfile(profile),
    instanceId,
    'لغو اینستنس تکراری ACTIVE تخصیص نیرو (یک subject / یک ACTIVE)',
  );

  return { instanceId };
}

export async function ensureStaffAssignmentFlowInstance(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  await assertHasClassifiedClass(profile.course_permission_id, profile.school_org_path);

  // پروندهٔ تأیید/قفل‌شده: هرگز اینستنس COMPLETED را cancel/restart نکن
  if (isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
    const lockedId = str(profile.flow_instance_id);
    if (lockedId) {
      // ACTIVE یتیم همان subject را پاک کن تا در مانیتور «در حال انجام» نماند
      await cancelSiblingActiveStaffFlowInstances(
        req,
        staffSubjectIdForProfile(profile),
        lockedId,
        'لغو اینستنس یتیم ACTIVE پس از قفل تأیید منطقه تخصیص نیرو',
      );
      const lockedView = await getInstance(req, lockedId);
      if (lockedView && (isStaffFlowTerminalSuccess(lockedView) || canReuseStaffFlowInstance(lockedView))) {
        return { instanceId: lockedId };
      }
      // لینک شکسته ولی وضعیت قفل — اینستنس جدید نساز
      return { instanceId: lockedId };
    }
    return { instanceId: null };
  }

  const existing = str(profile.flow_instance_id);
  if (existing) {
    const existingView = await getInstance(req, existing);
    // اینستنس COMPLETED موفق را روی پروندهٔ قفل‌شده هرگز detach/restart نکن
    if (isStaffFlowTerminalSuccess(existingView) && isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
      await syncStaffAssignmentFlowMirrorFromView(profile.id, existingView);
      await cancelSiblingActiveStaffFlowInstances(
        req,
        staffSubjectIdForProfile(profile),
        existing,
        'لغو اینستنس یتیم ACTIVE کنار اینستنس تکمیل‌شده تخصیص نیرو',
      );
      return { instanceId: existing };
    }
    // بازنگری پس از تأیید: اینستنس پایان‌یافته را حذف نکن؛ پیوند را قطع کن و اینستنس جدید بساز
    if (isStaffFlowTerminalSuccess(existingView) && !isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
      await query(
        `UPDATE internship.course_staff_assignment_profiles SET
           flow_instance_id = NULL,
           current_node = NULL,
           updated_at = NOW()
         WHERE id = $1`,
        [profile.id],
      );
      return startOrAdoptStaffFlowInstance(req, { ...profile, flow_instance_id: null, current_node: null }, formData);
    }
    if (canReuseStaffFlowInstance(existingView) && !isStaffFlowStaleAutoInstance(existingView)) {
      return { instanceId: existing };
    }
    // برگشتی: روی نود بازگشت/اصلاح بمان — detach نکن (heal در bootstrap)
    if (profile.workflow_status === 'region_returned' && existingView?.instance.status === 'ACTIVE') {
      const node = str(existingView.instance.currentNode);
      if (
        node === 'notify_return_to_school' ||
        node === 'side_effect_region_reject_reopen' ||
        node === 'school_edit_after_return' ||
        RESUBMIT_NODES.has(node)
      ) {
        return { instanceId: existing };
      }
    }
    // در صف منطقه: اینستنس ACTIVE روی region_review را حفظ کن
    if (
      profile.workflow_status === 'submitted_to_region' &&
      existingView?.instance.status === 'ACTIVE' &&
      REGION_REVIEW_NODES.has(str(existingView.instance.currentNode))
    ) {
      return { instanceId: existing };
    }
    await detachStaffFlowInstance(req, profile.id, existing, existingView);
  }

  return startOrAdoptStaffFlowInstance(req, profile, formData);
}

export async function bootstrapStaffAssignmentFlowWorkspace(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
): Promise<{ instanceId: string | null; error?: string; code?: string }> {
  // قفل نهایی: فقط آینه را با اینستنس موجود هم‌تراز کن؛ ویزارد را از نو نران
  if (isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
    const lockedId = str(profile.flow_instance_id);
    if (!lockedId) return { instanceId: null };
    const lockedView = await getInstance(req, lockedId);
    if (lockedView) await syncStaffAssignmentFlowMirrorFromView(profile.id, lockedView);
    return { instanceId: lockedId };
  }

  if (isStaleReturnDecisionOnRegionQueue(profile)) {
    profile = await repairStaleReturnDecisionOnRegionQueue(profile);
  }

  const hadFlowInstance = !!str(profile.flow_instance_id);
  const flowStart = await ensureStaffAssignmentFlowInstance(req, profile, formData);
  if (flowStart.code === 'FLOW_RUNTIME_UNAVAILABLE') return flowStart;
  const instanceId = str(flowStart.instanceId);
  if (!instanceId) {
    return { instanceId: null, error: flowStart.error || 'شروع گردش‌کار ناموفق بود' };
  }

  // پروندهٔ برگشتی: فقط از نود send/اصلاح heal کن — از start دوباره نرو
  if (profile.workflow_status === 'region_returned') {
    const mirrorReturned = staffFormMirror(profile, formData);
    let viewReturned = await getInstance(req, instanceId);
    let nodeReturned = str(viewReturned?.instance.currentNode);
    if (
      shouldForceSchoolEditAfterReturn({
        workflowStatus: profile.workflow_status,
        flowNode: nodeReturned,
      })
    ) {
      viewReturned =
        (await forceStaffFlowInstanceToNode(req, instanceId, 'school_edit_after_return')) ??
        viewReturned;
      nodeReturned = str(viewReturned?.instance.currentNode);
    }
    if (
      nodeReturned === 'notify_return_to_school' ||
      nodeReturned === 'side_effect_region_reject_reopen' ||
      nodeReturned === 'school_edit_after_return' ||
      RESUBMIT_NODES.has(nodeReturned) ||
      FINALIZE_NODES.has(nodeReturned)
    ) {
      viewReturned =
        (await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirrorReturned)) ??
        viewReturned;
      if (STAFF_WIZARD_FORM_NODES.has(str(viewReturned?.instance.currentNode))) {
        viewReturned = await submitStaffWizardDraft(req, instanceId, mirrorReturned);
      }
      await syncStaffAssignmentFlowMirrorFromView(profile.id, viewReturned);
      return { instanceId };
    }
  }

  let view = await pump(req, instanceId);
  view = (await advanceStaffEligibilityGate(req, instanceId)) ?? view;
  let node = str(view?.instance.currentNode);
  if (node === 'end_not_eligible') {
    return { instanceId, error: 'حداقل یک کلاس کلاس‌بندی‌شده برای این دوره تحصیلی لازم است.' };
  }

  const mirror = staffFormMirror(profile, formData);
  // task.sideEffect (مثل compute_hour_cap) در pump عادی پاس‌ترو نیست
  view = (await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror)) ?? view;
  node = str(view?.instance.currentNode);
  if (node === 'end_not_eligible') {
    return { instanceId, error: 'حداقل یک کلاس کلاس‌بندی‌شده برای این دوره تحصیلی لازم است.' };
  }

  if (STAFF_WIZARD_FORM_NODES.has(node)) {
    view = await submitStaffWizardDraft(req, instanceId, mirror);
  }
  await syncStaffAssignmentFlowMirrorFromView(profile.id, view);

  const summary = await computeCourseHourCapSummaryCached(
    req,
    profile.course_permission_id,
    profile.school_org_path,
  );
  await persistHourCapOnProfile(profile.id, summary);

  if (!hadFlowInstance) {
    await appendCourseStaffAssignmentEvent({
      profileId: profile.id,
      action: 'flow_started',
      actorUserId: str(req.user?.id),
      actorRole: 'manager',
      fromStatus: profile.workflow_status,
      toStatus: profile.workflow_status,
      meta: buildWizardEventMeta({
        flowInstanceId: instanceId,
        formData: staffFormMirror(profile, formData),
        flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
        saveMode: 'start',
      }),
    });
  }

  return { instanceId };
}

async function advanceStaffEligibilityGate(
  req: AuthenticatedRequest,
  instanceId: string,
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;
  if (str(view.instance.currentNode) !== 'gate_classification_complete' &&
      str(view.instance.currentNode) !== 'check_classification_complete') {
    return view;
  }
  const adv = await advance(req, instanceId, { action: 'ELIGIBLE' });
  if (!adv.ok) return view;
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

async function submitStaffWizardDraft(
  req: AuthenticatedRequest,
  instanceId: string,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  const view = await submitStaffStep(req, instanceId, 'SAVE_DRAFT', formData);
  return afterWizardDraftSubmit(req, instanceId, view);
}

async function submitStaffStep(
  req: AuthenticatedRequest,
  instanceId: string,
  decision: string,
  formData: Record<string, unknown>,
  userRole?: string,
): Promise<InstanceView | null> {
  const r = await submitForm(req, instanceId, { decision, formData }, userRole);
  if (!r.ok) return await getInstance(req, instanceId);
  return (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
}

export async function runStaffAssignmentSideEffectSubmitHrm(
  profile: CourseStaffAssignmentProfileRow,
  submittedBy: string,
): Promise<void> {
  // مسیر HRM حذف شد — تأیید منطقه همان ثبت نهایی در DB است.
  await finalizeStaffAssignmentRegionApproval({
    profile,
    reviewerUserId: submittedBy,
  });
}

/**
 * اینستنسی که روی finalize گیر کرده (APPROVE قبلی منطقه شکست خورده) را با وضعیت دامنه هم‌تراز می‌کند.
 * مسیر مدیر نباید هرگز تأیید منطقه را اجرا کند.
 */
async function healStuckStaffFinalizeNode(
  req: AuthenticatedRequest,
  instanceId: string,
  profile: CourseStaffAssignmentProfileRow,
): Promise<InstanceView | null | 'stop'> {
  const target = staffStuckFinalizeHealTarget(profile);
  if (!target) return 'stop';
  if (target === 'advance') return advancePastSideEffect(req, instanceId);
  return forceStaffFlowInstanceToNode(req, instanceId, target);
}

async function pumpThroughAutoNodes(
  req: AuthenticatedRequest,
  instanceId: string,
  profileId: string,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
  options?: { regionReviewerUserId?: string },
): Promise<InstanceView | null> {
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  let guard = 0;
  while (view && guard++ < 28) {
    const entry = staffAutoLoopEntry(str(view.instance.currentNode));
    if (entry === 'stop') break;
    if (entry === 'pump') {
      view = (await pump(req, instanceId)) ?? view;
    }
    const node = str(view.instance.currentNode);

    if (
      TERMINAL_NODES.has(node) ||
      REGION_REVIEW_NODES.has(node) ||
      node === 'school_edit_after_return'
    ) {
      break;
    }
    if (!AUTO_NODES.has(node)) break;

    if (node === 'check_supervisors_before_admin' || node === 'gate_supervisors_before_submit') {
      try {
        await assertAllSupervisorsReadyCached(req, profile.course_permission_id, profile.school_org_path);
        const adv = await advance(req, instanceId, { action: 'OK' });
        if (!adv.ok) break;
        view = (await pump(req, instanceId)) ?? (await getInstance(req, instanceId));
      } catch {
        break;
      }
      continue;
    }

    if (node === 'compute_hour_cap' || node === 'side_effect_compute_hour_cap') {
      const summary = await computeCourseHourCapSummaryCached(
        req,
        profile.course_permission_id,
        profile.school_org_path,
      );
      await persistHourCapOnProfile(profile.id, summary);
      view = (await advancePastSideEffect(req, instanceId)) ?? view;
      continue;
    }

    if (FINALIZE_NODES.has(node)) {
      const fresh = (await findProfileById(profileId)) ?? profile;
      const reviewerUserId = str(options?.regionReviewerUserId);
      if (!reviewerUserId) {
        const healed = await healStuckStaffFinalizeNode(req, instanceId, fresh);
        if (healed === 'stop') break;
        view = healed ?? view;
        if (staffFlowNodeLoopAction(node, str(view?.instance.currentNode)) === 'stop') break;
        continue;
      }
      await finalizeStaffAssignmentRegionApproval({
        profile: fresh,
        reviewerUserId,
        regionComment: str(formData.regionComment),
      });
      view = (await advancePastSideEffect(req, instanceId)) ?? view;
      if (staffFlowNodeLoopAction(node, str(view?.instance.currentNode)) === 'stop') break;
      continue;
    }

    if (node === 'notify_region_assigned' || node === 'side_effect_lock_and_queue_region') {
      await query(
        `UPDATE internship.course_staff_assignment_profiles SET
           ${SQL_PROFILE_QUEUE_FOR_REGION_SET},
           updated_at = NOW()
         WHERE id = $1
           AND ${SQL_PROFILE_NOT_FINAL_LOCKED_WHERE}`,
        [profileId],
      );
      // task.send اسپک با :id=subjectId و از Gateway بدون سشن معمولاً fail می‌شود
      let next = await advancePastSideEffect(req, instanceId);
      if (!REGION_REVIEW_NODES.has(str(next?.instance.currentNode))) {
        next = await forceStaffFlowInstanceToNode(req, instanceId, 'region_review');
      }
      view = next ?? view;
      if (staffFlowNodeLoopAction(node, str(view?.instance.currentNode)) === 'stop') break;
      continue;
    }

    if (node === 'notify_return_to_school' || node === 'side_effect_region_reject_reopen') {
      await query(
        `UPDATE internship.course_staff_assignment_profiles SET
           workflow_status = 'region_returned',
           flow_business_state = 'region_returned',
           region_status = 'returned',
           region_decision = 'return',
           updated_at = NOW()
         WHERE id = $1
           AND workflow_status NOT IN ('region_approved', 'submitted_to_hrm', 'hrm_approved_locked')`,
        [profileId],
      );
      // task.send بازگشت هم مثل notify_region معمولاً از Gateway بدون سشن fail می‌شود
      let next = await advancePastSideEffect(req, instanceId);
      if (str(next?.instance.currentNode) !== 'school_edit_after_return') {
        next = await forceStaffFlowInstanceToNode(req, instanceId, 'school_edit_after_return');
      }
      view = next ?? view;
      if (staffFlowNodeLoopAction(node, str(view?.instance.currentNode)) === 'stop') break;
      continue;
    }

    if (node === 'check_classification_complete' || node === 'gate_classification_complete') {
      view = (await advanceStaffEligibilityGate(req, instanceId)) ?? view;
      continue;
    }

    view = (await pump(req, instanceId)) ?? view;
  }

  await syncStaffAssignmentFlowMirrorFromView(profileId, view);
  return view;
}

export async function driveStaffAssignmentDraft(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
  wizardStep: number,
): Promise<InstanceView | null> {
  let instanceId = str(profile.flow_instance_id);
  if (!instanceId) {
    const boot = await bootstrapStaffAssignmentFlowWorkspace(req, profile, formData);
    instanceId = str(boot.instanceId);
    if (!instanceId) return null;
    profile = (await findProfileById(profile.id)) ?? profile;
  }

  let view = await getInstance(req, instanceId);
  if (!view) return null;

  if (!canReuseStaffFlowInstance(view)) {
    const terminal = str(view.instance.currentNode);
    if (TERMINAL_NODES.has(terminal) && !RESUBMIT_NODES.has(terminal)) {
      await syncStaffAssignmentFlowMirrorFromView(profile.id, view);
      return view;
    }
    await detachStaffFlowInstance(req, profile.id, instanceId, view);
    const boot = await bootstrapStaffAssignmentFlowWorkspace(req, profile, formData);
    instanceId = str(boot.instanceId);
    if (!instanceId) return null;
    return driveStaffAssignmentDraft(req, profile, formData, wizardStep);
  }

  const step = Math.max(0, Math.min(2, Number(wizardStep) || 0));
  const mirror = staffFormMirror(profile, formData);

  await pump(req, instanceId);
  view = (await getInstance(req, instanceId)) ?? view;
  let node = str(view.instance.currentNode);

  if (step >= 1 && node === 'step_hour_cap_summary') {
    view = await submitStaffStep(req, instanceId, 'CONTINUE', mirror);
    if (!view) return null;
    view = (await pump(req, instanceId)) ?? view;
    node = str(view.instance.currentNode);
  }

  if (step >= 2 && node === 'step_admin_staff_table') {
    view = await submitStaffStep(req, instanceId, 'CONTINUE', mirror);
    if (!view) return null;
    view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
    if (!view) return null;
    node = str(view.instance.currentNode);
  }

  if (STAFF_WIZARD_FORM_NODES.has(node)) {
    view = await submitStaffWizardDraft(req, instanceId, mirror);
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncStaffAssignmentFlowMirrorFromView(profile.id, view);

  const refreshedProfile = (await findProfileById(profile.id)) ?? profile;
  await appendCourseStaffAssignmentEvent({
    profileId: profile.id,
    action: 'wizard_step_saved',
    actorUserId: str(req.user?.id),
    actorRole: 'manager',
    fromStatus: refreshedProfile.workflow_status,
    toStatus: refreshedProfile.workflow_status,
    meta: buildWizardEventMeta({
      wizardStep: step,
      currentNode: str(view?.instance.currentNode),
      flowInstanceId: instanceId,
      formData: mirror,
      saveMode: 'draft',
      flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
    }),
  });

  return view;
}

export async function driveStaffAssignmentSubmitToRegion(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  formData: Record<string, unknown>,
): Promise<InstanceView | null> {
  // همیشه اینستنس سالم بساز/بازیابی کن (اینستنس گیرکرده روی auto را cancel+restart می‌کند)
  const boot = await bootstrapStaffAssignmentFlowWorkspace(req, profile, formData);
  let instanceId = str(boot.instanceId);
  if (!instanceId) return null;

  const mirror = staffFormMirror(profile, formData);
  let view = await getInstance(req, instanceId);
  if (!view) return null;

  // callback/task.send بازگشتی: اگر از قبل در صف منطقه هستیم، دوباره wizard را نران
  {
    const nodeNow = str(view.instance.currentNode);
    if (REGION_REVIEW_NODES.has(nodeNow) || nodeNow === 'notify_region_assigned') {
      if (nodeNow === 'notify_region_assigned') {
        view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      } else {
        await syncStaffAssignmentFlowMirrorFromView(profile.id, view);
      }
      view = (await getInstance(req, instanceId)) ?? view;
      if (REGION_REVIEW_NODES.has(str(view?.instance.currentNode))) {
        await query(
          `UPDATE internship.course_staff_assignment_profiles SET
             ${SQL_PROFILE_QUEUE_FOR_REGION_SET},
             updated_at = NOW()
           WHERE id = $1
             AND ${SQL_PROFILE_NOT_FINAL_LOCKED_WHERE}`,
          [profile.id],
        );
      }
      return view;
    }
    // پرونده برگشتی گیرکرده روی task.send بازگشت — به فرم اصلاح مدرسه هل بده، بعد RESUBMIT
    if (nodeNow === 'notify_return_to_school' || nodeNow === 'side_effect_region_reject_reopen') {
      view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      view = (await getInstance(req, instanceId)) ?? view;
    }
  }

  if (!canReuseStaffFlowInstance(view)) {
    const terminal = str(view?.instance.currentNode);
    if (terminal === 'region_review' || terminal === 'step_region_review') {
      await syncStaffAssignmentFlowMirrorFromView(profile.id, view);
      return view;
    }
    if (RESUBMIT_NODES.has(terminal) || terminal === 'school_edit_after_return') {
      await detachStaffFlowInstance(req, profile.id, instanceId, view);
      const again = await bootstrapStaffAssignmentFlowWorkspace(req, profile, formData);
      instanceId = str(again.instanceId);
      if (!instanceId) return null;
      view = await getInstance(req, instanceId);
    } else if (TERMINAL_NODES.has(terminal)) {
      if (!isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
        await query(
          `UPDATE internship.course_staff_assignment_profiles SET
             flow_instance_id = NULL,
             current_node = NULL,
             updated_at = NOW()
           WHERE id = $1`,
          [profile.id],
        );
        const again = await bootstrapStaffAssignmentFlowWorkspace(
          req,
          { ...profile, flow_instance_id: null, current_node: null },
          formData,
        );
        instanceId = str(again.instanceId);
        if (!instanceId) return null;
        view = await getInstance(req, instanceId);
      } else {
        await syncStaffAssignmentFlowMirrorFromView(profile.id, view);
        return view;
      }
    }
  }

  let guard = 0;
  while (view && guard++ < 28) {
    const nodeBefore = str(view.instance.currentNode);
    // task.send/sideEffect را با pump خام جلو نبر — اول side-effect دامنه در pumpThroughAutoNodes
    if (
      nodeBefore !== 'notify_region_assigned' &&
      nodeBefore !== 'side_effect_lock_and_queue_region' &&
      nodeBefore !== 'compute_hour_cap' &&
      nodeBefore !== 'side_effect_compute_hour_cap' &&
      nodeBefore !== 'finalize_assignment' &&
      nodeBefore !== 'submit_to_hrm' &&
      nodeBefore !== 'side_effect_submit_hrm' &&
      nodeBefore !== 'notify_return_to_school' &&
      nodeBefore !== 'side_effect_region_reject_reopen'
    ) {
      view = (await pump(req, instanceId)) ?? view;
    }
    const node = str(view.instance.currentNode);

    if (REGION_REVIEW_NODES.has(node)) break;
    if (TERMINAL_NODES.has(node) && node !== 'end_region_rejected') break;

    if (node === 'school_edit_after_return') {
      const r = await submitForm(req, instanceId, { decision: 'RESUBMIT', formData: mirror }, MANAGER_ROLE);
      if (!r.ok) break;
      view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      continue;
    }

    const drive = MANAGER_WIZARD_DRIVE.find((s) => s.node === node);
    if (drive) {
      if (drive.decision === 'SUBMIT') {
        let r = await submitForm(req, instanceId, { decision: 'SUBMIT', formData: mirror }, MANAGER_ROLE);
        if (!r.ok) {
          r = await submitForm(req, instanceId, { decision: 'SUBMIT_TO_REGION', formData: mirror }, MANAGER_ROLE);
        }
        if (!r.ok) break;
        view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      } else {
        view = await submitStaffStep(req, instanceId, drive.decision, mirror);
        if (!view) break;
        if (drive.node === 'step_admin_staff_table') {
          view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
        }
      }
      continue;
    }

    if (AUTO_NODES.has(node)) {
      if (node === 'gate_supervisors_before_submit' || node === 'check_supervisors_before_admin') {
        await assertAllSupervisorsReadyCached(req, profile.course_permission_id, profile.school_org_path);
      }
      if (node === 'side_effect_submit_hrm' || node === 'submit_to_hrm') break;
      view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      continue;
    }

    break;
  }

  view = (await getInstance(req, instanceId)) ?? view;
  await syncStaffAssignmentFlowMirrorFromView(profile.id, view);

  if (REGION_REVIEW_NODES.has(str(view?.instance.currentNode))) {
    await query(
      `UPDATE internship.course_staff_assignment_profiles SET
         ${SQL_PROFILE_QUEUE_FOR_REGION_SET},
         updated_at = NOW()
       WHERE id = $1
         AND ${SQL_PROFILE_NOT_FINAL_LOCKED_WHERE}`,
      [profile.id],
    );

    await appendCourseStaffAssignmentEvent({
      profileId: profile.id,
      action: 'submitted_to_region',
      actorUserId: str(req.user?.id),
      actorRole: 'manager',
      fromStatus: profile.workflow_status,
      toStatus: 'submitted_to_region',
      meta: buildWizardEventMeta({
        wizardStep: 2,
        currentNode: str(view?.instance.currentNode) || 'region_review',
        flowInstanceId: instanceId,
        formData: mirror,
        saveMode: 'submit',
        flowKey: STAFF_ASSIGNMENT_FLOW_KEY,
      }),
    });
  }

  return view;
}

export async function driveStaffAssignmentRegionDecision(
  req: AuthenticatedRequest,
  profile: CourseStaffAssignmentProfileRow,
  decision: 'APPROVE' | 'RETURN' | 'REGION_APPROVE' | 'REGION_REJECT',
  formData: Record<string, unknown>,
  meta: { comment?: string; reviewerUserId: string },
): Promise<InstanceView | null> {
  const instanceId = str(profile.flow_instance_id);
  const approve = decision === 'APPROVE' || decision === 'REGION_APPROVE';
  const flowDecision = approve ? 'APPROVE' : 'RETURN';

  if (!instanceId) {
    // بدون اینستنس فقط دامنه را به‌روز کن
    if (approve) {
      await finalizeStaffAssignmentRegionApproval({
        profile,
        reviewerUserId: str(meta.reviewerUserId),
        regionComment: str(meta.comment),
      });
      await cancelSiblingActiveStaffFlowInstances(
        req,
        staffSubjectIdForProfile(profile),
        '',
        'لغو اینستنس ACTIVE یتیم پس از تأیید منطقه بدون پیوند فلو',
      );
    } else {
      await applyStaffAssignmentRegionReturn({
        profileId: profile.id,
        reviewerUserId: str(meta.reviewerUserId),
        regionComment: str(meta.comment),
        fromStatus: profile.workflow_status,
      });
    }
    return null;
  }

  let view = await getInstance(req, instanceId);
  if (!view) return null;

  await pump(req, instanceId);
  view = await getInstance(req, instanceId);
  let node = str(view?.instance.currentNode);

  const mirror = {
    ...staffFormMirror(profile, formData),
    regionComment: str(meta.comment),
    regionDecision: approve ? 'approve' : 'return',
  };

  const regionPumpOptions = approve ? { regionReviewerUserId: str(meta.reviewerUserId) || 'system' } : undefined;

  // اول فلو را از region_review جلو ببر؛ بعد دامنه را نهایی کن (جلوگیری از detach/restart روی وضعیت ناقص)
  if (REGION_REVIEW_NODES.has(node)) {
    if (approve) {
      // سقف زنده قبل از خروج فلو از region_review؛ وگرنه اینستنس روی finalize گیر می‌کند
      await assertAdminStaffLinesReadyForRegionFinalize(
        profile.course_permission_id,
        profile.school_org_path,
      );
    }
    view = await submitStaffStep(req, instanceId, flowDecision, mirror, REGION_ROLE);
    if (!view) {
      view = await submitStaffStep(
        req,
        instanceId,
        approve ? 'REGION_APPROVE' : 'REGION_REJECT',
        mirror,
        REGION_ROLE,
      );
    }
    if (!view) return null;
    view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror, regionPumpOptions);
    view = (await getInstance(req, instanceId)) ?? view;
  }

  node = str(view?.instance.currentNode);

  if (approve) {
    // اول یتیم‌های ACTIVE را جمع کن (قبل از COMPLETED) تا cancel آن‌ها روی ترتیب مانیتور نبرد
    await cancelSiblingActiveStaffFlowInstances(
      req,
      staffSubjectIdForProfile(profile),
      instanceId,
      'لغو اینستنس تکراری ACTIVE پیش از تأیید نهایی تخصیص نیرو',
    );
    await finalizeStaffAssignmentRegionApproval({
      profile: (await findProfileById(profile.id)) ?? profile,
      reviewerUserId: str(meta.reviewerUserId),
      regionComment: str(meta.comment),
    });
    // اگر هنوز روی finalize گیر کرده، هل بده
    if (FINALIZE_NODES.has(node)) {
      view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror, regionPumpOptions);
      view = (await getInstance(req, instanceId)) ?? view;
    }
    view = (await getInstance(req, instanceId)) ?? view;
    // مثل ثبت محل: اینستنس تأییدشده باید بالای لیست مانیتور بماند
    await touchStaffFlowInstanceUpdatedAt(instanceId);
  } else {
    if (node === 'notify_return_to_school' || node === 'side_effect_region_reject_reopen') {
      view = await pumpThroughAutoNodes(req, instanceId, profile.id, profile, mirror);
      view = (await getInstance(req, instanceId)) ?? view;
    }
    const fresh = (await findProfileById(profile.id)) ?? profile;
    if (fresh.workflow_status !== 'region_returned') {
      await applyStaffAssignmentRegionReturn({
        profileId: profile.id,
        reviewerUserId: str(meta.reviewerUserId),
        regionComment: str(meta.comment),
        fromStatus: profile.workflow_status,
      });
    } else {
      await recordFlowDrivenRegionReturn({
        profileId: profile.id,
        reviewerUserId: str(meta.reviewerUserId),
        regionComment: str(meta.comment),
        fromStatus: profile.workflow_status,
      });
    }
    if (FINALIZE_NODES.has(node)) {
      view = (await forceStaffFlowInstanceToNode(req, instanceId, 'school_edit_after_return')) ?? view;
    }
    await cancelSiblingActiveStaffFlowInstances(
      req,
      staffSubjectIdForProfile(profile),
      instanceId,
      'لغو اینستنس تکراری ACTIVE پس از بازگشت منطقه تخصیص نیرو',
    );
  }

  await syncStaffAssignmentFlowMirrorFromView(profile.id, view);
  return view;
}

export function isStaffAssignmentFlowTerminal(view: InstanceView | null): boolean {
  if (!view) return false;
  return TERMINAL_NODES.has(str(view.instance.currentNode));
}

export async function getStaffAssignmentRegionTasks(
  req: AuthenticatedRequest,
): Promise<
  Array<{
    id: string;
    instanceId: string;
    nodeId: string;
    subjectId: string;
    assignedRole: string | null;
    formKey?: string;
    formData?: Record<string, unknown>;
  }>
> {
  const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://127.0.0.1:4021').replace(
    /\/+$/,
    '',
  );
  const url = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/business/tasks/my-tasks?userRole=${encodeURIComponent(REGION_ROLE)}&flowKey=${encodeURIComponent(STAFF_ASSIGNMENT_FLOW_KEY)}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (req.user?.id) headers['x-user-id'] = req.user.id;
  const activeRole = str(req.headers['x-active-role']) || str(req.user?.activeRole);
  if (activeRole) headers['x-active-role'] = activeRole;
  const roles = str(req.headers['x-user-roles']);
  if (roles) headers['x-user-roles'] = roles;

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return [];
    const json = (await res.json()) as { ok?: boolean; data?: unknown[] };
    if (!json?.ok || !Array.isArray(json.data)) return [];
    return json.data as never[];
  } catch {
    return [];
  }
}
