import {
  APPROVAL_ENTRY_ACTION_FA,
  APPROVAL_LEVEL_STATUS_FA,
  type ApprovalLevelStatus,
  type ApprovalRequestStatus,
  type MonitoringApprovalEntry,
  type MonitoringApprovalLevel,
  type MonitoringApprovalRequest,
  type MonitoringApprovalSummary,
  formatMonitoringDisplayValue,
} from './internshipMonitoringApprovalModel';
import {
  compareInstantsAsc,
  earliestInstant,
  formatPersianDateTime,
  parseInstantToUtcIso,
  toPersianDigits,
} from './persianDigits';
import { locationRegistrationStatusFa } from '../api/monitoring';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type LocationWorkflowSummary = {
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  orgName: string;
  orgType: string;
  orgTypeFa: string;
  activityField: string;
  assignedByManager: boolean;
  approvalCode: string;
  trackingCode: string;
  createdAt: string | null;
  updatedAt: string | null;
  managerDecisionAt: string | null;
};

export type LocationWorkflowEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId?: string | null;
  actorRole: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  comment: string;
  createdAt: string | null;
};

export type LocationWorkflowDetail = {
  registrationId: string;
  flowKey: string;
  status: string;
  summary: LocationWorkflowSummary;
  events: LocationWorkflowEvent[];
};

const LOCATION_STAGE_DEFS = [
  { role: 'student', label: 'هنرجو — ثبت و ارسال درخواست', index: 0 },
  { role: 'manager', label: 'مدیر مدرسه — بررسی و تعیین تکلیف', index: 1 },
] as const;

function normalizeTs(value: string | null | undefined): string | null {
  if (!value) return null;
  return parseInstantToUtcIso(value) ?? value;
}

function locationStatusToRequestStatus(status: string): ApprovalRequestStatus {
  const s = str(status).toLowerCase();
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  if (s === 'returned') return 'returned';
  return 'in_progress';
}

function actorDisplayName(ev: LocationWorkflowEvent, summary: LocationWorkflowSummary): string {
  const role = str(ev.actorRole).toLowerCase();
  if (role === 'student') return summary.studentName ? `هنرجو (${summary.studentName})` : 'هنرجو';
  if (role === 'manager') return summary.assignedByManager ? 'مدیر مدرسه (تعیین محل)' : 'مدیر مدرسه';
  if (role) return role;
  return 'سیستم';
}

function eventActionToEntryAction(action: string): string {
  const a = str(action).toLowerCase();
  if (a === 'flow_started' || a === 'draft_saved') return 'created';
  if (a === 'flow_step') return 'save';
  if (a === 'submitted' || a === 'manager_assigned') return 'submit';
  if (a === 'resubmitted') return 'resubmit';
  if (a === 'approved') return 'approve';
  if (a === 'returned') return 'return';
  if (a === 'rejected') return 'reject';
  return 'submit';
}

function eventStageIndex(action: string): number {
  const a = str(action).toLowerCase();
  if (a === 'submitted' || a === 'resubmitted' || a === 'draft_saved' || a === 'manager_assigned' || a === 'flow_started' || a === 'flow_step') return 0;
  return 1;
}

function findLatestEvent(events: LocationWorkflowEvent[], actions: string[]): LocationWorkflowEvent | null {
  const set = new Set(actions.map((a) => a.toLowerCase()));
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (set.has(str(events[i]?.action).toLowerCase())) return events[i]!;
  }
  return null;
}

function buildLocationLevels(
  status: string,
  events: LocationWorkflowEvent[],
  summary: LocationWorkflowSummary,
): { levels: MonitoringApprovalLevel[]; currentLevel: number } {
  const reqStatus = locationStatusToRequestStatus(status);
  const submitEv = findLatestEvent(events, ['submitted', 'resubmitted', 'manager_assigned']);
  const managerEv = findLatestEvent(events, ['approved', 'returned', 'rejected']);

  let studentStatus: ApprovalLevelStatus = 'waiting';
  let managerStatus: ApprovalLevelStatus = 'waiting';

  if (reqStatus === 'approved') {
    studentStatus = 'approved';
    managerStatus = 'approved';
  } else if (reqStatus === 'rejected') {
    studentStatus = submitEv ? 'approved' : 'waiting';
    managerStatus = 'rejected';
  } else if (reqStatus === 'returned') {
    studentStatus = 'returned';
    managerStatus = 'returned';
  } else if (str(status).toLowerCase() === 'submitted') {
    studentStatus = submitEv ? 'approved' : 'pending';
    managerStatus = 'pending';
  } else if (str(status).toLowerCase() === 'draft') {
    studentStatus = 'pending';
    managerStatus = 'waiting';
  } else if (submitEv) {
    studentStatus = 'approved';
    managerStatus = 'pending';
  }

  const levels: MonitoringApprovalLevel[] = [
    {
      role: LOCATION_STAGE_DEFS[0].role,
      label: LOCATION_STAGE_DEFS[0].label,
      status: studentStatus,
      comment: '',
      decidedAt: normalizeTs(submitEv?.createdAt),
      assignedAt: normalizeTs(summary.createdAt),
    },
    {
      role: LOCATION_STAGE_DEFS[1].role,
      label: LOCATION_STAGE_DEFS[1].label,
      status: managerStatus,
      comment: str(managerEv?.comment),
      decidedAt: normalizeTs(managerEv?.createdAt ?? summary.managerDecisionAt),
      assignedAt: normalizeTs(submitEv?.createdAt ?? summary.createdAt),
    },
  ];

  let currentLevel = 0;
  if (reqStatus === 'approved' || reqStatus === 'rejected') currentLevel = 1;
  else if (reqStatus === 'returned') currentLevel = 0;
  else if (str(status).toLowerCase() === 'submitted') currentLevel = 1;

  return { levels, currentLevel };
}

