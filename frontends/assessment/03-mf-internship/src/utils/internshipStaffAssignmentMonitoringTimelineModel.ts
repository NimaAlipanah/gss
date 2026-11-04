import {
  APPROVAL_ENTRY_ACTION_FA,
  type ApprovalLevelStatus,
  type ApprovalRequestStatus,
  type MonitoringApprovalEntry,
  type MonitoringApprovalLevel,
  type MonitoringApprovalRequest,
  type MonitoringApprovalSummary,
} from './internshipMonitoringApprovalModel';
import {
  compareInstantsAsc,
  earliestInstant,
  formatPersianDateTime,
  parseInstantToUtcIso,
  toPersianDigits,
} from './persianDigits';
import { internshipStaffAssignmentStatusFa } from './internshipResetLabels';
import type {
  CourseStaffAssignmentTimelineData,
  CourseStaffAssignmentTimelineEvent,
} from '../api/internship';
import type { InternshipStaffAssignmentMonitoringCaseRow } from '../api/monitoring';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type StaffAssignmentWorkflowSummary = {
  school: string;
  province: string;
  region: string;
  academicYear: string;
  trackingCode: string;
  coursePermissionId: string;
  hourCapTotal: number | null;
  hourCapAllocated: number | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type StaffAssignmentWorkflowDetail = {
  profileId: string;
  flowKey: string;
  status: string;
  currentNode: string | null;
  summary: StaffAssignmentWorkflowSummary;
  events: CourseStaffAssignmentTimelineEvent[];
};

const STAFF_STAGE_DEFS = [
  { role: 'manager', label: 'مدیر هنرستان — تخصیص و ارسال', index: 0 },
  { role: 'region_expert', label: 'کارشناس منطقه — بررسی و تأیید', index: 1 },
] as const;

function normalizeTs(value: string | null | undefined): string | null {
  if (!value) return null;
  return parseInstantToUtcIso(value) ?? value;
}

export function staffAssignmentStatusToRequestStatus(status: string): ApprovalRequestStatus {
  const s = str(status).toLowerCase();
  if (
    s === 'region_approved' ||
    s === 'submitted_to_hrm' ||
    s === 'hrm_approved_locked'
  ) {
    return 'approved';
  }
  if (s === 'region_rejected' || s === 'hrm_rejected') return 'rejected';
  if (s === 'region_returned') return 'returned';
  return 'in_progress';
}

export function staffAssignmentCurrentStageFa(status: string, currentNode?: string | null): string {
  const s = str(status).toLowerCase();
  const node = str(currentNode).toLowerCase();
  if (
    s === 'region_approved' ||
    s === 'submitted_to_hrm' ||
    s === 'hrm_approved_locked' ||
    node === 'end_region_approved'
  ) {
    return 'تأیید و ثبت نهایی';
  }
  if (s === 'region_returned' || node.includes('school_edit') || node.includes('return')) {
    return 'بازگشت برای اصلاح توسط مدیر';
  }
  if (s === 'submitted_to_region' || node === 'region_review') {
    return STAFF_STAGE_DEFS[1].label;
  }
  if (s === 'region_rejected' || s === 'hrm_rejected') {
    return 'رد شده توسط کارشناس منطقه';
  }
  return STAFF_STAGE_DEFS[0].label;
}

function findLatestEvent(
  events: CourseStaffAssignmentTimelineEvent[],
  actions: string[],
): CourseStaffAssignmentTimelineEvent | null {
  const set = new Set(actions.map((a) => a.toLowerCase()));
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (set.has(str(events[i]?.action).toLowerCase())) return events[i]!;
  }
  return null;
}

function actorDisplayName(ev: CourseStaffAssignmentTimelineEvent): string {
  const role = str(ev.actorRole).toUpperCase();
  if (role === 'SCHOOL_MANAGER' || role === 'MANAGER') return 'مدیر هنرستان';
  if (role === 'REGION_EXPERT' || role === 'REGION') return 'کارشناس منطقه';
  if (role === 'SYSTEM' || role === 'SYSTEM_HRM') return 'سامانه';
  return str(ev.actorRole) || 'سامانه';
}

function eventActionToEntryAction(action: string): string {
  const a = str(action).toLowerCase();
  if (a === 'flow_started' || a === 'draft_saved' || a === 'wizard_step_saved' || a === 'admin_draft_saved') {
    return 'created';
  }
  if (a === 'admin_updated' || a === 'admin_updated_while_pending' || a === 'flow_step') return 'save';
  if (a === 'submitted_to_region') return 'submit';
  if (a === 'region_approved' || a === 'submitted_to_hrm' || a === 'hrm_approved' || a === 'hrm_auto_approved') {
    return 'approve';
  }
  if (a === 'region_returned') return 'return';
  if (a === 'region_rejected' || a === 'hrm_rejected') return 'reject';
  return 'submit';
}

