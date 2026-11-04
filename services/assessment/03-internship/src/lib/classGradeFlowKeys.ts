import {
  isRoleUnlocked,
  supervisorSubmitStatus,
  type ClassGradeProfileRoleView,
  workshopSubmitStatus,
} from './classGradeExtra.js';

export const GRADE_SUBMISSION_FLOW_KEY = 'internship.grade.submission.v1';
export const GRADE_SUBMISSION_SUBJECT_TYPE = 'internship_class_grade_profile';

export function classGradeSubjectId(operationalClassId: string): string {
  const id = String(operationalClassId || '').trim();
  if (!id) return '';
  return `cgp:${id}`;
}

/** وضعیت‌های اصلی فلو مربی ↔ مدیر */
export const CLASS_GRADE_WORKFLOW_STATUSES = [
  'not_started',
  'supervisor_draft',
  'workshop_draft',
  'pending_manager_review',
  'returned_to_supervisor',
  'manager_in_progress',
  'manager_approved',
  'in_progress',
  'supervisor_submitted',
  'workshop_submitted',
  'both_submitted',
  'supervisor_returned',
  'workshop_returned',
] as const;

export type ClassGradeWorkflowStatus = (typeof CLASS_GRADE_WORKFLOW_STATUSES)[number];

export type GradeActorRole = 'supervisor' | 'workshop_expert' | 'manager';

export function isClassGradeFinalLocked(status: string): boolean {
  return String(status || '').trim() === 'manager_approved';
}

export function isPendingManagerReview(profile: ClassGradeProfileRoleView): boolean {
  const st = String(profile.workflow_status || '').trim();
  // ثبت/ویرایش مستقیم مدیر (از جمله بازنگری پس از تأیید نهایی) ≠ کارتابل «بازگشت به مربی»
  if (st === 'manager_in_progress') return false;
  if (st === 'pending_manager_review') return true;
  if (st === 'supervisor_submitted' || st === 'both_submitted') return true;
  return supervisorSubmitStatus(profile) === 'submitted' && st !== 'returned_to_supervisor';
}

export function isReturnedToSupervisor(profile: ClassGradeProfileRoleView): boolean {
  const st = String(profile.workflow_status || '').trim();
  return st === 'returned_to_supervisor' || st === 'supervisor_returned';
}

export function supervisorDraftVisibleToManager(profile: ClassGradeProfileRoleView): boolean {
  if (isReturnedToSupervisor(profile)) return false;
  const st = String(profile.workflow_status || '').trim();
  // پس از تأیید نهایی، انتخاب‌های ثبت‌شده توسط مدیر یا مربی باید قابل مشاهده بمانند.
  if (isClassGradeFinalLocked(st)) return true;
  // پیش‌نویس مربی قبل از ارسال برای مدیر مخفی می‌ماند
  if (st === 'supervisor_draft') return false;
  // ثبت مستقیم / پیش‌نویس مدیر — نمرات باید بعد از reload هم دیده شوند
  if (st === 'manager_in_progress' || st === 'not_started') return true;
  if (supervisorSubmitStatus(profile) === 'submitted' || isPendingManagerReview(profile)) return true;
  if (supervisorSubmitStatus(profile) === 'none' && st === 'in_progress') return true;
  return false;
}

export function workflowStatusLabelFa(status: string): string {
  const st = String(status || 'not_started').trim();
  const map: Record<string, string> = {
    not_started: 'شروع نشده',
    supervisor_draft: 'پیش‌نویس مربی',
    in_progress: 'در حال ثبت',
    pending_manager_review: 'در دست بررسی مدیر',
    returned_to_supervisor: 'بازگشت به مربی',
    manager_in_progress: 'در حال ثبت مدیر',
    manager_approved: 'تأیید نهایی',
    supervisor_submitted: 'در دست بررسی مدیر',
    supervisor_returned: 'بازگشت به مربی',
    workshop_submitted: 'ارسال کارشناس کارگاه',
    both_submitted: 'در دست بررسی مدیر',
    workshop_returned: 'بازگشت بخش کارشناس',
    workshop_draft: 'پیش‌نویس کارشناس',
  };
  return map[st] || st;
}

export function mergeWorkflowAfterSupervisorSubmit(_current: string): ClassGradeWorkflowStatus {
  return 'pending_manager_review';
}

export function mergeWorkflowAfterWorkshopSubmit(current: string): ClassGradeWorkflowStatus {
  const st = String(current || 'not_started').trim();
  if (st === 'pending_manager_review' || st === 'supervisor_submitted' || st === 'both_submitted') {
    return 'both_submitted';
  }
  return 'workshop_submitted';
}

export function workflowAfterSupervisorReturn(): ClassGradeWorkflowStatus {
  return 'returned_to_supervisor';
}

export function workflowAfterWorkshopReturn(): ClassGradeWorkflowStatus {
  return 'workshop_returned';
}

export function isSupervisorSectionLocked(profile: ClassGradeProfileRoleView): boolean {
  if (isClassGradeFinalLocked(profile.workflow_status)) return true;
  if (isRoleUnlocked(profile, 'supervisor')) return false;
  if (isReturnedToSupervisor(profile)) return false;
  return supervisorSubmitStatus(profile) === 'submitted';
}

export function isWorkshopSectionLocked(profile: ClassGradeProfileRoleView): boolean {
  if (isClassGradeFinalLocked(profile.workflow_status)) return true;
  if (isRoleUnlocked(profile, 'workshop')) return false;
  return workshopSubmitStatus(profile) === 'submitted';
}

