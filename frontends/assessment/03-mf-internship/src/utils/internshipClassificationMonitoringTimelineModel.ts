import type { SvgIconComponent } from '@mui/icons-material';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import type {
  InternshipMonitoringActionHistoryRow,
  InternshipMonitoringCaseDetail,
  InternshipMonitoringFlowTimelineData,
} from '../api/monitoring';
import { internshipClassificationStatusFa } from './internshipResetLabels';
import { compareInstantsAsc } from './persianDigits';

export type ClassificationProcessStageKey =
  | 'course'
  | 'class'
  | 'supervisor'
  | 'summary'
  | 'complete';

export type ClassificationProcessStage = {
  key: ClassificationProcessStageKey;
  title: string;
  description: string;
  icon: SvgIconComponent;
  nodes: string[];
  isFinal?: boolean;
};

export type ClassificationTimelineEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string | null;
  wizardStep: number | null;
  meta: Record<string, unknown>;
};

export const CLASSIFICATION_PROCESS_STAGES: ClassificationProcessStage[] = [
  {
    key: 'course',
    title: 'انتخاب مجوز',
    description: 'انتخاب مجوز تأییدشده دوره',
    icon: VerifiedOutlinedIcon,
    nodes: ['step_select_course', 'start'],
  },
  {
    key: 'class',
    title: 'ایجاد کلاس و هنرجویان',
    description: 'نام کلاس و فهرست هنرجویان',
    icon: GroupsOutlinedIcon,
    nodes: ['step_create_class'],
  },
  {
    key: 'supervisor',
    title: 'تخصیص مربی ناظر',
    description: 'انتخاب مربی ناظر (و کارشناس کارگاه در صورت نیاز)',
    icon: BadgeOutlinedIcon,
    nodes: ['step_assign_supervisor'],
  },
  {
    key: 'summary',
    title: 'خلاصه و تأیید',
    description: 'بازبینی نهایی قبل از ثبت',
    icon: FactCheckOutlinedIcon,
    nodes: ['step_classification_summary'],
  },
  {
    key: 'complete',
    title: 'تکمیل کلاس‌بندی',
    description: 'هدف نهایی فرایند — کلاس آماده ادامه مسیر',
    icon: FlagOutlinedIcon,
    nodes: [
      'end_classification_complete',
      'end_class_ready_for_staff',
      'classification_complete',
      'side_effect_finalize_class',
      'notify_class_ready_for_staff',
      'ready_for_staff',
    ],
    isFinal: true,
  },
];

const NODE_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  active: 'فعال',
  archived: 'بایگانی',
  course_selected: 'مجوز انتخاب شد',
  class_created: 'کلاس ساخته شد',
  supervisor_assigned: 'مربی تخصیص یافت',
  classification_complete: 'کلاس‌بندی تکمیل شد',
  ready_for_staff: 'آماده تخصیص نیرو',
  end_draft_saved: 'پایان ذخیره پیش‌نویس',
  end_classification_complete: 'پایان تکمیل کلاس‌بندی',
  end_class_ready_for_staff: 'آماده تخصیص نیروی اداری',
  end_cancelled: 'لغو شده',
  step_select_course: 'انتخاب مجوز',
  step_create_class: 'ایجاد کلاس و هنرجویان',
  step_assign_supervisor: 'تخصیص مربی ناظر',
  step_classification_summary: 'خلاصه و تأیید نهایی',
  side_effect_finalize_class: 'نهایی‌سازی کلاس',
  notify_class_ready_for_staff: 'اعلان آمادگی تخصیص نیرو',
  start: 'شروع',
};

const ACTION_FA: Record<string, string> = {
  flow_started: 'شروع گردش‌کار',
  draft_saved: 'ذخیره پیش‌نویس',
  wizard_step_saved: 'ذخیره گام ویزارد',
  classification_complete: 'تکمیل کلاس‌بندی',
  updated: 'به‌روزرسانی کلاس',
  archived: 'بایگانی کلاس',
  submitted: 'ارسال برای ادامه',
  flow_step: 'پیشرفت گردش‌کار',
  rejected: 'لغو فرایند',
  START: 'شروع فرآیند',
  SAVE_DRAFT: 'ذخیره پیش‌نویس',
  CREATE_CLASS: 'ایجاد کلاس',
  ASSIGN_SUPERVISOR: 'تخصیص مربی ناظر',
  FINISH_CLASSIFICATION: 'تکمیل کلاس‌بندی',
  CONTINUE: 'ادامه',
  AUTO_ADVANCE: 'انتقال خودکار',
  ADVANCE: 'انتقال به مرحله بعد',
  CANCEL: 'لغو',
};

