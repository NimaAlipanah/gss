/**
 * ویرایش/حذف پس از اتمام فرایند مجوز (per-item).
 * وسط اجرای فلو این دکمه‌ها مجاز نیستند؛ فقط پس از پایان موفق.
 */
import { query } from '../db/index.js';
import type { PermissionItem } from './workflow.js';
import { isDirectSubmittedTimingItem } from './timingDirectIssueFinalize.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import { isSchoolAdminStaffScope } from './courseStaffHourCap.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolvePostApprovalTimingPermitRevisionParams,
} from './internshipRuntimePolicies.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export const POST_COMPLETION_REASON_REQUIRED_FA = 'علت این درخواست الزامی است.';

export const POST_COMPLETION_NOT_COMPLETED_FA =
  'فقط پس از اتمام فرایند مجوز می‌توانید درخواست ویرایش یا حذف بدهید. تا وقتی فرایند در حال اجرا است، مسیر عادی فلو را ادامه دهید.';

export const POST_COMPLETION_EDIT_BLOCKED_CLASSIFICATION_FA =
  'ویرایش این مجوز ممکن نیست؛ برای این مجوز کلاس‌بندی تأییدشده ثبت شده است. ابتدا وضعیت کلاس‌ها را تعیین‌تکلیف کنید.';

export const POST_COMPLETION_EDIT_BLOCKED_HOURS_FA =
  'ویرایش این مجوز ممکن نیست؛ برای این مجوز تخصیص ساعت/عوامل اداری ثبت شده است.';

export const POST_COMPLETION_EDIT_BLOCKED_GRADES_FA =
  'ویرایش این مجوز ممکن نیست؛ برای کلاس‌های وابسته ثبت نمره شروع یا نهایی شده است.';

export const POST_COMPLETION_DELETE_BLOCKED_GRADES_FINAL_FA =
  'حذف این مجوز ممکن نیست؛ نمرات حداقل یک کلاس وابسته تأیید نهایی شده است. برای این حالت فقط مسیر ستاد/پشتیبانی مجاز است.';

export const POST_COMPLETION_DELETE_NEEDS_CASCADE_CONFIRM_FA =
  'با حذف این مجوز، کلاس‌بندی و وابستگی‌های مرتبط با آن نیز حذف می‌شوند. برای ادامه، تأیید صریح لازم است.';

export const POST_COMPLETION_EDIT_GUIDANCE_OK_FA =
  'ویرایش پس از اتمام مجاز است. با تأیید، مجوز برای اصلاح باز می‌شود و پس از ارسال مجدد دوباره مسیر بررسی/کارتابل را طی می‌کند. تا پیش از تأیید نهایی مجدد، از این مجوز برای کلاس‌بندی جدید استفاده نکنید.';

export const POST_COMPLETION_DELETE_GUIDANCE_SIMPLE_FA =
  'حذف این مجوز وابستگی کلاسی ندارد و مجوز ابطال می‌شود. شماره/سابقه برای ممیزی حفظ می‌شود.';

export const POST_COMPLETION_DELETE_GUIDANCE_CASCADE_FA =
  'برای این مجوز کلاس‌بندی ثبت شده است. در صورت حذف، کلاس‌های مرتبط (و تخصیص‌های وابستهٔ قابل حذف) نیز حذف می‌شوند و مجوز ابطال می‌گردد.';

export const POST_COMPLETION_DISABLED_BY_POLICY_FA =
  'ویرایش پس از اتمام فرایند توسط ستاد غیرفعال شده است.';

export const POST_COMPLETION_REVOKE_DISABLED_BY_POLICY_FA =
  'حذف پس از اتمام فرایند توسط ستاد غیرفعال شده است.';

export type PermitItemLifecycle =
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'revoked'
  | 'draft';

export type PermitItemClassDependency = {
  id: string;
  status: string;
  classificationComplete: boolean;
  className: string;
};

export type PermitItemDependencySnapshot = {
  coursePermissionId: string;
  classes: PermitItemClassDependency[];
  draftClassCount: number;
  confirmedClassCount: number;
  hasHourAllocation: boolean;
  hasGradeActivity: boolean;
  hasGradesFinalized: boolean;
  gradeFinalClassCount: number;
};

export type PostCompletionActionCapability = {
  allowed: boolean;
  code?: string;
  message: string;
  requiresCascadeConfirm?: boolean;
};

