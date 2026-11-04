export const STAFF_ASSIGNMENT_FLOW_KEY = 'internship.staff.assignment.v1';
export const STAFF_ASSIGNMENT_SUBJECT_TYPE = 'internship_course_staff_profile';

/** F07 — یک پروفایل تخصیص نیرو به ازای دوره+مدرسه (نه operational class). */
export function staffAssignmentSubjectId(
  coursePermissionId: string,
  schoolOrgPath: string,
): string {
  const course = String(coursePermissionId || '').trim();
  const school = String(schoolOrgPath || '').trim();
  if (!course || !school) return '';
  return `csp:${course}@${school}`;
}

export function parseStaffAssignmentSubjectId(
  subjectId: string,
): { coursePermissionId: string; schoolOrgPath: string } | null {
  const raw = String(subjectId || '').trim();
  if (!raw.startsWith('csp:')) return null;
  const body = raw.slice(4);
  const at = body.lastIndexOf('@');
  if (at <= 0) return null;
  const coursePermissionId = body.slice(0, at).trim();
  const schoolOrgPath = body.slice(at + 1).trim();
  if (!coursePermissionId || !schoolOrgPath) return null;
  return { coursePermissionId, schoolOrgPath };
}

/** وضعیت‌های سطح کلاس — فقط مربی/نیروی همان operational class */
export const CLASS_STAFF_STATUSES = [
  'pending',
  'draft',
  'supervisor_assigned',
  'complete',
] as const;

export type ClassStaffStatus = (typeof CLASS_STAFF_STATUSES)[number];

/** وضعیت‌های F07 — سطح دوره+مدرسه (عوامل اداری، منطقه، HRM) */
export const COURSE_STAFF_WORKFLOW_STATUSES = [
  'not_started',
  'eligible',
  'admin_draft',
  'submitted_to_region',
  'region_approved',
  'region_rejected',
  'region_returned',
  'submitted_to_hrm',
  'hrm_approved_locked',
  'hrm_rejected',
] as const;

export type CourseStaffWorkflowStatus = (typeof COURSE_STAFF_WORKFLOW_STATUSES)[number];

/** وضعیت نهایی پس از تأیید منطقه (بدون ارسال HRM). */
export const STAFF_ASSIGNMENT_APPROVED_STATUS = 'region_approved' as const;

/** وضعیت‌های قفل‌شده برای خروجی ساعت / فرم فقط‌خواندنی (شامل aliasهای قدیمی HRM). */
export const STAFF_ASSIGNMENT_FINAL_LOCKED_STATUSES = [
  STAFF_ASSIGNMENT_APPROVED_STATUS,
  'submitted_to_hrm',
  'hrm_approved_locked',
] as const;

export function isStaffAssignmentFinalLockedStatus(status: string): boolean {
  const s = String(status ?? '').trim();
  return (STAFF_ASSIGNMENT_FINAL_LOCKED_STATUSES as readonly string[]).includes(s);
}

/** کارشناس منطقه APPROVE/RETURN ثبت کرده باشد. */
export function hasStaffAssignmentRegionDecision(profile: {
  region_decision?: string | null;
}): boolean {
  return !!String(profile.region_decision ?? '').trim();
}

/**
 * مدیر هنرستان می‌تواند عوامل/ساعت را ویرایش کند:
 * - پیش از ارسال یا پس از بازگشت منطقه
 * - پس از ارسال و تا قبل از اولین تصمیم منطقه (submitted_to_region + region_decision خالی)
 */
export function canManagerEditStaffAssignmentProfile(profile: {
  workflow_status: string;
  region_decision?: string | null;
}): boolean {
  const st = String(profile.workflow_status ?? '').trim();
  if (isStaffAssignmentFinalLockedStatus(st)) return false;
  if (st === 'submitted_to_hrm' || st === 'hrm_approved_locked') return false;
  if (st === 'submitted_to_region') {
    return !hasStaffAssignmentRegionDecision(profile);
  }
  return true;
}

export type StaffStuckFinalizeHeal = 'advance' | 'school_edit_after_return' | 'region_review' | null;

/**
 * اینستنس روی finalize ولی فراخواننده کارشناس منطقه نیست (ensure/ذخیره مدیر):
 * finalize اجرا نمی‌شود؛ نود فلو با وضعیت پرونده هم‌تراز می‌شود.
 */
export function staffStuckFinalizeHealTarget(profile: {
  workflow_status: string;
  region_status?: string | null;
}): StaffStuckFinalizeHeal {
  const st = String(profile.workflow_status ?? '').trim();
  if (isStaffAssignmentFinalLockedStatus(st) && String(profile.region_status ?? '').trim() === 'approved') {
    return 'advance';
  }
  if (st === 'region_returned') return 'school_edit_after_return';
  if (st === 'submitted_to_region') return 'region_review';
  return null;
}

