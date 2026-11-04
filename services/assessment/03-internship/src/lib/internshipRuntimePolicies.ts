/**
 * سیاست‌های زمان اجرای کارورزی (ستاد) — ذخیره در internship.app_config.
 */
import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';
import { INTERNSHIP_PUBLISHED_FLOW_KEYS } from './internshipPublishedFlowKeys.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';
import { CLASSIFICATION_FLOW_KEY } from './classificationFlowKeys.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import { GRADE_SUBMISSION_FLOW_KEY } from './classGradeFlowKeys.js';
import {
  DEFAULT_GUEST_TEACHER_ADD,
  normalizeGuestTeacherAddParams,
  type GuestTeacherAddParams,
} from './guestTeacherTerritoryPolicy.js';
import {
  DEFAULT_GUEST_STUDENT_ADD,
  normalizeGuestStudentAddParams,
  type GuestStudentAddParams,
} from './guestStudentTerritoryPolicy.js';

export type {
  GuestTeacherAddParams,
  GuestTeacherGeographicScope,
  GuestTeacherTerritoryListMode,
  GuestTeacherTerritoryRule,
} from './guestTeacherTerritoryPolicy.js';
export type {
  GuestStudentAddParams,
  GuestStudentGeographicScope,
  GuestStudentTerritoryListMode,
  GuestStudentTerritoryRule,
} from './guestStudentTerritoryPolicy.js';

export { DEFAULT_GUEST_TEACHER_ADD, normalizeGuestTeacherAddParams } from './guestTeacherTerritoryPolicy.js';
export { DEFAULT_GUEST_STUDENT_ADD, normalizeGuestStudentAddParams } from './guestStudentTerritoryPolicy.js';

/** افزودن دستی نیروی انسانی — پیش‌فرض بسته تا ستاد در تنظیمات زمان اجرا باز کند */
export type ManagerCadreGrantParams = {
  enabled: boolean;
  allowEducational: boolean;
  allowAdministrative: boolean;
  /** حذف نیروی دستی از فهرست همین هنرستان — مستقل از افزودن */
  removalEnabled: boolean;
};

export const DEFAULT_MANAGER_CADRE_GRANT: ManagerCadreGrantParams = {
  enabled: false,
  allowEducational: true,
  allowAdministrative: true,
  removalEnabled: false,
};

export function normalizeManagerCadreGrantParams(
  raw: unknown,
  fallback: ManagerCadreGrantParams = DEFAULT_MANAGER_CADRE_GRANT,
): ManagerCadreGrantParams {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : fallback.enabled,
    allowEducational:
      typeof o.allowEducational === 'boolean' ? o.allowEducational : fallback.allowEducational,
    allowAdministrative:
      typeof o.allowAdministrative === 'boolean' ? o.allowAdministrative : fallback.allowAdministrative,
    removalEnabled: typeof o.removalEnabled === 'boolean' ? o.removalEnabled : fallback.removalEnabled,
  };
}

export function isManagerCadreGrantOpen(params: ManagerCadreGrantParams): boolean {
  return params.enabled === true && (params.allowEducational === true || params.allowAdministrative === true);
}

export { INTERNSHIP_FLOW_KEY };

export const INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY = 'hq_internship_runtime_policies';

export const INTERNSHIP_PUBLISHED_FLOWS_DOMAIN = 'internship';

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

export type InternshipReviewStages = Partial<Record<InternshipReviewStageKey, InternshipReviewStageGate>>;

/** پارامترهای بیزینسی قابل تنظیم ستاد برای تخصیص اداری */
export type StaffAssignmentHourCapParams = {
  insideMultiplier: number;
  outsideMultiplier: number;
  individualCap: number;
  formulaVersion: string;
};

export const DEFAULT_STAFF_HOUR_CAP: StaffAssignmentHourCapParams = {
  insideMultiplier: 0.9,
  outsideMultiplier: 1.15,
  individualCap: 146,
  formulaVersion: 'students_inside_x0.9_outside_x1.15',
};

