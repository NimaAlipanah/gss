import { APP_API_BASE, FLOW_RUNTIME_API_BASE } from './config';
import { internshipApiFetch } from './internshipApiFetch';
import { LOCATION_REGISTRATION_FLOW_KEY } from './flowRuntime';

const HQ_BASE = `${APP_API_BASE}/hq`;

export type FlowAvailabilityConfig = {
  useWindow: boolean;
  startAt?: string;
  endAt?: string;
  outsideWindowMessageFa?: string;
};

export type InternshipReviewStageGate = {
  enabled: boolean;
  disabledMessageFa?: string;
  useWindow: boolean;
  startAt?: string;
  endAt?: string;
  outsideWindowMessageFa?: string;
  allowedDecisions?: string[];
};

export const INTERNSHIP_REVIEW_STAGE_KEYS = [
  'schoolManager',
  'regionReview',
  'provinceReview',
  'hqReview',
] as const;

export type InternshipReviewStageKey = (typeof INTERNSHIP_REVIEW_STAGE_KEYS)[number];

export const INTERNSHIP_REVIEW_STAGE_LABELS: Record<InternshipReviewStageKey, string> = {
  schoolManager: 'مدیر هنرستان — ثبت و ارسال مجوز',
  regionReview: 'کارشناس منطقه — کارتابل تایید',
  provinceReview: 'کارشناس استان — کارتابل تایید',
  hqReview: 'کارشناس ستاد — کارتابل تایید (ضمن‌سال)',
};

export const REVIEW_STAGE_DECISIONS = [
  { id: 'APPROVE', label: 'تایید' },
  { id: 'REJECT', label: 'رد' },
  { id: 'RETURN', label: 'بازگشت برای اصلاح' },
  { id: 'CONTINUE', label: 'ادامه / ارسال' },
] as const;

export type StaffAssignmentHourCapParams = {
  insideMultiplier: number;
  outsideMultiplier: number;
  individualCap: number;
  formulaVersion: string;
};

export type PostApprovalGradeRevisionParams = {
  enabled: boolean;
  requireReason: boolean;
  supersedeCertificates: boolean;
  /** فلو مجوز زمان‌بندی — اجازهٔ حذف/ابطال پس از اتمام */
  allowRevoke?: boolean;
};

export type ClassificationEditWhenGradesFinal = 'blocked' | 'meta_only' | 'roster_allowed';
export type ClassificationDeleteMode = 'never' | 'draft_only' | 'before_grades_final';

export type GuestTeacherGeographicScope = 'same_region' | 'same_province' | 'nationwide';
export type GuestTeacherTerritoryListMode = 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list';
export type GuestTeacherTerritoryRule = {
  mode: GuestTeacherTerritoryListMode;
  paths: string[];
};
export type GuestTeacherAddParams = {
  enabled: boolean;
  removalEnabled?: boolean;
  geographicScope: GuestTeacherGeographicScope;
  originExport: GuestTeacherTerritoryRule;
  hostImport: GuestTeacherTerritoryRule;
};

/** ویرایش/حذف کلاس‌بندی پس از تکمیل — تنظیمات فرایند کلاس‌بندی */
export type ClassificationMutationParams = {
  editEnabled: boolean;
  editWhenGradesFinal: ClassificationEditWhenGradesFinal;
  deleteEnabled: boolean;
  deleteMode: ClassificationDeleteMode;
};

export type InternshipFlowRuntimePolicy = {
  availability?: FlowAvailabilityConfig;
  reviewStages?: Partial<Record<InternshipReviewStageKey, InternshipReviewStageGate>>;
  businessParams?: {
    hourCap?: StaffAssignmentHourCapParams;
    postApprovalRevision?: PostApprovalGradeRevisionParams;
    classificationMutation?: ClassificationMutationParams;
    guestTeacherAdd?: GuestTeacherAddParams;
    managerCadreGrant?: {
      enabled: boolean;
      allowEducational: boolean;
      allowAdministrative: boolean;
      removalEnabled?: boolean;
    };
    sidaGradeExport?: {
      enabled: boolean;
      groupTypeId: string;
      schoolScope: 'all' | 'listed';
      schoolLocalIds: string[];
      lockEditingAfterSuccess: boolean;
    };
    guestStudentAdd?: {
      enabled: boolean;
      removalEnabled?: boolean;
      geographicScope?: 'same_region' | 'same_province' | 'nationwide';
      originExport?: {
        mode: 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list';
        paths: string[];
      };
      hostImport?: {
        mode: 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list';
        paths: string[];
      };
    };
  };
  monitoring?: {
    enabled?: boolean;
    tabLabel?: string;
    processKey?: string;
    dataSource?:
      | 'permit_requests'
      | 'location_registrations'
      | 'operational_classes'
      | 'course_staff_assignment_profiles'
      | 'daily_reports';
    lookup?: { kind: 'school_local_id' | 'student_national_id'; label: string; minDigits?: number };
    treeEnabled?: boolean;
  };
};

