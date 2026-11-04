/**
 * سیاست ماژولی تجربیات بانک مراکز (بدون flowKey منتشرشده).
 */
import { query } from '../db/index.js';
import {
  evaluatePolicyWindow,
  validatePolicyWindowRange,
  type PolicyWindowLike,
} from './internshipPolicyWindow.js';
import { assertReviewGateAllowed } from './internshipReviewGate.js';
import type { InternshipReviewStageGate } from './internshipRuntimePolicies.js';
import { canOwnerWithdrawExperience } from './workplaceExperienceStatusGuard.js';

export const WORKPLACE_EXPERIENCES_POLICY_CONFIG_KEY =
  'hq_internship_workplace_experiences_policy';

export type WorkplaceExperienceDisplayLevel =
  | 'student'
  | 'manager'
  | 'region'
  | 'province'
  | 'hq';

export type WorkplaceExperienceReviewStageKey =
  | 'schoolManager'
  | 'regionReview'
  | 'provinceReview'
  | 'hqReview';

export type WorkplaceExperiencesFormPresentation = {
  titleFa: string;
  subtitleFa: string;
  successTitleFa: string;
  successBodyFa: string;
};

/** تا کی هنرجو می‌تواند تجربهٔ در انتظار بررسی را حذف کند. */
export type WorkplaceExperienceStudentWithdrawUntil =
  | 'before_manager_seen'
  | 'before_review_decision';

export type WorkplaceExperiencesStudentWithdrawPolicy = {
  enabled: boolean;
  until: WorkplaceExperienceStudentWithdrawUntil;
  disabledMessageFa: string;
  afterCutoffMessageFa: string;
  useWindow: boolean;
  startAt: string;
  endAt: string;
  outsideWindowMessageFa: string;
};

export type WorkplaceExperiencesModulePolicy = {
  enabled: boolean;
  availability: {
    useWindow: boolean;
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
  studentWithdraw: WorkplaceExperiencesStudentWithdrawPolicy;
  reviewStages: Record<WorkplaceExperienceReviewStageKey, InternshipReviewStageGate>;
  form: WorkplaceExperiencesFormPresentation;
};

const DEFAULT_STAGE = (
  enabled: boolean,
  disabledMessageFa: string,
): InternshipReviewStageGate => ({
  enabled,
  disabledMessageFa,
  useWindow: false,
  startAt: '',
  endAt: '',
  outsideWindowMessageFa: 'خارج از بازهٔ زمانی مجاز برای بررسی تجربه است.',
  allowedDecisions: ['APPROVE', 'REJECT'],
});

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
    schoolManager: DEFAULT_STAGE(true, 'بررسی تجربه توسط مدیر هنرستان غیرفعال است.'),
    regionReview: DEFAULT_STAGE(true, 'بررسی تجربه در سطح منطقه غیرفعال است.'),
    provinceReview: DEFAULT_STAGE(true, 'بررسی تجربه در سطح استان غیرفعال است.'),
    hqReview: DEFAULT_STAGE(true, 'بررسی تجربه در سطح ستاد غیرفعال است.'),
  },
  form: {
    titleFa: 'تجربه از مرکز کارورزی',
    subtitleFa: 'تجربهٔ خود را بنویسید؛ پس از تأیید مسئول مربوط در صفحهٔ مرکز نمایش داده می‌شود.',
    successTitleFa: 'تجربه ثبت شد',
    successBodyFa: 'پس از بررسی و تأیید مسئول مربوط، تجربهٔ شما منتشر می‌شود.',
  },
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function mergeStageGate(
  base: InternshipReviewStageGate,
  raw: unknown,
): InternshipReviewStageGate {
  if (!raw || typeof raw !== 'object') return { ...base };
  const g = raw as Record<string, unknown>;
  const out: InternshipReviewStageGate = {
    enabled: typeof g.enabled === 'boolean' ? g.enabled : base.enabled,
    disabledMessageFa:
      typeof g.disabledMessageFa === 'string' ? g.disabledMessageFa : base.disabledMessageFa,
    useWindow: typeof g.useWindow === 'boolean' ? g.useWindow : base.useWindow,
    startAt: typeof g.startAt === 'string' ? g.startAt : base.startAt,
    endAt: typeof g.endAt === 'string' ? g.endAt : base.endAt,
    outsideWindowMessageFa:
      typeof g.outsideWindowMessageFa === 'string'
        ? g.outsideWindowMessageFa
        : base.outsideWindowMessageFa,
    allowedDecisions: Array.isArray(g.allowedDecisions)
      ? g.allowedDecisions.map((x) => str(x).toUpperCase()).filter(Boolean)
      : base.allowedDecisions,
  };
  return out;
}

function parseStudentWithdrawUntil(raw: unknown): WorkplaceExperienceStudentWithdrawUntil {
  return str(raw) === 'before_review_decision' ? 'before_review_decision' : 'before_manager_seen';
}