/** تنظیمات ویرایش پس از تأیید نهایی نمرات (ستاد) */
export type PostApprovalGradeRevisionParams = {
  /** اگر false باشد مدیر نمی‌تواند پس از تأیید نهایی درخواست ویرایش بدهد */
  enabled: boolean;
  /** علت درخواست الزامی است */
  requireReason: boolean;
  /**
   * با بازنگری، گواهی‌های صادرشده برای همین پروفایل حذف می‌شوند تا پس از تأیید مجدد
   * با snapshot_version جدید صادر شوند. اسنپ‌شات‌های قبلی دست‌نخورده می‌مانند.
   */
  supersedeCertificates: boolean;
  /**
   * برای فلو مجوز زمان‌بندی: اجازهٔ حذف/ابطال پس از اتمام.
   * برای نمره/محل نادیده گرفته می‌شود.
   */
  allowRevoke?: boolean;
};

export const DEFAULT_POST_APPROVAL_GRADE_REVISION: PostApprovalGradeRevisionParams = {
  enabled: false,
  requireReason: true,
  supersedeCertificates: true,
};

/**
 * ویرایش/حذف کلاس‌بندی پس از تکمیل — قابل تنظیم در تنظیمات فرایند کلاس‌بندی.
 * رفتار پیش‌فرض با پیاده‌سازی فعلی هم‌خوان است.
 */
export type ClassificationEditWhenGradesFinal =
  | 'blocked'
  | 'meta_only'
  | 'roster_allowed';

export type ClassificationDeleteMode =
  | 'never'
  | 'draft_only'
  | 'before_grades_final';

export type ClassificationMutationParams = {
  /** ویرایش کلاس تکمیل‌شده (بدون روشن‌کردن دوبارهٔ فلو) */
  editEnabled: boolean;
  /**
   * وقتی نمرهٔ کلاس تأیید نهایی شده:
   * - blocked: هیچ ویرایشی
   * - meta_only: فقط نام / هنرآموز
   * - roster_allowed: هنرجو هم مجاز؛ تارگت نمره باطل می‌شود
   */
  editWhenGradesFinal: ClassificationEditWhenGradesFinal;
  /** حذف کلاس (پیش‌نویس سخت / تکمیل‌شده soft) */
  deleteEnabled: boolean;
  /**
   * - never: بدون حذف
   * - draft_only: فقط پیش‌نویس
   * - before_grades_final: پیش‌نویس + کلاس تکمیل‌شده تا قبل تأیید نهایی نمره
   */
  deleteMode: ClassificationDeleteMode;
};

export const DEFAULT_CLASSIFICATION_MUTATION: ClassificationMutationParams = {
  editEnabled: true,
  editWhenGradesFinal: 'roster_allowed',
  deleteEnabled: true,
  deleteMode: 'before_grades_final',
};

function normalizeEditWhenGradesFinal(raw: unknown): ClassificationEditWhenGradesFinal {
  const v = String(raw ?? '').trim();
  if (v === 'blocked' || v === 'meta_only' || v === 'roster_allowed') return v;
  return DEFAULT_CLASSIFICATION_MUTATION.editWhenGradesFinal;
}

function normalizeDeleteMode(raw: unknown): ClassificationDeleteMode {
  const v = String(raw ?? '').trim();
  if (v === 'never' || v === 'draft_only' || v === 'before_grades_final') return v;
  return DEFAULT_CLASSIFICATION_MUTATION.deleteMode;
}

export function normalizeClassificationMutationParams(
  raw: unknown,
  fallback: ClassificationMutationParams = DEFAULT_CLASSIFICATION_MUTATION,
): ClassificationMutationParams {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    editEnabled: typeof o.editEnabled === 'boolean' ? o.editEnabled : fallback.editEnabled,
    editWhenGradesFinal: normalizeEditWhenGradesFinal(
      o.editWhenGradesFinal ?? fallback.editWhenGradesFinal,
    ),
    deleteEnabled: typeof o.deleteEnabled === 'boolean' ? o.deleteEnabled : fallback.deleteEnabled,
    deleteMode: normalizeDeleteMode(o.deleteMode ?? fallback.deleteMode),
  };
}

/** تنظیمات ویرایش/حذف پس از اتمام مجوز زمان‌بندی */
export type PostApprovalTimingPermitRevisionParams = {
  enabled: boolean;
  requireReason: boolean;
  allowRevoke: boolean;
};