export type DailyReportsModulePolicy = {
  availability: FlowAvailabilityConfig & {
    startAt: string;
    endAt: string;
    outsideWindowMessageFa: string;
  };
  monitoring: {
    enabled: boolean;
    tabLabel: string;
    processKey: string;
    dataSource: 'daily_reports';
    treeEnabled: boolean;
  };
};

export const DEFAULT_DAILY_REPORTS_POLICY: DailyReportsModulePolicy = {
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت گزارش روزانه وجود ندارد.',
  },
  monitoring: {
    enabled: true,
    tabLabel: 'گزارشات روزانه',
    processKey: 'daily_reports',
    dataSource: 'daily_reports',
    treeEnabled: false,
  },
};

export type CourseSurveyFormPresentation = {
  titleFa: string;
  subtitleFa: string;
  successTitleFa: string;
  successBodyFa: string;
};

export type CourseSurveyModulePolicy = {
  enabled: boolean;
  availability: FlowAvailabilityConfig & {
    startAt: string;
    endAt: string;
    outsideWindowMessageFa: string;
  };
  form: CourseSurveyFormPresentation;
};

export const DEFAULT_COURSE_SURVEY_POLICY: CourseSurveyModulePolicy = {
  enabled: true,
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت نظرسنجی کیفیت دوره وجود ندارد.',
  },
  form: {
    titleFa: 'نظرسنجی کیفیت دوره',
    subtitleFa: 'بازخورد شما برای بهبود کیفیت دوره‌های کارورزی استفاده می‌شود.',
    successTitleFa: 'نظرسنجی ثبت شد',
    successBodyFa:
      'با تشکر از شرکت در نظرسنجی. نظرات شما برای بهبود کیفیت دوره‌ها استفاده می‌شود.',
  },
};

export type InternshipRuntimePoliciesDocument = Record<string, InternshipFlowRuntimePolicy>;

export type InternshipGuideItem = {
  id: string;
  title: string;
  body: string;
  severity?: 'info' | 'warning' | 'success' | 'error';
  enabled: boolean;
  placement: {
    surface: string;
    trigger?: string;
    flowKey?: string;
    formKey?: string;
    sectionId?: string;
    fieldId?: string;
    role?: string;
    route?: string;
  };
};

export type InternshipGuidesDocument = { guides: InternshipGuideItem[] };

export type InternshipBaleMessageTemplatesDocument = {
  templates: Record<string, string>;
  labels?: Record<string, string>;
  variables?: string[];
  shaadNoteFa?: string;
};

export type InternshipLaunchPhasesDocument = {
  currentLaunchPhase: string;
  unlaunchedNavVisibility: 'dimmed' | 'hidden';
  launchDisabledHint: string;
  introductionLetterEnabled: boolean;
  launchedRoutesByPhase: Record<string, Record<string, string[]>>;
  phaseLabels: Record<string, string>;
};

export type PublishedFlowSummary = {
  key: string;
  name: string;
  spec?: unknown;
};

export const INTERNSHIP_PUBLISHED_FLOWS_DOMAIN = 'internship';
export const DEFAULT_FLOW_KEY = 'internship.request.approval.v1';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = url.startsWith(APP_API_BASE)
    ? await internshipApiFetch(url.slice(APP_API_BASE.length), init)
    : await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(json.message || res.statusText || 'خطا در ارتباط با API');
  }
  return (json.data ?? json) as T;
}

export async function fetchInternshipRuntimePolicies(): Promise<InternshipRuntimePoliciesDocument> {
  return fetchJson(`${HQ_BASE}/runtime-policies`);
}

export async function putInternshipRuntimePolicies(
  doc: InternshipRuntimePoliciesDocument,
): Promise<InternshipRuntimePoliciesDocument> {
  return fetchJson(`${HQ_BASE}/runtime-policies`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ policies: doc }),
  });
}