export type PostCompletionActionsDto = {
  lifecycle: PermitItemLifecycle;
  coursePermissionId: string;
  policy: {
    enabled: boolean;
    requireReason: boolean;
    allowRevoke: boolean;
  };
  canRequestRevision: PostCompletionActionCapability;
  canRevoke: PostCompletionActionCapability;
  dependencySummary: {
    draftClassCount: number;
    confirmedClassCount: number;
    hasHourAllocation: boolean;
    hasGradeActivity: boolean;
    hasGradesFinalized: boolean;
    classNames: string[];
  };
  guidance: {
    edit: string;
    revoke: string;
  };
};

export function coursePermissionIdFor(caseId: string, itemId: string): string {
  return `${str(caseId)}:${str(itemId)}`;
}

export function itemWorkflowState(item: PermissionItem | Record<string, unknown> | null | undefined): string {
  if (!item || typeof item !== 'object') return '';
  const top = str((item as { state?: unknown }).state);
  const wf = (item as { workflow?: { state?: unknown } }).workflow;
  const wfState = str(wf?.state);
  if (
    top === 'approved_final' ||
    top === 'issued' ||
    top === 'registered' ||
    top === 'rejected_at_any_stage' ||
    top === 'cancelled_by_manager' ||
    top === 'revoked'
  ) {
    return top;
  }
  return wfState || top;
}

export function isPermitItemTerminalSuccess(
  item: PermissionItem | Record<string, unknown>,
  permitRequestStatus?: string | null,
): boolean {
  const state = itemWorkflowState(item);
  if (state === 'approved_final' || state === 'issued' || state === 'registered') return true;
  const pr = str(permitRequestStatus).toUpperCase();
  if (pr === 'ISSUED' || pr === 'NO_PERMIT_REQUIRED') return true;
  if (isDirectSubmittedTimingItem(item)) return true;
  const locked = Boolean((item as { isLocked?: unknown }).isLocked);
  const permitNumber = str((item as { permitNumber?: unknown }).permitNumber);
  return locked && Boolean(permitNumber);
}

export function resolvePermitItemLifecycle(
  item: PermissionItem | Record<string, unknown>,
  permitRequestStatus?: string | null,
): PermitItemLifecycle {
  const state = itemWorkflowState(item);
  const pr = str(permitRequestStatus).toUpperCase();
  if (state === 'cancelled_by_manager' || state === 'revoked' || pr === 'REVOKED' || pr === 'CANCELLED') {
    return 'revoked';
  }
  if (state === 'rejected_at_any_stage' || pr === 'REJECTED') return 'rejected';
  if (isPermitItemTerminalSuccess(item, permitRequestStatus)) return 'completed';
  if (state === 'draft_stage_1' || str((item as { submitMode?: unknown }).submitMode) === 'draft') {
    if (!str((item as { flowInstanceId?: unknown }).flowInstanceId) && !pr) return 'draft';
  }
  return 'in_progress';
}

export function summarizeDependencies(classes: PermitItemClassDependency[]): {
  draftClassCount: number;
  confirmedClassCount: number;
} {
  let draftClassCount = 0;
  let confirmedClassCount = 0;
  for (const row of classes) {
    if (row.classificationComplete) confirmedClassCount += 1;
    else draftClassCount += 1;
  }
  return { draftClassCount, confirmedClassCount };
}