export function buildLocationApprovalEntries(
  detail: LocationWorkflowDetail,
): MonitoringApprovalEntry[] {
  const events = [...(detail.events || [])].sort((a, b) =>
    compareInstantsAsc(a.createdAt, b.createdAt),
  );

  return events
    .filter((ev) => {
      const a = str(ev.action).toLowerCase();
      if (a === 'flow_step') return str(detail.status).toLowerCase() === 'draft';
      return true;
    })
    .map((ev) => {
      const action = eventActionToEntryAction(ev.action);
      const stageIdx = eventStageIndex(ev.action);
      return {
        id: ev.id,
        action,
        actionLabel: str(ev.actionFa) || APPROVAL_ENTRY_ACTION_FA[action] || ev.action,
        fromLevel: action === 'return' || action === 'reject' || action === 'approve' ? stageIdx : stageIdx,
        toLevel:
          action === 'submit' || action === 'resubmit'
            ? stageIdx + 1
            : action === 'return'
              ? 0
              : stageIdx,
        actorName: actorDisplayName(ev, detail.summary),
        comment: str(ev.comment),
        timestamp: normalizeTs(ev.createdAt),
      };
    });
}

export function buildLocationApprovalRequest(detail: LocationWorkflowDetail): MonitoringApprovalRequest {
  const { levels, currentLevel } = buildLocationLevels(detail.status, detail.events, detail.summary);
  return {
    id: detail.registrationId,
    levels,
    currentLevel,
    status: locationStatusToRequestStatus(detail.status),
    returnTarget: detail.status === 'returned' ? 'creator' : null,
  };
}

export function buildLocationApprovalSummary(
  request: MonitoringApprovalRequest,
  detail: LocationWorkflowDetail,
  entries: MonitoringApprovalEntry[],
): MonitoringApprovalSummary {
  const latest = entries.length ? entries[entries.length - 1]! : null;
  const currentLevel = request.levels[request.currentLevel] ?? null;
  const summary = detail.summary;

  if (request.status === 'approved') {
    return {
      title: 'محل کارورزی تایید نهایی شده است',
      subtitle: 'همه مراحل بررسی با موفقیت طی شده‌اند.',
      note: summary.managerDecisionAt
        ? `تاریخ تایید: ${formatPersianDateTime(summary.managerDecisionAt)}`
        : summary.trackingCode
          ? `کد پیگیری: ${formatMonitoringDisplayValue(summary.trackingCode)}`
          : 'تاییدیه نهایی در همین پرونده ثبت شده است.',
      icon: 'verified',
      tone: 'success',
    };
  }
  if (request.status === 'rejected') {
    return {
      title: 'درخواست ثبت محل رد شده است',
      subtitle: 'فرایند بررسی در مرحله مدیر مدرسه متوقف شده است.',
      note: latest?.comment || 'برای مشاهده علت رد، تاریخچه گردش کار را بررسی کنید.',
      icon: 'cancel',
      tone: 'error',
    };
  }
  if (request.status === 'returned') {
    return {
      title: 'درخواست برای اصلاح به هنرجو برگشت داده شده است',
      subtitle: 'هنرجو باید اطلاعات محل کارورزی را اصلاح و مجدداً ارسال کند.',
      note: latest?.comment || str(detail.summary.trackingCode ? '' : '') || 'توضیح بازگشت در تاریخچه ثبت شده است.',
      icon: 'assignment_return',
      tone: 'warning',
    };
  }
  if (str(detail.status).toLowerCase() === 'draft') {
    return {
      title: 'پیش‌نویس ثبت محل کارورزی',
      subtitle: 'هنرجو فرایند را آغاز کرده و در حال تکمیل اطلاعات است.',
      note: latest?.actorName
        ? `آخرین اقدام: ${latest.actorName}`
        : 'پس از ارسال نهایی، درخواست وارد کارتابل مدیر می‌شود.',
      icon: 'fact_check',
      tone: 'info',
    };
  }
  return {
    title: 'درخواست در حال بررسی است',
    subtitle: currentLevel
      ? `اکنون در کارتابل ${currentLevel.label} قرار دارد.`
      : 'درخواست در جریان بررسی است.',
    note: latest?.actorName
      ? `آخرین اقدام توسط ${latest.actorName} ثبت شده است.`
      : 'به محض ثبت اقدام جدید، گردش کار به‌روزرسانی می‌شود.',
    icon: 'fact_check',
    tone: 'info',
  };
}

export function locationCurrentStageFa(status: string, assignedByManager: boolean): string {
  const s = str(status).toLowerCase();
  if (s === 'approved') return assignedByManager ? 'تایید — تعیین محل توسط مدیر' : 'تایید محل کارورزی';
  if (s === 'rejected') return 'رد درخواست';
  if (s === 'returned') return 'اصلاح توسط هنرجو';
  if (s === 'submitted') return 'بررسی توسط مدیر مدرسه';
  return locationRegistrationStatusFa(status);
}

export { APPROVAL_LEVEL_STATUS_FA, APPROVAL_ENTRY_ACTION_FA, formatMonitoringDisplayValue, toPersianDigits };