function eventStageIndex(action: string): number {
  const a = str(action).toLowerCase();
  if (
    a === 'region_approved' ||
    a === 'region_returned' ||
    a === 'region_rejected' ||
    a === 'submitted_to_hrm' ||
    a === 'hrm_approved' ||
    a === 'hrm_rejected' ||
    a === 'hrm_auto_approved'
  ) {
    return 1;
  }
  return 0;
}

function buildStaffLevels(
  status: string,
  events: CourseStaffAssignmentTimelineEvent[],
): { levels: MonitoringApprovalLevel[]; currentLevel: number } {
  const reqStatus = staffAssignmentStatusToRequestStatus(status);
  const submitEv = findLatestEvent(events, ['submitted_to_region']);
  const regionEv = findLatestEvent(events, [
    'region_approved',
    'region_returned',
    'region_rejected',
    'submitted_to_hrm',
    'hrm_approved',
    'hrm_rejected',
    'hrm_auto_approved',
  ]);

  let managerStatus: ApprovalLevelStatus = 'waiting';
  let regionStatus: ApprovalLevelStatus = 'waiting';

  if (reqStatus === 'approved') {
    managerStatus = 'approved';
    regionStatus = 'approved';
  } else if (reqStatus === 'rejected') {
    managerStatus = submitEv ? 'approved' : 'waiting';
    regionStatus = 'rejected';
  } else if (reqStatus === 'returned') {
    managerStatus = 'returned';
    regionStatus = 'returned';
  } else if (str(status).toLowerCase() === 'submitted_to_region') {
    managerStatus = 'approved';
    regionStatus = 'pending';
  } else if (
    str(status).toLowerCase() === 'admin_draft' ||
    str(status).toLowerCase() === 'eligible' ||
    str(status).toLowerCase() === 'not_started'
  ) {
    managerStatus = 'pending';
    regionStatus = 'waiting';
  } else if (submitEv) {
    managerStatus = 'approved';
    regionStatus = 'pending';
  } else {
    managerStatus = 'pending';
    regionStatus = 'waiting';
  }

  const levels: MonitoringApprovalLevel[] = [
    {
      role: STAFF_STAGE_DEFS[0].role,
      label: STAFF_STAGE_DEFS[0].label,
      status: managerStatus,
      comment: '',
      decidedAt: normalizeTs(submitEv?.createdAt),
      assignedAt: normalizeTs(events[0]?.createdAt ?? null),
    },
    {
      role: STAFF_STAGE_DEFS[1].role,
      label: STAFF_STAGE_DEFS[1].label,
      status: regionStatus,
      comment: str(regionEv?.comment),
      decidedAt: normalizeTs(regionEv?.createdAt),
      assignedAt: normalizeTs(submitEv?.createdAt),
    },
  ];

  let currentLevel = 0;
  if (reqStatus === 'approved' || reqStatus === 'rejected') currentLevel = 1;
  else if (reqStatus === 'returned') currentLevel = 0;
  else if (str(status).toLowerCase() === 'submitted_to_region') currentLevel = 1;

  return { levels, currentLevel };
}

export function buildStaffAssignmentApprovalEntries(
  detail: StaffAssignmentWorkflowDetail,
): MonitoringApprovalEntry[] {
  const events = [...(detail.events || [])].sort((a, b) =>
    compareInstantsAsc(a.createdAt, b.createdAt),
  );

  return events
    .filter((ev) => {
      const a = str(ev.action).toLowerCase();
      // نویز نودهای خودکار فلو را از تایم‌لاین دو مرحله‌ای حذف کن
      if (a === 'flow_step') return false;
      return true;
    })
    .map((ev) => {
      const action = eventActionToEntryAction(ev.action);
      const stageIdx = eventStageIndex(ev.action);
      return {
        id: ev.id,
        action,
        actionLabel: str(ev.actionFa) || APPROVAL_ENTRY_ACTION_FA[action] || ev.action,
        fromLevel: stageIdx,
        toLevel:
          action === 'submit' || action === 'resubmit'
            ? Math.min(stageIdx + 1, 1)
            : action === 'return'
              ? 0
              : stageIdx,
        actorName: actorDisplayName(ev),
        comment: str(ev.comment),
        timestamp: normalizeTs(ev.createdAt),
      };
    });
}