/**
 * ارسال مجدد بعد از بازگشت، region_decision='return' را روی submitted_to_region جا گذاشته.
 * تأیید منطقه با این ترکیب همیشه conflict می‌دهد.
 */
export function isStaleReturnDecisionOnRegionQueue(profile: {
  workflow_status: string;
  region_decision?: string | null;
}): boolean {
  return (
    String(profile.workflow_status ?? '').trim() === 'submitted_to_region' &&
    String(profile.region_decision ?? '').trim().toLowerCase() === 'return'
  );
}

export type StaleReturnDecisionRepair = 'returned' | 'requeue';

/**
 * submitted_to_region + region_decision=return دو منشأ دارد:
 * - ارسال مجدد مدیر بعد از بازگشت (ارسال جدیدتر از تصمیم) → تصمیم کهنه پاک شود و در صف منطقه بماند
 * - آینهٔ فلو وضعیت را روی بازگشتِ تازه نوشته (تصمیم جدیدتر یا بدون ارسال بعدی) → به region_returned برگردد
 */
export function staleReturnDecisionRepair(input: {
  regionDecidedAt: Date | string | null | undefined;
  lastSubmittedAt: Date | string | null | undefined;
}): StaleReturnDecisionRepair {
  const decided = input.regionDecidedAt ? new Date(input.regionDecidedAt).getTime() : NaN;
  const submitted = input.lastSubmittedAt ? new Date(input.lastSubmittedAt).getTime() : NaN;
  if (Number.isFinite(decided) && Number.isFinite(submitted) && submitted > decided) return 'requeue';
  return 'returned';
}

/**
 * دامنه برگشت خورده ولی فلو هنوز روی بررسی منطقه / ثبت نهایی است.
 * آینه نباید پرونده را به صف برگرداند؛ نود فلو باید به فرم اصلاح برود.
 */
export function shouldForceSchoolEditAfterReturn(input: {
  workflowStatus: string;
  flowNode: string;
}): boolean {
  if (String(input.workflowStatus ?? '').trim() !== 'region_returned') return false;
  const node = String(input.flowNode ?? '').trim();
  return (
    node === 'region_review' ||
    node === 'step_region_review' ||
    node === 'finalize_assignment' ||
    node === 'submit_to_hrm' ||
    node === 'side_effect_submit_hrm'
  );
}

/** آینهٔ فلو نباید وضعیت برگشتی دامنه را با نود region_review به صف برگرداند. */
export function shouldPreserveReturnedDomainAgainstFlowView(input: {
  domainWorkflowStatus: string;
  flowWorkflowStatus: string | null;
}): boolean {
  if (String(input.domainWorkflowStatus ?? '').trim() !== 'region_returned') return false;
  const fromFlow = String(input.flowWorkflowStatus ?? '').trim();
  return fromFlow === 'submitted_to_region' || isStaffAssignmentFinalLockedStatus(fromFlow);
}

const STAFF_FLOW_STABLE_NODES = new Set([
  'region_review',
  'step_region_review',
  'school_edit_after_return',
]);

const STAFF_FINALIZE_FLOW_NODES = new Set([
  'finalize_assignment',
  'submit_to_hrm',
  'side_effect_submit_hrm',
]);

export type StaffAutoLoopEntry = 'stop' | 'pump' | 'finalize';

function isStaffFlowStableNode(node: string): boolean {
  return (
    !node ||
    STAFF_FLOW_STABLE_NODES.has(node) ||
    node.startsWith('end_') ||
    node.startsWith('step_')
  );
}

/**
 * ورود حلقهٔ نودهای خودکار.
 * finalize را pump نکن: advance روی task.sideEffect بدون ثبت دامنه اینستنس را به end می‌برد.
 * نود انسانی/پایانی را هم pump نکن تا برگرداندن نود با دور بعد نجنگد.
 */
export function staffAutoLoopEntry(node: string): StaffAutoLoopEntry {
  const n = String(node ?? '').trim();
  if (STAFF_FINALIZE_FLOW_NODES.has(n)) return 'finalize';
  if (isStaffFlowStableNode(n)) return 'stop';
  return 'pump';
}

/**
 * بعد از heal یا side-effect: اگر نود عوض نشده یا روی فرم انسانی/پایان نشسته، حلقه تمام است.
 * continue فقط وقتی است که هنوز روی نود خودکار دیگری باشیم.
 */
export function staffFlowNodeLoopAction(beforeNode: string, afterNode: string): 'stop' | 'continue' {
  const before = String(beforeNode ?? '').trim();
  const after = String(afterNode ?? '').trim();
  if (!after || after === before) return 'stop';
  if (isStaffFlowStableNode(after)) return 'stop';
  return 'continue';
}
