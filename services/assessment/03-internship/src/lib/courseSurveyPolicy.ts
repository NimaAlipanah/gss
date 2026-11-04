/**
 * سیاست ماژولی نظرسنجی کیفیت دوره (بدون flowKey منتشرشده).
 */
import { query } from '../db/index.js';
import {
  evaluatePolicyWindow,
  validatePolicyWindowRange,
  type PolicyWindowLike,
} from './internshipPolicyWindow.js';

export const COURSE_SURVEY_POLICY_CONFIG_KEY = 'hq_internship_course_survey_policy';

export type CourseSurveyFormPresentation = {
  titleFa: string;
  subtitleFa: string;
  successTitleFa: string;
  successBodyFa: string;
};

export type CourseSurveyModulePolicy = {
  enabled: boolean;
  availability: {
    useWindow: boolean;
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

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function mergeFormPresentation(raw: unknown): CourseSurveyFormPresentation {
  const base = { ...DEFAULT_COURSE_SURVEY_POLICY.form };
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

export function mergeCourseSurveyPolicyFromDb(raw: unknown): CourseSurveyModulePolicy {
  const base: CourseSurveyModulePolicy = JSON.parse(JSON.stringify(DEFAULT_COURSE_SURVEY_POLICY));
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
  base.form = mergeFormPresentation(p.form);
  return base;
}

export function validateCourseSurveyPolicy(policy: CourseSurveyModulePolicy): void {
  if (policy.availability.useWindow) {
    validatePolicyWindowRange(
      policy.availability.startAt,
      policy.availability.endAt,
      'بازهٔ فعال بودن نظرسنجی',
    );
  }
  if (!str(policy.form.titleFa)) {
    throw new Error('عنوان فرم نظرسنجی نمی‌تواند خالی باشد.');
  }
}

export async function loadCourseSurveyPolicy(): Promise<CourseSurveyModulePolicy> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [COURSE_SURVEY_POLICY_CONFIG_KEY],
    );
    return mergeCourseSurveyPolicyFromDb(r.rows[0]?.config_data);
  } catch {
    return mergeCourseSurveyPolicyFromDb(null);
  }
}

export function evaluateCourseSurveyPolicyAvailability(
  policy: CourseSurveyModulePolicy,
  nowMs = Date.now(),
): { ok: true } | { ok: false; message: string; code: 'disabled' | 'window' } {
  if (policy.enabled === false) {
    return {
      ok: false,
      code: 'disabled',
      message:
        str(policy.availability.outsideWindowMessageFa) ||
        DEFAULT_COURSE_SURVEY_POLICY.availability.outsideWindowMessageFa,
    };
  }
  const windowGate = evaluatePolicyWindow(
    policy.availability as PolicyWindowLike,
    nowMs,
    str(policy.availability.outsideWindowMessageFa) ||
      DEFAULT_COURSE_SURVEY_POLICY.availability.outsideWindowMessageFa,
  );
  if (!windowGate.ok) {
    return { ok: false, code: 'window', message: windowGate.message };
  }
  return { ok: true };
}