export async function fetchDailyReportsPolicy(): Promise<DailyReportsModulePolicy> {
  return fetchJson(`${HQ_BASE}/daily-reports-policy`);
}

export async function putDailyReportsPolicy(
  doc: DailyReportsModulePolicy,
): Promise<DailyReportsModulePolicy> {
  return fetchJson(`${HQ_BASE}/daily-reports-policy`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: doc }),
  });
}

export async function fetchCourseSurveyPolicy(): Promise<CourseSurveyModulePolicy> {
  return fetchJson(`${HQ_BASE}/course-survey-policy`);
}

export async function putCourseSurveyPolicy(
  doc: CourseSurveyModulePolicy,
): Promise<CourseSurveyModulePolicy> {
  return fetchJson(`${HQ_BASE}/course-survey-policy`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: doc }),
  });
}

export type WorkplaceExperienceDisplayLevel =
  | 'student'
  | 'manager'
  | 'region'
  | 'province'
  | 'hq';

export type WorkplaceExperiencesModulePolicy = {
  enabled: boolean;
  availability: FlowAvailabilityConfig & {
    startAt: string;
    endAt: string;
    outsideWindowMessageFa: string;
  };
  displayLevels: Record<WorkplaceExperienceDisplayLevel, boolean>;
  eligibility: {
    requireApprovedLocation: boolean;
    maxActivePerStudent: number;
    maxActivePerWorkplacePerStudent: number;
  };
  studentWithdraw: {
    enabled: boolean;
    until: 'before_manager_seen' | 'before_review_decision';
    disabledMessageFa: string;
    afterCutoffMessageFa: string;
    useWindow: boolean;
    startAt: string;
    endAt: string;
    outsideWindowMessageFa: string;
  };
  reviewStages: Partial<Record<InternshipReviewStageKey, InternshipReviewStageGate>>;
  form: CourseSurveyFormPresentation;
};

export const DEFAULT_WORKPLACE_EXPERIENCES_POLICY: WorkplaceExperiencesModulePolicy = {
  enabled: true,
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت تجربه برای مراکز کارورزی وجود ندارد.',
  },
  displayLevels: {
    student: true,
    manager: true,
    region: true,
    province: true,
    hq: true,
  },
  eligibility: {
    requireApprovedLocation: true,
    maxActivePerStudent: 5,
    maxActivePerWorkplacePerStudent: 1,
  },
  studentWithdraw: {
    enabled: true,
    until: 'before_manager_seen',
    disabledMessageFa: 'حذف تجربه در حال حاضر مجاز نیست.',
    afterCutoffMessageFa: 'پس از باز شدن این تجربه توسط مدیر یا کارشناس، دیگر قابل حذف نیست.',
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در این بازه امکان حذف تجربه وجود ندارد.',
  },
  reviewStages: {
    schoolManager: {
      enabled: true,
      disabledMessageFa: 'بررسی تجربه توسط مدیر هنرستان غیرفعال است.',
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'خارج از بازهٔ زمانی مجاز برای بررسی تجربه است.',
      allowedDecisions: ['APPROVE', 'REJECT'],
    },
    regionReview: {
      enabled: false,
      disabledMessageFa: 'بررسی تجربه در سطح منطقه غیرفعال است.',
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'خارج از بازهٔ زمانی مجاز برای بررسی تجربه است.',
      allowedDecisions: ['APPROVE', 'REJECT'],
    },
    provinceReview: {
      enabled: false,
      disabledMessageFa: 'بررسی تجربه در سطح استان غیرفعال است.',
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'خارج از بازهٔ زمانی مجاز برای بررسی تجربه است.',
      allowedDecisions: ['APPROVE', 'REJECT'],
    },
    hqReview: {
      enabled: false,
      disabledMessageFa: 'بررسی تجربه در سطح ستاد غیرفعال است.',
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'خارج از بازهٔ زمانی مجاز برای بررسی تجربه است.',
      allowedDecisions: ['APPROVE', 'REJECT'],
    },
  },
  form: {
    titleFa: 'تجربه از مرکز کارورزی',
    subtitleFa: 'تجربهٔ خود را بنویسید؛ پس از تأیید مدیر در صفحهٔ مرکز نمایش داده می‌شود.',
    successTitleFa: 'تجربه ثبت شد',
    successBodyFa: 'پس از بررسی و تأیید مدیر هنرستان، تجربهٔ شما منتشر می‌شود.',
  },
};

export async function fetchWorkplaceExperiencesPolicy(): Promise<WorkplaceExperiencesModulePolicy> {
  return fetchJson(`${HQ_BASE}/workplace-experiences-policy`);
}