export const DEFAULT_POST_APPROVAL_TIMING_PERMIT_REVISION: PostApprovalTimingPermitRevisionParams = {
  enabled: false,
  requireReason: true,
  allowRevoke: false,
};

/** ارسال نمرهٔ تأییدشده به سیدا — تنظیمات فرایند نمره */
export type SidaGradeExportSchoolScope = 'all' | 'listed';

export type SidaGradeExportParams = {
  /** اگر false باشد دکمه و API ارسال بسته است */
  enabled: boolean;
  /** GroupTypeId سیدا */
  groupTypeId: string;
  /** all = همهٔ هنرستان‌ها؛ listed = فقط کدهای محلی فهرست */
  schoolScope: SidaGradeExportSchoolScope;
  schoolLocalIds: string[];
  /** پس از ثبت موفق همهٔ هنرجویان، ویرایش نمره قفل می‌شود */
  lockEditingAfterSuccess: boolean;
};

export const DEFAULT_SIDA_GRADE_EXPORT: SidaGradeExportParams = {
  enabled: false,
  groupTypeId: '1',
  schoolScope: 'all',
  schoolLocalIds: [],
  lockEditingAfterSuccess: true,
};

export function normalizeSidaGradeExportParams(
  raw: unknown,
  fallback: SidaGradeExportParams = DEFAULT_SIDA_GRADE_EXPORT,
): SidaGradeExportParams {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const scope = o.schoolScope === 'listed' ? 'listed' : o.schoolScope === 'all' ? 'all' : fallback.schoolScope;
  const ids = Array.isArray(o.schoolLocalIds) ? o.schoolLocalIds : fallback.schoolLocalIds;
  const schoolLocalIds = [...new Set(ids.map((id) => String(id ?? '').trim()).filter((id) => /^\d+$/.test(id)))];
  const groupRaw = String(o.groupTypeId ?? fallback.groupTypeId ?? '1').trim();
  const groupTypeId = /^\d+$/.test(groupRaw) ? groupRaw : fallback.groupTypeId || '1';
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : fallback.enabled,
    groupTypeId,
    schoolScope: scope,
    schoolLocalIds,
    lockEditingAfterSuccess:
      typeof o.lockEditingAfterSuccess === 'boolean'
        ? o.lockEditingAfterSuccess
        : fallback.lockEditingAfterSuccess,
  };
}

export type InternshipFlowBusinessParams = {
  hourCap?: StaffAssignmentHourCapParams;
  postApprovalRevision?: PostApprovalGradeRevisionParams;
  classificationMutation?: ClassificationMutationParams;
  /** افزودن هنرآموز مهمان — فقط فلو کلاس‌بندی */
  guestTeacherAdd?: GuestTeacherAddParams;
  /** افزودن دستی نیروی انسانی — شخص در HRM هست ولی در فهرست مدرسه دیده نمی‌شود */
  managerCadreGrant?: ManagerCadreGrantParams;
  /** افزودن هنرجوی مهمان — فقط فلو ثبت محل */
  guestStudentAdd?: GuestStudentAddParams;
  /** ارسال نمره به سیدا — فقط فلو نمره */
  sidaGradeExport?: SidaGradeExportParams;
};

export type InternshipFlowRuntimePolicy = {
  availability?: FlowAvailabilityConfig;
  reviewStages?: InternshipReviewStages;
  businessParams?: InternshipFlowBusinessParams;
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
    lookup?: {
      kind: 'school_local_id' | 'student_national_id';
      label: string;
      minDigits?: number;
    };
    treeEnabled?: boolean;
  };
};

export type InternshipRuntimePoliciesDocument = Record<string, InternshipFlowRuntimePolicy>;

const DEFAULT_REVIEW_GATE: InternshipReviewStageGate = {
  enabled: true,
  disabledMessageFa: '',
  useWindow: false,
  startAt: '',
  endAt: '',
  outsideWindowMessageFa: '',
};