const ROLE_FA: Record<string, string> = {
  manager: 'مدیر هنرستان',
  school_manager: 'مدیر هنرستان',
  SCHOOL_MANAGER: 'مدیر هنرستان',
  system: 'سامانه',
  flow: 'سامانه',
  flow_runtime: 'سامانه',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'ستاد',
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function classificationNodeFa(raw: string | null | undefined): string {
  const v = str(raw);
  if (!v) return '';
  return NODE_FA[v] || NODE_FA[v.toLowerCase()] || v;
}

export function classificationActionFa(action: string | null | undefined, actionFa?: string | null): string {
  const a = str(action);
  const fromFa = str(actionFa);
  if (fromFa && !/^[a-z0-9_\-]+$/i.test(fromFa)) return fromFa;
  if (ACTION_FA[a]) return ACTION_FA[a]!;
  if (ACTION_FA[a.toUpperCase()]) return ACTION_FA[a.toUpperCase()]!;
  if (ACTION_FA[a.toLowerCase()]) return ACTION_FA[a.toLowerCase()]!;
  const mapped = classificationNodeFa(a);
  if (mapped && mapped !== a) return mapped;
  return fromFa || a || 'رویداد';
}

export function classificationActorRoleFa(role: string | null | undefined): string {
  const r = str(role);
  if (!r) return 'سامانه';
  return ROLE_FA[r] || ROLE_FA[r.toLowerCase()] || ROLE_FA[r.toUpperCase()] || r;
}

export function classificationStatusRouteLabel(
  fromStatus: string | null | undefined,
  toStatus: string | null | undefined,
): string {
  const from = classificationNodeFa(fromStatus) || str(fromStatus);
  const to = classificationNodeFa(toStatus) || str(toStatus);
  if (!from && !to) return 'تغییر وضعیت ثبت نشده است.';
  return `${from || '—'} ← ${to || '—'}`;
}

function mapFlowAction(action: string): string {
  const a = str(action).toUpperCase().replace(/-/g, '_');
  if (a === 'START') return 'flow_started';
  if (a.includes('SUBMIT')) return 'submitted';
  if (a === 'AUTO_ADVANCE' || a === 'ADVANCE') return 'flow_step';
  if (a === 'CANCEL') return 'rejected';
  if (a === 'SAVE_DRAFT') return 'draft_saved';
  if (a === 'CREATE_CLASS') return 'updated';
  if (a === 'FINISH_CLASSIFICATION') return 'classification_complete';
  if (a === 'ASSIGN_SUPERVISOR') return 'wizard_step_saved';
  return 'flow_step';
}

function asMeta(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function fromActionHistory(rows: InternshipMonitoringActionHistoryRow[]): ClassificationTimelineEvent[] {
  return rows.map((r, idx) => {
    const meta = asMeta(r.meta);
    const wizardStep =
      typeof meta.wizardStep === 'number'
        ? meta.wizardStep
        : typeof r.stage === 'number'
          ? r.stage
          : null;
    return {
      id: `ah-${idx}-${str(r.createdAt)}-${str(r.action)}`,
      action: str(r.action),
      actionFa: classificationActionFa(r.action, r.actionFa),
      actorRole: str(r.actorRole) || 'manager',
      fromStatus: str(meta.fromStatus) || str(meta.fromNode) || null,
      toStatus: str(meta.toStatus) || str(meta.toNode) || null,
      comment: str(r.comment),
      createdAt: r.createdAt,
      wizardStep,
      meta,
    };
  });
}

function fromFlowHistory(
  history: InternshipMonitoringFlowTimelineData['history'],
): ClassificationTimelineEvent[] {
  return (history ?? []).map((h, idx) => {
    const action = mapFlowAction(str(h.action));
    const fromNode = str(h.fromNode);
    const toNode = str(h.toNode);
    const dataMeta = asMeta(h.data);
    return {
      id: str(h.id) || `flow-${idx}`,
      action,
      actionFa: classificationActionFa(action, h.actionFa),
      actorRole: str(h.actorRole) || 'system',
      fromStatus: fromNode || null,
      toStatus: toNode || null,
      comment: str(dataMeta.comment),
      createdAt: h.createdAt ?? null,
      wizardStep: typeof dataMeta.wizardStep === 'number' ? dataMeta.wizardStep : null,
      meta: { fromNode, toNode, flowAction: str(h.action), ...dataMeta },
    };
  });
}

function mergeEvents(
  domain: ClassificationTimelineEvent[],
  flow: ClassificationTimelineEvent[],
): ClassificationTimelineEvent[] {
  if (!flow.length) return domain;
  if (!domain.length) return flow;

  const business = new Set([
    'draft_saved',
    'wizard_step_saved',
    'classification_complete',
    'updated',
    'archived',
  ]);
  const hasBusiness = domain.some((e) => business.has(e.action.toLowerCase()));
  if (hasBusiness) {
    // case-detail از سرور operational_class_events برمی‌گرداند؛ flow-timeline تکراری است.
    return [...domain].sort((a, b) => compareInstantsAsc(a.createdAt, b.createdAt));
  }

  const hasStart = domain.some((e) => e.action.toLowerCase() === 'flow_started');
  return [
    ...domain,
    ...flow.filter((f) => !(hasStart && f.action.toLowerCase() === 'flow_started')),
  ].sort((a, b) => compareInstantsAsc(a.createdAt, b.createdAt));
}

export function buildClassificationTimelineEvents(
  caseDetail: InternshipMonitoringCaseDetail | null,
  flowData: InternshipMonitoringFlowTimelineData | null,
): ClassificationTimelineEvent[] {
  const domain = fromActionHistory(caseDetail?.actionHistory ?? []);
  const flow = fromFlowHistory(flowData?.history ?? []);
  return mergeEvents(domain, flow);
}

function nodeKeyFromLabel(labelOrKey: string): string {
  const v = str(labelOrKey);
  const reverse: Record<string, string> = {
    'پیش‌نویس': 'draft',
    'انتخاب مجوز': 'step_select_course',
    'ایجاد کلاس و هنرجویان': 'step_create_class',
    'تخصیص مربی ناظر': 'step_assign_supervisor',
    'خلاصه و تأیید نهایی': 'step_classification_summary',
    'کلاس‌بندی تکمیل شد': 'classification_complete',
    'پایان تکمیل کلاس‌بندی': 'end_classification_complete',
    'آماده تخصیص نیروی اداری': 'end_class_ready_for_staff',
    'آماده تخصیص نیرو': 'ready_for_staff',
  };
  return reverse[v] || v;
}

export function resolveClassificationActiveStageIndex(input: {
  currentNode?: string | null;
  status?: string | null;
  classificationComplete?: boolean | null;
  flowBusinessState?: string | null;
  wizardStep?: number | null;
}): number {
  if (input.classificationComplete === true || str(input.status).toLowerCase() === 'active') {
    return CLASSIFICATION_PROCESS_STAGES.length - 1;
  }
  const node = str(input.currentNode);
  const business = str(input.flowBusinessState);
  for (let i = 0; i < CLASSIFICATION_PROCESS_STAGES.length; i += 1) {
    if (CLASSIFICATION_PROCESS_STAGES[i]!.nodes.includes(node)) return i;
  }
  if (business === 'classification_complete' || business === 'ready_for_staff') {
    return CLASSIFICATION_PROCESS_STAGES.length - 1;
  }
  if (business === 'supervisor_assigned') return 3;
  if (business === 'class_created') return 2;
  if (business === 'course_selected') return 1;
  if (input.wizardStep != null && Number.isFinite(input.wizardStep)) {
    return Math.max(0, Math.min(3, Math.trunc(input.wizardStep)));
  }
  if (str(input.status).toLowerCase() === 'draft' || business === 'draft') return 0;
  return 0;
}

export function classificationEventStageIndex(ev: ClassificationTimelineEvent): number {
  const action = ev.action.toLowerCase();
  const toNode = str(ev.meta.toNode || ev.meta.currentNode || ev.toStatus);
  const fromNode = str(ev.meta.fromNode || ev.fromStatus);
  const wizardStep = ev.wizardStep;

  if (action === 'classification_complete' || action === 'archived') {
    return CLASSIFICATION_PROCESS_STAGES.length - 1;
  }
  if (action === 'flow_started') return 0;
  if (wizardStep != null && Number.isFinite(wizardStep)) {
    return Math.max(0, Math.min(3, Math.trunc(wizardStep)));
  }
  for (let i = 0; i < CLASSIFICATION_PROCESS_STAGES.length; i += 1) {
    const stage = CLASSIFICATION_PROCESS_STAGES[i]!;
    if (stage.nodes.includes(toNode) || stage.nodes.includes(nodeKeyFromLabel(toNode))) return i;
    if (stage.nodes.includes(fromNode) || stage.nodes.includes(nodeKeyFromLabel(fromNode))) return i;
  }
  if (action === 'draft_saved' || action === 'wizard_step_saved' || action === 'updated') {
    return wizardStep != null ? Math.max(0, Math.min(3, Math.trunc(wizardStep))) : 1;
  }
  return 0;
}

export function classificationCaseStatusFa(status: string | null | undefined): string {
  return internshipClassificationStatusFa(str(status) || 'draft');
}

export function pickClassificationCaseFields(
  caseDetail: InternshipMonitoringCaseDetail | null,
  seed?: Partial<{
    className: string;
    schoolName: string;
    province: string;
    region: string;
    grade: string;
    major: string;
    periodType: string;
    locationScope: string;
    academicYear: string;
    studentCount: number;
    trackingCode: string | null;
    status: string;
    currentNode: string | null;
    flowBusinessState: string | null;
    classificationComplete: boolean;
    coursePermissionId: string;
  }>,
) {
  const fd = caseDetail?.formData ?? {};
  const summary = caseDetail?.summary;
  const studentCountFromFd = Array.isArray(fd.studentIds)
    ? fd.studentIds.length
    : Array.isArray(fd.classifiedStudents)
      ? (fd.classifiedStudents as unknown[]).length
      : null;
  const studentCountFromSummary =
    typeof (summary as { studentCount?: unknown } | undefined)?.studentCount === 'number'
      ? Number((summary as { studentCount: number }).studentCount)
      : null;

  return {
    className:
      str(summary?.caseTitle) ||
      str(fd.className) ||
      str(seed?.className) ||
      '',
    schoolName: str(summary?.schoolName) || str(seed?.schoolName) || '',
    schoolCode: str(summary?.schoolLocalId) || '',
    province: str(summary?.provinceName) || str(seed?.province) || '',
    region: str(summary?.regionName) || str(seed?.region) || '',
    grade: str(summary?.grade) || str(seed?.grade) || '',
    major: str(summary?.major) || str(seed?.major) || '',
    majorGroup: str(summary?.majorBranch) || str(fd.majorGroup) || '',
    academicYear: str(summary?.academicYear) || str(seed?.academicYear) || '',
    periodType: str(caseDetail?.periodType) || str(seed?.periodType) || '',
    locationScope: str(caseDetail?.locationScope) || str(seed?.locationScope) || '',
    trackingCode: str(caseDetail?.trackingCode) || str(seed?.trackingCode) || '',
    status: str(caseDetail?.status) || str(seed?.status) || 'draft',
    currentNode: str(caseDetail?.currentNode) || str(seed?.currentNode) || '',
    flowBusinessState:
      str((summary as { flowBusinessState?: unknown } | undefined)?.flowBusinessState) ||
      str(seed?.flowBusinessState) ||
      '',
    classificationComplete:
      Boolean((summary as { classificationComplete?: unknown } | undefined)?.classificationComplete) ||
      Boolean(seed?.classificationComplete) ||
      Boolean(caseDetail?.issuedAt),
    studentCount: studentCountFromSummary ?? studentCountFromFd ?? seed?.studentCount ?? null,
    supervisorName:
      str(fd.internalMentorName) ||
      str(fd.internalMentorDisplayName) ||
      str(fd.supervisorName) ||
      str((summary as { supervisorName?: unknown } | undefined)?.supervisorName) ||
      '',
    workshopExpertName:
      str(fd.workshopExpertName) ||
      str(fd.workshopExpertDisplayName) ||
      str((summary as { workshopExpertName?: unknown } | undefined)?.workshopExpertName) ||
      '',
    permitNumber:
      str(fd.permitNumber) ||
      str(fd.coursePermitNumber) ||
      str(fd.verifyCode) ||
      str((summary as { permitNumber?: unknown } | undefined)?.permitNumber) ||
      str(caseDetail?.itemId) ||
      str(seed?.coursePermissionId) ||
      '',
    managerName: str(caseDetail?.participants?.managerName) || str(fd.managerName) || '',
    wizardStep:
      typeof fd.wizardStep === 'number'
        ? fd.wizardStep
        : typeof (summary as { wizardStep?: unknown } | undefined)?.wizardStep === 'number'
          ? Number((summary as { wizardStep: number }).wizardStep)
          : null,
  };
}