/** ارزیابی خالص قابلیت‌ها — بدون I/O */
export function evaluatePostCompletionActions(input: {
  lifecycle: PermitItemLifecycle;
  deps: PermitItemDependencySnapshot;
  policy?: {
    enabled?: boolean;
    requireReason?: boolean;
    allowRevoke?: boolean;
  } | null;
}): PostCompletionActionsDto {
  const { lifecycle, deps } = input;
  const policy = {
    enabled: input.policy?.enabled === true,
    requireReason: input.policy?.requireReason !== false,
    allowRevoke: input.policy?.allowRevoke === true,
  };
  const classNames = deps.classes.map((c) => c.className).filter(Boolean);

  const base: PostCompletionActionsDto = {
    lifecycle,
    coursePermissionId: deps.coursePermissionId,
    policy,
    canRequestRevision: {
      allowed: false,
      code: 'NOT_COMPLETED',
      message: POST_COMPLETION_NOT_COMPLETED_FA,
    },
    canRevoke: {
      allowed: false,
      code: 'NOT_COMPLETED',
      message: POST_COMPLETION_NOT_COMPLETED_FA,
    },
    dependencySummary: {
      draftClassCount: deps.draftClassCount,
      confirmedClassCount: deps.confirmedClassCount,
      hasHourAllocation: deps.hasHourAllocation,
      hasGradeActivity: deps.hasGradeActivity,
      hasGradesFinalized: deps.hasGradesFinalized,
      classNames,
    },
    guidance: {
      edit: POST_COMPLETION_NOT_COMPLETED_FA,
      revoke: POST_COMPLETION_NOT_COMPLETED_FA,
    },
  };

  if (lifecycle === 'revoked' || lifecycle === 'rejected') {
    base.canRequestRevision = {
      allowed: false,
      code: 'TERMINAL_ARCHIVED',
      message: 'این مجوز در وضعیت آرشیو/ردشده است و قابل ویرایش یا حذف مجدد نیست.',
    };
    base.canRevoke = { ...base.canRequestRevision };
    base.guidance.edit = base.canRequestRevision.message;
    base.guidance.revoke = base.canRequestRevision.message;
    return base;
  }

  if (lifecycle !== 'completed') {
    return base;
  }

  if (!policy.enabled) {
    base.canRequestRevision = {
      allowed: false,
      code: 'DISABLED_BY_POLICY',
      message: POST_COMPLETION_DISABLED_BY_POLICY_FA,
    };
    base.guidance.edit = POST_COMPLETION_DISABLED_BY_POLICY_FA;
  } else if (deps.hasGradesFinalized || deps.hasGradeActivity) {
    base.canRequestRevision = {
      allowed: false,
      code: 'BLOCKED_GRADES',
      message: POST_COMPLETION_EDIT_BLOCKED_GRADES_FA,
    };
  } else if (deps.hasHourAllocation) {
    base.canRequestRevision = {
      allowed: false,
      code: 'BLOCKED_HOURS',
      message: POST_COMPLETION_EDIT_BLOCKED_HOURS_FA,
    };
  } else if (deps.confirmedClassCount > 0) {
    base.canRequestRevision = {
      allowed: false,
      code: 'BLOCKED_CLASSIFICATION',
      message: POST_COMPLETION_EDIT_BLOCKED_CLASSIFICATION_FA,
    };
  } else {
    base.canRequestRevision = {
      allowed: true,
      message: POST_COMPLETION_EDIT_GUIDANCE_OK_FA,
    };
  }

  if (!policy.allowRevoke) {
    base.canRevoke = {
      allowed: false,
      code: 'DISABLED_BY_POLICY',
      message: POST_COMPLETION_REVOKE_DISABLED_BY_POLICY_FA,
    };
    base.guidance.revoke = POST_COMPLETION_REVOKE_DISABLED_BY_POLICY_FA;
  } else if (deps.hasGradesFinalized) {
    base.canRevoke = {
      allowed: false,
      code: 'BLOCKED_GRADES_FINAL',
      message: POST_COMPLETION_DELETE_BLOCKED_GRADES_FINAL_FA,
    };
    base.guidance.revoke = POST_COMPLETION_DELETE_BLOCKED_GRADES_FINAL_FA;
  } else if (deps.confirmedClassCount > 0 || deps.draftClassCount > 0) {
    base.canRevoke = {
      allowed: true,
      code: 'REQUIRES_CASCADE_CONFIRM',
      message: POST_COMPLETION_DELETE_NEEDS_CASCADE_CONFIRM_FA,
      requiresCascadeConfirm: true,
    };
    base.guidance.revoke = POST_COMPLETION_DELETE_GUIDANCE_CASCADE_FA;
  } else {
    base.canRevoke = {
      allowed: true,
      message: POST_COMPLETION_DELETE_GUIDANCE_SIMPLE_FA,
      requiresCascadeConfirm: false,
    };
    base.guidance.revoke = POST_COMPLETION_DELETE_GUIDANCE_SIMPLE_FA;
  }

  base.guidance.edit = base.canRequestRevision.allowed
    ? POST_COMPLETION_EDIT_GUIDANCE_OK_FA
    : base.canRequestRevision.message;

  return base;
}