function mergeReviewGate(base: InternshipReviewStageGate, patch: unknown): InternshipReviewStageGate {
  if (!patch || typeof patch !== 'object') return base;
  const p = patch as Record<string, unknown>;
  let allowedDecisions = base.allowedDecisions;
  if ('allowedDecisions' in p) {
    if (Array.isArray(p.allowedDecisions)) {
      allowedDecisions =
        p.allowedDecisions.length > 0
          ? (p.allowedDecisions as unknown[])
              .map((x) => String(x ?? '').trim().toUpperCase())
              .filter(Boolean)
          : [];
    } else {
      allowedDecisions = undefined;
    }
  }
  return {
    enabled: typeof p.enabled === 'boolean' ? p.enabled : base.enabled,
    disabledMessageFa:
      typeof p.disabledMessageFa === 'string' ? p.disabledMessageFa : base.disabledMessageFa ?? '',
    useWindow: typeof p.useWindow === 'boolean' ? p.useWindow : base.useWindow,
    startAt: typeof p.startAt === 'string' ? p.startAt : base.startAt ?? '',
    endAt: typeof p.endAt === 'string' ? p.endAt : base.endAt ?? '',
    outsideWindowMessageFa:
      typeof p.outsideWindowMessageFa === 'string'
        ? p.outsideWindowMessageFa
        : base.outsideWindowMessageFa ?? '',
    allowedDecisions,
  };
}

export const DEFAULT_INTERNSHIP_FLOW_POLICY: InternshipFlowRuntimePolicy = {
  availability: {
    useWindow: false,
    startAt: '',
    endAt: '',
    outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
  },
  reviewStages: {
    schoolManager: { ...DEFAULT_REVIEW_GATE },
    regionReview: { ...DEFAULT_REVIEW_GATE },
    provinceReview: { ...DEFAULT_REVIEW_GATE },
    hqReview: { ...DEFAULT_REVIEW_GATE },
  },
};