export async function putWorkplaceExperiencesPolicy(
  doc: WorkplaceExperiencesModulePolicy,
): Promise<WorkplaceExperiencesModulePolicy> {
  return fetchJson(`${HQ_BASE}/workplace-experiences-policy`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: doc }),
  });
}

let launchConfigInflight: Promise<InternshipLaunchPhasesDocument> | null = null;
let launchConfigCached: { at: number; data: InternshipLaunchPhasesDocument } | null = null;
const LAUNCH_CONFIG_TTL_MS = 120_000;

function applyLaunchConfigToWindow(data: InternshipLaunchPhasesDocument): InternshipLaunchPhasesDocument {
  if (typeof window !== 'undefined') {
    (window as unknown as { __INTERNSHIP_LAUNCH_CONFIG__?: InternshipLaunchPhasesDocument }).__INTERNSHIP_LAUNCH_CONFIG__ =
      data;
    try {
      window.dispatchEvent(new CustomEvent('internship:launch-config-ready'));
    } catch {
      /* noop */
    }
  }
  return data;
}

export async function fetchInternshipLaunchPhases(): Promise<InternshipLaunchPhasesDocument> {
  return fetchJson(`${HQ_BASE}/launch-phases`);
}

export async function putInternshipLaunchPhases(
  doc: InternshipLaunchPhasesDocument,
): Promise<InternshipLaunchPhasesDocument> {
  const data = await fetchJson<InternshipLaunchPhasesDocument>(`${HQ_BASE}/launch-phases`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
  launchConfigCached = { at: Date.now(), data };
  return applyLaunchConfigToWindow(data);
}

export async function fetchInternshipGuides(): Promise<InternshipGuidesDocument> {
  return fetchJson(`${HQ_BASE}/guides`);
}

export async function putInternshipGuides(doc: InternshipGuidesDocument): Promise<InternshipGuidesDocument> {
  return fetchJson(`${HQ_BASE}/guides`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
}

export async function fetchInternshipBaleTemplates(): Promise<InternshipBaleMessageTemplatesDocument> {
  return fetchJson(`${HQ_BASE}/bale-message-templates`);
}

export async function putInternshipBaleTemplates(
  doc: InternshipBaleMessageTemplatesDocument,
): Promise<InternshipBaleMessageTemplatesDocument> {
  return fetchJson(`${HQ_BASE}/bale-message-templates`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(doc),
  });
}

export async function fetchInternshipPublishedFlows(): Promise<PublishedFlowSummary[]> {
  try {
    const data = await fetchJson<PublishedFlowSummary[]>(`${HQ_BASE}/published-flows`);
    return Array.isArray(data) ? data : [];
  } catch {
    const q = new URLSearchParams({ status: 'PUBLISHED', domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN, limit: '50' });
    const raw = await fetchJson<{ data?: PublishedFlowSummary[]; items?: PublishedFlowSummary[] }>(
      `${FLOW_RUNTIME_API_BASE}/api/flowspecs?${q.toString()}`,
    );
    const rows = Array.isArray(raw) ? raw : Array.isArray((raw as { data?: unknown }).data) ? (raw as { data: PublishedFlowSummary[] }).data : [];
    return rows.length
      ? rows
      : [
          { key: DEFAULT_FLOW_KEY, name: 'فرآیند کسب مجوز زمان‌بندی' },
          { key: LOCATION_REGISTRATION_FLOW_KEY, name: 'ثبت محل کارورزی' },
          { key: 'internship.classification.v1', name: 'کلاس‌بندی' },
          { key: 'internship.staff.assignment.v1', name: 'تخصیص نیروی اداری' },
        ];
  }
}

/** تزریق به پروتوتایپ لگاسی قبل از رندر */
export async function bootstrapInternshipLaunchConfig(): Promise<InternshipLaunchPhasesDocument> {
  if (launchConfigCached && Date.now() - launchConfigCached.at < LAUNCH_CONFIG_TTL_MS) {
    return applyLaunchConfigToWindow(launchConfigCached.data);
  }
  if (launchConfigInflight) return launchConfigInflight;

  launchConfigInflight = fetchInternshipLaunchPhases()
    .then((data) => {
      launchConfigCached = { at: Date.now(), data };
      return applyLaunchConfigToWindow(data);
    })
    .finally(() => {
      launchConfigInflight = null;
    });

  return launchConfigInflight;
}