export async function loadPermitItemDependencies(
  caseId: string,
  itemId: string,
): Promise<PermitItemDependencySnapshot> {
  const cid = str(caseId);
  const iid = str(itemId);
  const coursePermissionId = coursePermissionIdFor(cid, iid);

  const classRes = await query<{
    id: string;
    status: string;
    classification_complete: boolean;
    class_name: string;
  }>(
    `SELECT id::text AS id,
            COALESCE(status, '') AS status,
            COALESCE(classification_complete, false) AS classification_complete,
            COALESCE(NULLIF(BTRIM(class_name), ''), 'بدون نام') AS class_name
     FROM internship.operational_classes
     WHERE status NOT IN ('archived', 'deleted')
       AND (
         course_permission_id = $1
         OR (timing_permission_id = $2 AND permission_item_id = $3)
       )
     ORDER BY classification_complete DESC, updated_at DESC NULLS LAST`,
    [coursePermissionId, cid, iid],
  );

  const classes: PermitItemClassDependency[] = classRes.rows.map((row) => ({
    id: row.id,
    status: str(row.status).toLowerCase(),
    classificationComplete: row.classification_complete === true,
    className: str(row.class_name) || 'بدون نام',
  }));
  const { draftClassCount, confirmedClassCount } = summarizeDependencies(classes);
  const classIds = classes.map((c) => c.id);

  let hasGradesFinalized = false;
  let hasGradeActivity = false;
  let gradeFinalClassCount = 0;

  if (classIds.length) {
    const gradeRes = await query<{
      operational_class_id: string;
      workflow_status: string;
      students_complete_count: number;
      manager_decision: string;
    }>(
      `SELECT operational_class_id::text AS operational_class_id,
              COALESCE(workflow_status, 'not_started') AS workflow_status,
              COALESCE(students_complete_count, 0)::int AS students_complete_count,
              COALESCE(manager_decision, 'none') AS manager_decision
       FROM internship.class_grade_profiles
       WHERE operational_class_id = ANY($1::uuid[])`,
      [classIds],
    );
    for (const row of gradeRes.rows) {
      const st = str(row.workflow_status);
      if (isClassGradeFinalLocked(st)) {
        hasGradesFinalized = true;
        gradeFinalClassCount += 1;
      }
      if (
        st &&
        st !== 'not_started' &&
        (row.students_complete_count > 0 ||
          str(row.manager_decision) !== 'none' ||
          st !== 'not_started')
      ) {
        if (st !== 'not_started' || row.students_complete_count > 0 || str(row.manager_decision) !== 'none') {
          hasGradeActivity = true;
        }
      }
    }
  }

  let hasHourAllocation = false;
  if (!isSchoolAdminStaffScope(coursePermissionId)) {
    const hoursRes = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c
       FROM internship.course_admin_staff_assignments
       WHERE course_permission_id = $1
         AND status = 'active'
         AND COALESCE(allocated_hours, 0) > 0`,
      [coursePermissionId],
    );
    if ((hoursRes.rows[0]?.c ?? 0) > 0) hasHourAllocation = true;

    if (!hasHourAllocation) {
      const profileRes = await query<{ c: number }>(
        `SELECT COUNT(*)::int AS c
         FROM internship.course_staff_assignment_profiles
         WHERE course_permission_id = $1
           AND COALESCE(hour_cap_allocated, 0) > 0`,
        [coursePermissionId],
      );
      if ((profileRes.rows[0]?.c ?? 0) > 0) hasHourAllocation = true;
    }
  }

  return {
    coursePermissionId,
    classes,
    draftClassCount,
    confirmedClassCount,
    hasHourAllocation,
    hasGradeActivity,
    hasGradesFinalized,
    gradeFinalClassCount,
  };
}

export async function loadPermitRequestStatus(
  caseId: string,
  itemId: string,
): Promise<string | null> {
  const r = await query<{ status: string }>(
    `SELECT status
     FROM internship.permit_requests
     WHERE case_id = $1::uuid AND item_id = $2
     ORDER BY updated_at DESC NULLS LAST
     LIMIT 1`,
    [str(caseId), str(itemId)],
  );
  return r.rows[0]?.status ? str(r.rows[0].status) : null;
}

export async function buildPostCompletionActionsForItem(
  caseId: string,
  item: PermissionItem,
): Promise<PostCompletionActionsDto> {
  const itemId = str(item.id);
  const [permitStatus, deps, policy] = await Promise.all([
    loadPermitRequestStatus(caseId, itemId),
    loadPermitItemDependencies(caseId, itemId),
    loadTimingPermitPostCompletionPolicy(),
  ]);
  const lifecycle = resolvePermitItemLifecycle(item, permitStatus);
  return evaluatePostCompletionActions({ lifecycle, deps, policy });
}

async function loadTimingPermitPostCompletionPolicy(): Promise<{
  enabled: boolean;
  requireReason: boolean;
  allowRevoke: boolean;
}> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolvePostApprovalTimingPermitRevisionParams(
      mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data),
    );
  } catch {
    return {
      enabled: false,
      requireReason: true,
      allowRevoke: false,
    };
  }
}

export function requireNonEmptyReason(
  reason: unknown,
  requireReason = true,
): { ok: true; reason: string } | { ok: false; message: string } {
  const text = str(reason);
  if (!requireReason) return { ok: true, reason: text.slice(0, 1000) };
  if (text.length < 3) {
    return { ok: false, message: POST_COMPLETION_REASON_REQUIRED_FA };
  }
  return { ok: true, reason: text.slice(0, 1000) };
}