function deepMergeSingle(
  base: InternshipFlowRuntimePolicy,
  patch: unknown,
): InternshipFlowRuntimePolicy {
  if (!patch || typeof patch !== 'object') return base;
  const p = patch as Record<string, unknown>;
  const out: InternshipFlowRuntimePolicy = JSON.parse(JSON.stringify(base)) as InternshipFlowRuntimePolicy;
  if (p.availability && typeof p.availability === 'object') {
    const av = p.availability as Record<string, unknown>;
    out.availability = {
      useWindow: typeof av.useWindow === 'boolean' ? av.useWindow : out.availability?.useWindow ?? false,
      startAt: typeof av.startAt === 'string' ? av.startAt : out.availability?.startAt ?? '',
      endAt: typeof av.endAt === 'string' ? av.endAt : out.availability?.endAt ?? '',
      outsideWindowMessageFa:
        typeof av.outsideWindowMessageFa === 'string'
          ? av.outsideWindowMessageFa
          : out.availability?.outsideWindowMessageFa ?? '',
    };
  }
  if (p.reviewStages && typeof p.reviewStages === 'object') {
    const rs = p.reviewStages as Record<string, unknown>;
    out.reviewStages = { ...(out.reviewStages ?? {}) };
    for (const key of INTERNSHIP_REVIEW_STAGE_KEYS) {
      if (rs[key] != null) {
        out.reviewStages[key] = mergeReviewGate(
          out.reviewStages[key] ?? { ...DEFAULT_REVIEW_GATE },
          rs[key],
        );
      }
    }
  }
  if (p.businessParams && typeof p.businessParams === 'object') {
    const bp = p.businessParams as Record<string, unknown>;
    const baseHc = out.businessParams?.hourCap ?? { ...DEFAULT_STAFF_HOUR_CAP };
    const hcRaw = bp.hourCap && typeof bp.hourCap === 'object' ? (bp.hourCap as Record<string, unknown>) : null;
    const baseRev =
      out.businessParams?.postApprovalRevision ?? { ...DEFAULT_POST_APPROVAL_GRADE_REVISION };
    const revRaw =
      bp.postApprovalRevision && typeof bp.postApprovalRevision === 'object'
        ? (bp.postApprovalRevision as Record<string, unknown>)
        : null;
    const baseClassMut =
      out.businessParams?.classificationMutation ?? { ...DEFAULT_CLASSIFICATION_MUTATION };
    const classMutRaw =
      bp.classificationMutation && typeof bp.classificationMutation === 'object'
        ? bp.classificationMutation
        : null;
    const baseGuestTeacher =
      out.businessParams?.guestTeacherAdd ?? { ...DEFAULT_GUEST_TEACHER_ADD };
    const baseManagerGrant =
      out.businessParams?.managerCadreGrant ?? { ...DEFAULT_MANAGER_CADRE_GRANT };
    const baseGuest =
      out.businessParams?.guestStudentAdd ?? { ...DEFAULT_GUEST_STUDENT_ADD };
    const guestRaw =
      bp.guestStudentAdd && typeof bp.guestStudentAdd === 'object'
        ? (bp.guestStudentAdd as Record<string, unknown>)
        : null;
    const baseSida =
      out.businessParams?.sidaGradeExport ?? { ...DEFAULT_SIDA_GRADE_EXPORT, schoolLocalIds: [] };
    out.businessParams = {
      ...(out.businessParams ?? {}),
      hourCap: hcRaw
        ? {
            insideMultiplier:
              typeof hcRaw.insideMultiplier === 'number' && Number.isFinite(hcRaw.insideMultiplier)
                ? hcRaw.insideMultiplier
                : baseHc.insideMultiplier,
            outsideMultiplier:
              typeof hcRaw.outsideMultiplier === 'number' && Number.isFinite(hcRaw.outsideMultiplier)
                ? hcRaw.outsideMultiplier
                : baseHc.outsideMultiplier,
            individualCap:
              typeof hcRaw.individualCap === 'number' && Number.isFinite(hcRaw.individualCap)
                ? Math.max(1, Math.round(hcRaw.individualCap))
                : baseHc.individualCap,
            formulaVersion:
              typeof hcRaw.formulaVersion === 'string' && hcRaw.formulaVersion.trim()
                ? hcRaw.formulaVersion.trim()
                : baseHc.formulaVersion,
          }
        : out.businessParams?.hourCap,
      postApprovalRevision: revRaw
        ? {
            enabled: typeof revRaw.enabled === 'boolean' ? revRaw.enabled : baseRev.enabled,
            requireReason:
              typeof revRaw.requireReason === 'boolean' ? revRaw.requireReason : baseRev.requireReason,
            supersedeCertificates:
              typeof revRaw.supersedeCertificates === 'boolean'
                ? revRaw.supersedeCertificates
                : baseRev.supersedeCertificates,
            allowRevoke:
              typeof revRaw.allowRevoke === 'boolean'
                ? revRaw.allowRevoke
                : baseRev.allowRevoke === true,
          }
        : out.businessParams?.postApprovalRevision,
      classificationMutation: classMutRaw
        ? normalizeClassificationMutationParams(classMutRaw, baseClassMut)
        : out.businessParams?.classificationMutation,
      guestTeacherAdd:
        bp.guestTeacherAdd != null
          ? normalizeGuestTeacherAddParams(bp.guestTeacherAdd, baseGuestTeacher)
          : out.businessParams?.guestTeacherAdd,
      managerCadreGrant:
        bp.managerCadreGrant != null
          ? normalizeManagerCadreGrantParams(bp.managerCadreGrant, baseManagerGrant)
          : out.businessParams?.managerCadreGrant,
      guestStudentAdd: guestRaw
        ? normalizeGuestStudentAddParams(guestRaw, baseGuest)
        : out.businessParams?.guestStudentAdd,
      sidaGradeExport:
        bp.sidaGradeExport != null
          ? normalizeSidaGradeExportParams(bp.sidaGradeExport, baseSida)
          : out.businessParams?.sidaGradeExport,
    };
  }
  if (p.monitoring && typeof p.monitoring === 'object') {
    const mon = p.monitoring as Record<string, unknown>;
    out.monitoring = {
      ...(out.monitoring ?? {}),
      enabled: typeof mon.enabled === 'boolean' ? mon.enabled : out.monitoring?.enabled,
      tabLabel: typeof mon.tabLabel === 'string' ? mon.tabLabel : out.monitoring?.tabLabel,
      processKey: typeof mon.processKey === 'string' ? mon.processKey : out.monitoring?.processKey,
      dataSource:
        typeof mon.dataSource === 'string'
          ? (mon.dataSource as NonNullable<InternshipFlowRuntimePolicy['monitoring']>['dataSource'])
          : out.monitoring?.dataSource,
      treeEnabled: typeof mon.treeEnabled === 'boolean' ? mon.treeEnabled : out.monitoring?.treeEnabled,
      lookup:
        mon.lookup && typeof mon.lookup === 'object'
          ? (mon.lookup as NonNullable<InternshipFlowRuntimePolicy['monitoring']>['lookup'])
          : out.monitoring?.lookup,
    };
  }
  return out;
}