function mergeStudentWithdraw(raw: unknown): WorkplaceExperiencesStudentWithdrawPolicy {
  const base: WorkplaceExperiencesStudentWithdrawPolicy = {
    ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw,
  };
  if (!raw || typeof raw !== 'object') return base;
  const w = raw as Record<string, unknown>;
  if (typeof w.enabled === 'boolean') base.enabled = w.enabled;
  if (w.until != null) base.until = parseStudentWithdrawUntil(w.until);
  if (typeof w.disabledMessageFa === 'string' && w.disabledMessageFa.trim()) {
    base.disabledMessageFa = w.disabledMessageFa.trim();
  }
  if (typeof w.afterCutoffMessageFa === 'string' && w.afterCutoffMessageFa.trim()) {
    base.afterCutoffMessageFa = w.afterCutoffMessageFa.trim();
  }
  if (typeof w.useWindow === 'boolean') base.useWindow = w.useWindow;
  if (typeof w.startAt === 'string') base.startAt = w.startAt;
  if (typeof w.endAt === 'string') base.endAt = w.endAt;
  if (typeof w.outsideWindowMessageFa === 'string' && w.outsideWindowMessageFa.trim()) {
    base.outsideWindowMessageFa = w.outsideWindowMessageFa.trim();
  }
  return base;
}

export function hasManagerSeenExperience(managerSeenAt: unknown): boolean {
  if (managerSeenAt == null) return false;
  if (typeof managerSeenAt === 'string') return Boolean(managerSeenAt.trim());
  return true;
}

export function evaluateStudentExperienceWithdraw(
  policy: WorkplaceExperiencesModulePolicy,
  input: { status: string; managerSeenAt?: unknown },
  nowMs = Date.now(),
): { ok: true } | { ok: false; code: 'disabled' | 'window' | 'cutoff'; message: string } {
  const w = policy.studentWithdraw;
  if (w.enabled === false) {
    return {
      ok: false,
      code: 'disabled',
      message: str(w.disabledMessageFa) || DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.disabledMessageFa,
    };
  }
  const windowGate = evaluatePolicyWindow(
    w as PolicyWindowLike,
    nowMs,
    str(w.outsideWindowMessageFa) ||
      DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.outsideWindowMessageFa,
  );
  if (!windowGate.ok) {
    return { ok: false, code: 'window', message: windowGate.message };
  }
  if (!canOwnerWithdrawExperience(input.status)) {
    return {
      ok: false,
      code: 'cutoff',
      message:
        str(w.afterCutoffMessageFa) ||
        DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.afterCutoffMessageFa,
    };
  }
  const status = str(input.status).toLowerCase();
  if (status === 'submitted' && hasManagerSeenExperience(input.managerSeenAt)) {
    return {
      ok: false,
      code: 'cutoff',
      message:
        str(w.afterCutoffMessageFa) ||
        DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.afterCutoffMessageFa,
    };
  }
  if (
    status === 'pending_review' &&
    w.until === 'before_manager_seen' &&
    hasManagerSeenExperience(input.managerSeenAt)
  ) {
    return {
      ok: false,
      code: 'cutoff',
      message:
        str(w.afterCutoffMessageFa) ||
        DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw.afterCutoffMessageFa,
    };
  }
  return { ok: true };
}

function mergeForm(raw: unknown): WorkplaceExperiencesFormPresentation {
  const base = { ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.form };
  if (!raw || typeof raw !== 'object') return base;
  const f = raw as Record<string, unknown>;
  if (typeof f.titleFa === 'string' && f.titleFa.trim()) base.titleFa = f.titleFa.trim();
  if (typeof f.subtitleFa === 'string' && f.subtitleFa.trim()) base.subtitleFa = f.subtitleFa.trim();
  if (typeof f.successTitleFa === 'string' && f.successTitleFa.trim()) {
    base.successTitleFa = f.successTitleFa.trim();
  }
  if (typeof f.successBodyFa === 'string' && f.successBodyFa.trim()) {
    base.successBodyFa = f.successBodyFa.trim();
  }
  return base;
}