export function buildStaffAssignmentApprovalRequest(
  detail: StaffAssignmentWorkflowDetail,
): MonitoringApprovalRequest {
  const { levels, currentLevel } = buildStaffLevels(detail.status, detail.events);
  return {
    id: detail.profileId,
    levels,
    currentLevel,
    status: staffAssignmentStatusToRequestStatus(detail.status),
    returnTarget: str(detail.status).toLowerCase() === 'region_returned' ? 'creator' : null,
  };
}

export function buildStaffAssignmentApprovalSummary(
  request: MonitoringApprovalRequest,
  detail: StaffAssignmentWorkflowDetail,
  entries: MonitoringApprovalEntry[],
): MonitoringApprovalSummary {
  const latest = entries.length ? entries[entries.length - 1]! : null;
  const currentLevel = request.levels[request.currentLevel] ?? null;
  const school = detail.summary.school || 'آموزشگاه';
  const statusFa = internshipStaffAssignmentStatusFa(detail.status);

  if (request.status === 'approved') {
    return {
      title: 'تخصیص نیرو تأیید و ثبت نهایی شد',
      subtitle: school,
      note: latest?.timestamp
        ? `آخرین اقدام: ${formatPersianDateTime(latest.timestamp)}`
        : statusFa,
      icon: 'verified',
      tone: 'success',
    };
  }
  if (request.status === 'rejected') {
    return {
      title: 'پرونده رد شده است',
      subtitle: school,
      note: str(latest?.comment) || statusFa,
      icon: 'cancel',
      tone: 'error',
    };
  }
  if (request.status === 'returned') {
    return {
      title: 'بازگشت برای اصلاح مدیر',
      subtitle: school,
      note: str(latest?.comment) || 'کارشناس منطقه پرونده را برای اصلاح بازگرداند.',
      icon: 'assignment_return',
      tone: 'warning',
    };
  }
  return {
    title: currentLevel?.label || 'در حال انجام',
    subtitle: school,
    note: statusFa,
    icon: 'fact_check',
    tone: 'info',
  };
}

export function timelineApiToStaffDetail(
  data: CourseStaffAssignmentTimelineData,
  seed?: Partial<InternshipStaffAssignmentMonitoringCaseRow> | null,
): StaffAssignmentWorkflowDetail {
  const summaryRaw = data.summary && typeof data.summary === 'object' ? data.summary : {};
  const num = (v: unknown): number | null => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return {
    profileId: data.profileId,
    flowKey: str(data.flowKey) || 'internship.staff.assignment.v1',
    status: str(data.status) || str(seed?.workflowStatus) || str(seed?.status) || 'not_started',
    currentNode: data.currentNode ?? seed?.currentNode ?? null,
    summary: {
      school: str(summaryRaw.school) || str(seed?.schoolName) || '—',
      province: str(seed?.province) || '—',
      region: str(seed?.region) || '—',
      academicYear: str(summaryRaw.academicYear) || str(seed?.academicYear) || '—',
      trackingCode: str(summaryRaw.trackingCode) || str(seed?.trackingCode) || '',
      coursePermissionId:
        str(summaryRaw.coursePermissionId) || str(seed?.coursePermissionId) || '',
      hourCapTotal: num(summaryRaw.hourCapTotal) ?? (seed ? Number(seed.hourCapTotal) : null),
      hourCapAllocated:
        num(summaryRaw.hourCapAllocated) ?? (seed ? Number(seed.hourCapAllocated) : null),
      createdAt: seed?.createdAt ?? null,
      updatedAt: seed?.updatedAt ?? null,
    },
    events: Array.isArray(data.events) ? data.events : [],
  };
}

export function staffAssignmentProcessStartedAt(
  detail: StaffAssignmentWorkflowDetail | null,
): string | null {
  if (!detail) return null;
  return earliestInstant([
    detail.summary.createdAt,
    ...detail.events.map((e) => e.createdAt),
  ]);
}

export function staffAssignmentHourCapLabel(detail: StaffAssignmentWorkflowDetail): string {
  const total = detail.summary.hourCapTotal;
  const allocated = detail.summary.hourCapAllocated;
  if (total == null && allocated == null) return '—';
  const a = allocated != null ? toPersianDigits(String(Math.round(allocated))) : '—';
  const t = total != null ? toPersianDigits(String(Math.round(total))) : '—';
  return `${a} / ${t}`;
}
