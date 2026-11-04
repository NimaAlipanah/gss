import GradeOutlinedIcon from '@mui/icons-material/GradeOutlined';
import HowToRegOutlinedIcon from '@mui/icons-material/HowToRegOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import type { ClassGradeTimelineData, ClassGradeTimelineEvent } from '../api/internship';
import {
  compareInstantsAsc,
  earliestInstant,
  formatPersianDateTime,
  toPersianDigits,
} from './persianDigits';
function workflowStatusLabelFa(status: string): string {
  const st = str(status || 'not_started');
  const map: Record<string, string> = {
    not_started: 'شروع نشده',
    supervisor_draft: 'پیش\u200cنویس مربی',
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
    workshop_draft: 'پیش\u200cنویس کارشناس',
  };
  return map[st] || st || '—';
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type GradeWorkflowDetail = {
  operationalClassId: string;
  profileId: string | null;
  flowKey: string;
  status: string;
  statusLabel: string;
  currentNode: string | null;
  summary: Record<string, unknown>;
  events: ClassGradeTimelineEvent[];
};

export type GradeTimelineEvent = ClassGradeTimelineEvent & {
  stageIndex: number;
  progressLabel?: string;
};

export const GRADE_PROCESS_STAGES: Array<{
  key: string;
  title: string;
  description: string;
  icon: SvgIconComponent;
  isFinal?: boolean;
}> = [
  {
    key: 'start',
    title: 'شروع فرایند',
    description: 'نقطه شروع ثبت نمره — مربی ناظر، کارشناس کارگاه، یا مدیر',
    icon: HowToRegOutlinedIcon,
  },
  {
    key: 'entry',
    title: 'ثبت نمرات',
    description: 'ذخیره پیش\u200cنویس و ارسال بخش مربوطه',
    icon: GradeOutlinedIcon,
  },
  {
    key: 'manager_review',
    title: 'بررسی مدیر',
    description: 'کارتابل مدیر — بازگشت، باز کردن قفل، یا ویرایش',
    icon: ManageAccountsOutlinedIcon,
  },
  {
    key: 'final',
    title: 'تأیید نهایی',
    description: 'ثبت نهایی نمرات و صدور گواهینامه',
    icon: VerifiedOutlinedIcon,
    isFinal: true,
  },
];

const STAGE_ACTIONS: Record<number, Set<string>> = {
  0: new Set(['flow_started']),
  1: new Set([
    'draft_saved',
    'supervisor_submitted',
    'workshop_expert_submitted',
    'flow_step',
  ]),
  2: new Set([
    'supervisor_unlocked',
    'workshop_unlocked',
    'supervisor_returned',
    'workshop_returned',
  ]),
  3: new Set(['manager_approved', 'certificate_issued']),
};

export function gradeActorRoleFa(role: string): string {
  const r = str(role).toLowerCase();
  if (r === 'supervisor') return 'مربی ناظر';
  if (r === 'workshop_expert') return 'کارشناس کارگاه';
  if (r === 'manager' || r === 'roles.admin' || r === 'school_manager') return 'مدیر هنرستان';
  if (r === 'hq' || r === 'hq_expert' || r === 'apps.internship.roles.hq') return 'کارشناس ستاد';
  if (r === 'apps.internship.roles.app-manager' || r === 'app_manager') return 'مدیر اپ کارورزی';
  if (r === 'system') return 'سامانه';
  return role || '—';
}

function gradeWorkflowNodeLabelFa(node: string): string {
  const n = str(node).toLowerCase();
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
  };
  return map[n] || '';
}

function gradeStatusOrNodeLabelFa(value: string | null | undefined): string {
  const v = str(value);
  if (!v) return '—';
  const statusFa = workflowStatusLabelFa(v);
  if (statusFa !== v) return statusFa;
  const nodeFa = gradeWorkflowNodeLabelFa(v);
  if (nodeFa) return nodeFa;
  return v.replace(/_/g, ' ');
}

export function gradeEventStageIndex(ev: ClassGradeTimelineEvent): number {
  const action = str(ev.action).toLowerCase();
  for (const [idx, actions] of Object.entries(STAGE_ACTIONS)) {
    if (actions.has(action)) return Number(idx);
  }
  if (action.includes('submit')) return 1;
  if (action.includes('return') || action.includes('unlock')) return 2;
  if (action.includes('approve') || action.includes('certificate')) return 3;
  return 1;
}