export function managerKartablStatuses(): string[] {
  return ['pending_manager_review', 'supervisor_submitted', 'both_submitted'];
}

export function gradeWorkflowNodeLabelFa(node: string): string {
  const n = String(node || '').trim().toLowerCase();
  const map: Record<string, string> = {
    route_by_actor: 'مسیریابی بر اساس نقش',
    supervisor_grade_entry: 'ثبت نمره — مربی ناظر',
    workshop_grade_entry: 'ثبت نمره — کارشناس کارگاه',
    route_manager_entry: 'ثبت مستقیم — مدیر',
    manager_review: 'کارتابل بررسی مدیر',
    unlock_supervisor_grades: 'باز کردن ویرایش بخش مربی',
    unlock_workshop_grades: 'باز کردن ویرایش بخش کارگاه',
    supervisor_after_return: 'اصلاح نمرات — مربی ناظر',
    workshop_after_return: 'اصلاح نمرات — کارشناس کارگاه',
    end_manager_approved: 'تأیید نهایی مدیر',
    finalize_grades: 'ثبت نهایی نمرات',
    pump_auto: 'پردازش خودکار',
  };
  return map[n] || '';
}

export function gradeStatusOrNodeLabelFa(value: string | null | undefined): string {
  const v = String(value || '').trim();
  if (!v) return '—';
  const statusFa = workflowStatusLabelFa(v);
  if (statusFa !== v) return statusFa;
  const nodeFa = gradeWorkflowNodeLabelFa(v);
  if (nodeFa) return nodeFa;
  return v.replace(/_/g, ' ');
}

export function gradeActorRoleFa(role: string): string {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'supervisor') return 'مربی ناظر';
  if (r === 'workshop_expert') return 'کارشناس کارگاه';
  if (r === 'manager' || r === 'roles.admin' || r === 'school_manager') return 'مدیر هنرستان';
  if (r === 'hq' || r === 'hq_expert' || r === 'apps.internship.roles.hq') return 'کارشناس ستاد';
  if (r === 'apps.internship.roles.app-manager' || r === 'app_manager') return 'مدیر اپ کارورزی';
  if (r === 'apps.internship.roles.region-expert' || r === 'region_expert') return 'کارشناس منطقه';
  if (r === 'apps.internship.roles.province-expert' || r === 'province_expert') return 'کارشناس استان';
  if (r === 'system') return 'سامانه';
  return role || '—';
}

export function gradeFlowStartedLabelFa(actorRole?: string, entryPath?: string | null): string {
  const role = String(actorRole || '').trim().toLowerCase();
  const path = String(entryPath || '').trim().toLowerCase();
  if (role === 'manager' || path === 'manager_direct_entry' || path === 'manager') {
    return 'شروع ثبت نمره توسط مدیر هنرستان';
  }
  if (role === 'workshop_expert' || path === 'workshop_grade_entry' || path === 'workshop') {
    return 'شروع ثبت نمره توسط کارشناس کارگاه';
  }
  if (role === 'supervisor' || path === 'supervisor_grade_entry' || path === 'supervisor') {
    return 'شروع ثبت نمره توسط مربی ناظر';
  }
  return 'شروع گردش\u200cکار ثبت نمره';
}

export function gradeEventActionLabelFa(
  action: string,
  actorRole?: string,
  meta?: Record<string, unknown> | null,
): string {
  const a = String(action || '').trim();
  if (a === 'flow_started') {
    const entryPath =
      meta && typeof meta.entryPath === 'string'
        ? meta.entryPath
        : meta &&
            typeof meta.formSnapshot === 'object' &&
            meta.formSnapshot &&
            typeof (meta.formSnapshot as Record<string, unknown>).entryPath === 'string'
          ? String((meta.formSnapshot as Record<string, unknown>).entryPath)
          : null;
    return gradeFlowStartedLabelFa(actorRole, entryPath);
  }
  const map: Record<string, string> = {
    draft_saved: 'ذخیره پیش\u200cنویس',
    flow_started: 'شروع گردش\u200cکار ثبت نمره',
    flow_step: 'پیشرفت گردش\u200cکار',
    supervisor_submitted: 'ارسال نمرات مربی ناظر',
    workshop_expert_submitted: 'ارسال نمرات کارشناس کارگاه',
    supervisor_unlocked: 'باز کردن قفل بخش مربی',
    workshop_unlocked: 'باز کردن قفل بخش کارگاه',
    supervisor_returned: 'بازگشت نمرات به مربی',
    workshop_returned: 'بازگشت نمرات به کارشناس',
    manager_approved: 'تأیید و ثبت نهایی',
    sida_exported: 'ارسال نمرات به سیدا',
    certificate_issued: 'صدور گواهینامه',
    hq_soft_reset: 'بازنشانی نرم توسط ستاد',
    hq_hard_reset: 'بازنشانی کامل توسط ستاد',
    rejected: 'لغو / رد فرایند',
  };
  if (map[a]) return map[a]!;
  const normalized = a.toLowerCase().replace(/-/g, '_');
  if (map[normalized]) return map[normalized]!;
  if (normalized.includes('submit')) return 'ارسال برای بررسی';
  if (normalized.includes('approve')) return 'تأیید مرحله';
  if (normalized.includes('return')) return 'بازگشت برای اصلاح';
  if (normalized.includes('unlock')) return 'باز کردن قفل ویرایش';
  if (normalized.includes('reset')) return 'بازنشانی فرایند';
  return 'ثبت اقدام';
}