function defaultPolicyForFlowKey(flowKey: string): InternshipFlowRuntimePolicy {
  if (flowKey === INTERNSHIP_FLOW_KEY) {
    return {
      availability: {
        useWindow: false,
        startAt: '',
        endAt: '',
        outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
      },
      reviewStages: {
        schoolManager: { ...DEFAULT_REVIEW_GATE },
        regionReview: { ...DEFAULT_REVIEW_GATE },
        provinceReview: { ...DEFAULT_REVIEW_GATE },
        hqReview: { ...DEFAULT_REVIEW_GATE },
      },
      businessParams: {
        postApprovalRevision: {
          enabled: false,
          requireReason: true,
          supersedeCertificates: false,
          allowRevoke: false,
        },
      },
      monitoring: {
        enabled: true,
        tabLabel: 'مجوز زمان‌بندی',
        processKey: 'timing_permission',
        dataSource: 'permit_requests',
        treeEnabled: true,
        lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
      },
    };
  }
  if (flowKey === LOCATION_REGISTRATION_FLOW_KEY) {
    return {
      availability: {
        useWindow: false,
        startAt: '',
        endAt: '',
        outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری محل کارورزی وجود ندارد.',
      },
      reviewStages: {
        schoolManager: { ...DEFAULT_REVIEW_GATE },
      },
      businessParams: {
        postApprovalRevision: {
          enabled: false,
          requireReason: true,
          supersedeCertificates: false,
        },
        guestStudentAdd: { ...DEFAULT_GUEST_STUDENT_ADD },
      },
    };
  }
  if (flowKey === CLASSIFICATION_FLOW_KEY) {
    return {
      availability: {
        useWindow: false,
        startAt: '',
        endAt: '',
        outsideWindowMessageFa: 'در حال حاضر امکان کلاس‌بندی وجود ندارد.',
      },
      reviewStages: {
        schoolManager: { ...DEFAULT_REVIEW_GATE },
      },
      businessParams: {
        classificationMutation: { ...DEFAULT_CLASSIFICATION_MUTATION },
        guestTeacherAdd: {
          ...DEFAULT_GUEST_TEACHER_ADD,
          originExport: { ...DEFAULT_GUEST_TEACHER_ADD.originExport, paths: [] },
          hostImport: { ...DEFAULT_GUEST_TEACHER_ADD.hostImport, paths: [] },
        },
        managerCadreGrant: { ...DEFAULT_MANAGER_CADRE_GRANT },
      },
      monitoring: {
        enabled: true,
        tabLabel: 'کلاس‌بندی',
        processKey: 'classification',
        dataSource: 'operational_classes',
        treeEnabled: true,
        lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
      },
    };
  }
  if (flowKey === STAFF_ASSIGNMENT_FLOW_KEY) {
    return {
      availability: {
        useWindow: false,
        startAt: '',
        endAt: '',
        outsideWindowMessageFa: 'در حال حاضر امکان تخصیص نیروی اداری وجود ندارد.',
      },
      reviewStages: {
        schoolManager: { ...DEFAULT_REVIEW_GATE },
        regionReview: { ...DEFAULT_REVIEW_GATE },
      },
      businessParams: {
        hourCap: { ...DEFAULT_STAFF_HOUR_CAP },
        postApprovalRevision: {
          enabled: false,
          requireReason: true,
          supersedeCertificates: false,
        },
      },
      monitoring: {
        enabled: true,
        tabLabel: 'تخصیص نیروی اداری',
        processKey: 'staff_assignment',
        dataSource: 'course_staff_assignment_profiles',
        treeEnabled: true,
        lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
      },
    };
  }
  if (flowKey === GRADE_SUBMISSION_FLOW_KEY) {
    return {
      availability: {
        useWindow: false,
        startAt: '',
        endAt: '',
        outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری نمرات شایستگی وجود ندارد.',
      },
      reviewStages: {
        schoolManager: { ...DEFAULT_REVIEW_GATE },
      },
      businessParams: {
        postApprovalRevision: { ...DEFAULT_POST_APPROVAL_GRADE_REVISION },
        sidaGradeExport: { ...DEFAULT_SIDA_GRADE_EXPORT, schoolLocalIds: [] },
      },
      monitoring: {
        enabled: true,
        tabLabel: 'نمره و گواهینامه',
        processKey: 'grade_certificate',
        dataSource: 'operational_classes',
        treeEnabled: true,
        lookup: { kind: 'school_local_id', label: 'جستجو با کد مدرسه', minDigits: 4 },
      },
    };
  }
  return JSON.parse(JSON.stringify(DEFAULT_INTERNSHIP_FLOW_POLICY)) as InternshipFlowRuntimePolicy;
}