function gradeProgressLabel(meta?: Record<string, unknown>): string | undefined {
  if (!meta || typeof meta !== 'object') return undefined;
  const complete = meta.studentsCompleteCount;
  const total = meta.studentCount;
  if (typeof complete !== 'number' || typeof total !== 'number') return undefined;
  return `${toPersianDigits(String(complete))} از ${toPersianDigits(String(total))} هنرجو`;
}

export function buildGradeTimelineEvents(detail: GradeWorkflowDetail | null): GradeTimelineEvent[] {
  const events = detail?.events ?? [];
  return [...events]
    .sort((a, b) => compareInstantsAsc(a.createdAt, b.createdAt))
    .map((ev) => ({
      ...ev,
      stageIndex: gradeEventStageIndex(ev),
      progressLabel: gradeProgressLabel(ev.meta),
    }));
}

export function resolveGradeActiveStageIndex(input: {
  status: string;
  currentNode?: string | null;
  events?: ClassGradeTimelineEvent[];
}): number {
  const status = str(input.status).toLowerCase();
  if (status === 'manager_approved') return GRADE_PROCESS_STAGES.length - 1;
  if (
    status === 'pending_manager_review' ||
    status === 'supervisor_submitted' ||
    status === 'both_submitted' ||
    status === 'workshop_submitted'
  ) {
    return 2;
  }
  if (
    status === 'returned_to_supervisor' ||
    status === 'supervisor_returned' ||
    status === 'workshop_returned'
  ) {
    return 1;
  }
  if (status === 'not_started') return 0;
  const startEvent = (input.events ?? []).find((e) => str(e.action).toLowerCase() === 'flow_started');
  if (!startEvent) return 0;
  if (status === 'manager_in_progress') return 1;
  return 1;
}

export function gradeStatusRouteLabel(fromStatus: string | null, toStatus: string | null): string {
  const from = gradeStatusOrNodeLabelFa(fromStatus);
  const to = gradeStatusOrNodeLabelFa(toStatus);
  if (from && to && from !== '—' && to !== '—' && from !== to) return `${from} ← ${to}`;
  return to !== '—' ? to : from;
}

export function gradeProcessStartedAt(events: GradeTimelineEvent[]): string | null {
  const start = events.find((e) => str(e.action).toLowerCase() === 'flow_started');
  return start?.createdAt ?? earliestInstant(events.map((e) => e.createdAt));
}

export function timelineApiToGradeDetail(
  data: ClassGradeTimelineData,
  seed?: Partial<{
    className: string;
    schoolName: string;
    province: string;
    region: string;
    major: string;
    grade: string;
    workflowStatus: string;
    studentCount: number;
    updatedAt: string;
  }> | null,
): GradeWorkflowDetail {
  const summaryRaw = data.summary && typeof data.summary === 'object' ? data.summary : {};
  return {
    operationalClassId: data.operationalClassId,
    profileId: data.profileId,
    flowKey: data.flowKey || 'internship.grade.submission.v1',
    status: data.status || seed?.workflowStatus || 'not_started',
    statusLabel: data.statusLabel || workflowStatusLabelFa(data.status || seed?.workflowStatus || ''),
    currentNode: data.currentNode,
    summary: {
      ...summaryRaw,
      className: summaryRaw.className ?? seed?.className ?? null,
      schoolName: summaryRaw.schoolName ?? seed?.schoolName ?? null,
      major: summaryRaw.majorLabel ?? summaryRaw.major ?? seed?.major ?? null,
      grade: summaryRaw.grade ?? seed?.grade ?? null,
      studentCount: summaryRaw.studentCount ?? seed?.studentCount ?? null,
      province: seed?.province ?? null,
      region: seed?.region ?? null,
      updatedAt: summaryRaw.updatedAt ?? seed?.updatedAt ?? null,
    },
    events: data.events || [],
  };
}

export function gradeEventDetailText(ev: GradeTimelineEvent): string {
  if (str(ev.comment)) return ev.comment;
  if (ev.progressLabel) return `پیشرفت ثبت: ${ev.progressLabel}`;
  const route = gradeStatusRouteLabel(ev.fromStatus, ev.toStatus);
  if (route && route !== '—') return route;
  return 'برای این اقدام توضیحی ثبت نشده است.';
}

export { formatPersianDateTime };