export function mergeWorkplaceExperiencesPolicyFromDb(
  raw: unknown,
): WorkplaceExperiencesModulePolicy {
  const base: WorkplaceExperiencesModulePolicy = JSON.parse(
    JSON.stringify(DEFAULT_WORKPLACE_EXPERIENCES_POLICY),
  );
  if (!raw || typeof raw !== 'object') return base;
  const p = raw as Record<string, unknown>;
  if (typeof p.enabled === 'boolean') base.enabled = p.enabled;
  if (p.availability && typeof p.availability === 'object') {
    const a = p.availability as Record<string, unknown>;
    base.availability = {
      useWindow: typeof a.useWindow === 'boolean' ? a.useWindow : base.availability.useWindow,
      startAt: typeof a.startAt === 'string' ? a.startAt : base.availability.startAt,
      endAt: typeof a.endAt === 'string' ? a.endAt : base.availability.endAt,
      outsideWindowMessageFa:
        typeof a.outsideWindowMessageFa === 'string'
          ? a.outsideWindowMessageFa
          : base.availability.outsideWindowMessageFa,
    };
  }
  if (p.displayLevels && typeof p.displayLevels === 'object') {
    const d = p.displayLevels as Record<string, unknown>;
    (Object.keys(base.displayLevels) as WorkplaceExperienceDisplayLevel[]).forEach((k) => {
      if (typeof d[k] === 'boolean') base.displayLevels[k] = d[k] as boolean;
    });
  }
  if (p.eligibility && typeof p.eligibility === 'object') {
    const e = p.eligibility as Record<string, unknown>;
    if (typeof e.requireApprovedLocation === 'boolean') {
      base.eligibility.requireApprovedLocation = e.requireApprovedLocation;
    }
    if (typeof e.maxActivePerStudent === 'number' && Number.isFinite(e.maxActivePerStudent)) {
      base.eligibility.maxActivePerStudent = Math.max(1, Math.floor(e.maxActivePerStudent));
    }
    if (
      typeof e.maxActivePerWorkplacePerStudent === 'number' &&
      Number.isFinite(e.maxActivePerWorkplacePerStudent)
    ) {
      base.eligibility.maxActivePerWorkplacePerStudent = Math.max(
        1,
        Math.floor(e.maxActivePerWorkplacePerStudent),
      );
    }
  }
  base.studentWithdraw = mergeStudentWithdraw(p.studentWithdraw);
  if (p.reviewStages && typeof p.reviewStages === 'object') {
    const rs = p.reviewStages as Record<string, unknown>;
    (Object.keys(base.reviewStages) as WorkplaceExperienceReviewStageKey[]).forEach((k) => {
      base.reviewStages[k] = mergeStageGate(base.reviewStages[k], rs[k]);
    });
  }
  base.form = mergeForm(p.form);
  return base;
}

export function validateWorkplaceExperiencesPolicy(policy: WorkplaceExperiencesModulePolicy): void {
  if (policy.availability.useWindow) {
    validatePolicyWindowRange(
      policy.availability.startAt,
      policy.availability.endAt,
      'بازهٔ فعال بودن ثبت تجربه',
    );
  }
  if (!str(policy.form.titleFa)) {
    throw new Error('عنوان فرم تجربه نمی‌تواند خالی باشد.');
  }
  if (policy.eligibility.maxActivePerStudent < 1) {
    throw new Error('سقف تجربهٔ فعال برای هر هنرجو باید حداقل ۱ باشد.');
  }
  if (policy.eligibility.maxActivePerWorkplacePerStudent < 1) {
    throw new Error('سقف تجربهٔ فعال برای هر مرکز و هنرجو باید حداقل ۱ باشد.');
  }
  if (policy.studentWithdraw.useWindow) {
    validatePolicyWindowRange(
      policy.studentWithdraw.startAt,
      policy.studentWithdraw.endAt,
      'بازهٔ حذف تجربه توسط هنرجو',
    );
  }
}

export async function loadWorkplaceExperiencesPolicy(): Promise<WorkplaceExperiencesModulePolicy> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [WORKPLACE_EXPERIENCES_POLICY_CONFIG_KEY],
    );
    return mergeWorkplaceExperiencesPolicyFromDb(r.rows[0]?.config_data);
  } catch {
    return mergeWorkplaceExperiencesPolicyFromDb(null);
  }
}

export function evaluateWorkplaceExperiencesAvailability(
  policy: WorkplaceExperiencesModulePolicy,
  nowMs = Date.now(),
): { ok: true } | { ok: false; message: string; code: 'disabled' | 'window' } {
  if (policy.enabled === false) {
    return {
      ok: false,
      code: 'disabled',
      message:
        str(policy.availability.outsideWindowMessageFa) ||
        DEFAULT_WORKPLACE_EXPERIENCES_POLICY.availability.outsideWindowMessageFa,
    };
  }
  const windowGate = evaluatePolicyWindow(
    policy.availability as PolicyWindowLike,
    nowMs,
    str(policy.availability.outsideWindowMessageFa) ||
      DEFAULT_WORKPLACE_EXPERIENCES_POLICY.availability.outsideWindowMessageFa,
  );
  if (!windowGate.ok) {
    return { ok: false, code: 'window', message: windowGate.message };
  }
  return { ok: true };
}

export function assertWorkplaceExperienceReviewAllowed(
  policy: WorkplaceExperiencesModulePolicy,
  stageKey: WorkplaceExperienceReviewStageKey,
  decision: string,
  nowMs = Date.now(),
): { ok: true } | { ok: false; status: number; message: string } {
  return assertReviewGateAllowed(policy.reviewStages[stageKey], decision, nowMs);
}

export function displayLevelEnabled(
  policy: WorkplaceExperiencesModulePolicy,
  level: WorkplaceExperienceDisplayLevel,
): boolean {
  return policy.displayLevels[level] !== false;
}