export function defaultInternshipRuntimePoliciesDocument(
  flowKeys: string[] = [...INTERNSHIP_PUBLISHED_FLOW_KEYS],
): InternshipRuntimePoliciesDocument {
  const out: InternshipRuntimePoliciesDocument = {};
  for (const k of flowKeys) {
    out[k] = defaultPolicyForFlowKey(k);
  }
  return out;
}

export function mergeInternshipRuntimePoliciesFromDb(
  raw: unknown,
  flowKeys: string[] = [...INTERNSHIP_PUBLISHED_FLOW_KEYS],
): InternshipRuntimePoliciesDocument {
  const base = defaultInternshipRuntimePoliciesDocument(flowKeys);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const src = raw as InternshipRuntimePoliciesDocument;
  const out: InternshipRuntimePoliciesDocument = { ...base };
  for (const k of Object.keys({ ...base, ...src })) {
    out[k] = deepMergeSingle(base[k] ?? DEFAULT_INTERNSHIP_FLOW_POLICY, src[k]);
  }
  return out;
}

export function resolveInternshipFlowPolicy(
  doc: InternshipRuntimePoliciesDocument,
  flowKey: string,
): InternshipFlowRuntimePolicy {
  return doc[flowKey] ?? DEFAULT_INTERNSHIP_FLOW_POLICY;
}

export function resolveStaffHourCapParams(
  doc: InternshipRuntimePoliciesDocument,
): StaffAssignmentHourCapParams {
  const policy = resolveInternshipFlowPolicy(doc, STAFF_ASSIGNMENT_FLOW_KEY);
  const hc = policy.businessParams?.hourCap;
  if (!hc) return { ...DEFAULT_STAFF_HOUR_CAP };
  return {
    insideMultiplier:
      typeof hc.insideMultiplier === 'number' && Number.isFinite(hc.insideMultiplier)
        ? hc.insideMultiplier
        : DEFAULT_STAFF_HOUR_CAP.insideMultiplier,
    outsideMultiplier:
      typeof hc.outsideMultiplier === 'number' && Number.isFinite(hc.outsideMultiplier)
        ? hc.outsideMultiplier
        : DEFAULT_STAFF_HOUR_CAP.outsideMultiplier,
    individualCap:
      typeof hc.individualCap === 'number' && Number.isFinite(hc.individualCap)
        ? Math.max(1, Math.round(hc.individualCap))
        : DEFAULT_STAFF_HOUR_CAP.individualCap,
    formulaVersion:
      typeof hc.formulaVersion === 'string' && hc.formulaVersion.trim()
        ? hc.formulaVersion.trim()
        : DEFAULT_STAFF_HOUR_CAP.formulaVersion,
  };
}

export function resolveSidaGradeExportParams(
  doc: InternshipRuntimePoliciesDocument,
): SidaGradeExportParams {
  const policy = resolveInternshipFlowPolicy(doc, GRADE_SUBMISSION_FLOW_KEY);
  return normalizeSidaGradeExportParams(policy.businessParams?.sidaGradeExport);
}

export function resolvePostApprovalGradeRevisionParams(
  doc: InternshipRuntimePoliciesDocument,
): PostApprovalGradeRevisionParams {
  const policy = resolveInternshipFlowPolicy(doc, GRADE_SUBMISSION_FLOW_KEY);
  const rev = policy.businessParams?.postApprovalRevision;
  if (!rev) return { ...DEFAULT_POST_APPROVAL_GRADE_REVISION };
  return {
    enabled: rev.enabled === true,
    requireReason: rev.requireReason !== false,
    supersedeCertificates: rev.supersedeCertificates !== false,
  };
}

/** ویرایش محل پس از تأیید — فقط enabled / requireReason معنا دارند */
export type PostApprovalLocationRevisionParams = {
  enabled: boolean;
  requireReason: boolean;
};

export const DEFAULT_POST_APPROVAL_LOCATION_REVISION: PostApprovalLocationRevisionParams = {
  enabled: false,
  requireReason: true,
};

export function resolvePostApprovalLocationRevisionParams(
  doc: InternshipRuntimePoliciesDocument,
): PostApprovalLocationRevisionParams {
  const policy = resolveInternshipFlowPolicy(doc, LOCATION_REGISTRATION_FLOW_KEY);
  const rev = policy.businessParams?.postApprovalRevision;
  if (!rev) return { ...DEFAULT_POST_APPROVAL_LOCATION_REVISION };
  return {
    enabled: rev.enabled === true,
    requireReason: rev.requireReason !== false,
  };
}

export function resolveGuestStudentAddParams(
  doc: InternshipRuntimePoliciesDocument,
): GuestStudentAddParams {
  const policy = resolveInternshipFlowPolicy(doc, LOCATION_REGISTRATION_FLOW_KEY);
  return normalizeGuestStudentAddParams(
    policy.businessParams?.guestStudentAdd,
    DEFAULT_GUEST_STUDENT_ADD,
  );
}

export function resolvePostApprovalStaffRevisionParams(
  doc: InternshipRuntimePoliciesDocument,
): PostApprovalLocationRevisionParams {
  const policy = resolveInternshipFlowPolicy(doc, STAFF_ASSIGNMENT_FLOW_KEY);
  const rev = policy.businessParams?.postApprovalRevision;
  if (!rev) return { ...DEFAULT_POST_APPROVAL_LOCATION_REVISION };
  return {
    enabled: rev.enabled === true,
    requireReason: rev.requireReason !== false,
  };
}

export function resolvePostApprovalTimingPermitRevisionParams(
  doc: InternshipRuntimePoliciesDocument,
): PostApprovalTimingPermitRevisionParams {
  const policy = resolveInternshipFlowPolicy(doc, INTERNSHIP_FLOW_KEY);
  const rev = policy.businessParams?.postApprovalRevision;
  if (!rev) return { ...DEFAULT_POST_APPROVAL_TIMING_PERMIT_REVISION };
  return {
    enabled: rev.enabled === true,
    requireReason: rev.requireReason !== false,
    allowRevoke: rev.allowRevoke === true,
  };
}

export function resolveClassificationMutationParams(
  doc: InternshipRuntimePoliciesDocument,
): ClassificationMutationParams {
  const policy = resolveInternshipFlowPolicy(doc, CLASSIFICATION_FLOW_KEY);
  return normalizeClassificationMutationParams(
    policy.businessParams?.classificationMutation,
    DEFAULT_CLASSIFICATION_MUTATION,
  );
}

export function resolveGuestTeacherAddParams(
  doc: InternshipRuntimePoliciesDocument,
): GuestTeacherAddParams {
  const policy = resolveInternshipFlowPolicy(doc, CLASSIFICATION_FLOW_KEY);
  return normalizeGuestTeacherAddParams(
    policy.businessParams?.guestTeacherAdd,
    DEFAULT_GUEST_TEACHER_ADD,
  );
}

export function resolveManagerCadreGrantParams(
  doc: InternshipRuntimePoliciesDocument,
): ManagerCadreGrantParams {
  const policy = resolveInternshipFlowPolicy(doc, CLASSIFICATION_FLOW_KEY);
  return normalizeManagerCadreGrantParams(
    policy.businessParams?.managerCadreGrant,
    DEFAULT_MANAGER_CADRE_GRANT,
  );
}

export function parsePoliciesDocument(body: unknown): InternshipRuntimePoliciesDocument | null {
  const raw = (body as { policies?: unknown })?.policies ?? (body as { data?: unknown })?.data ?? body;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as InternshipRuntimePoliciesDocument;
}
