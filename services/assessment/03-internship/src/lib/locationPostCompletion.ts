/**
 * قابلیت ویرایش محل پس از تأیید — ارزیابی خالص + پیام‌های راهنما.
 * ذخیرهٔ مدیر = نهایی؛ نسخهٔ قبلی در event.meta بایگانی می‌شود (بدون جدول snapshots).
 */
import type { PostApprovalLocationRevisionParams } from './internshipRuntimePolicies.js';
import { DEFAULT_POST_APPROVAL_LOCATION_REVISION } from './internshipRuntimePolicies.js';

export const LOCATION_POST_COMPLETION_REASON_REQUIRED_FA = 'لطفاً علت ویرایش را بنویسید.';

export const LOCATION_POST_COMPLETION_NOT_APPROVED_FA =
  'فقط محل‌های تأییدشده را می‌توان ویرایش کرد.';

export const LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA =
  'ویرایش محل پس از تأیید غیرفعال شده است.';

export const LOCATION_POST_COMPLETION_GRADES_LOCKED_FA =
  'به‌دلیل ثبت نهایی نمرات، ویرایش محل کارورزی ممکن نیست.';

export const LOCATION_POST_COMPLETION_EDIT_GUIDANCE_OK_FA =
  'با ذخیره، محل جدید جایگزین می‌شود و همان‌جا نهایی است. نسخهٔ قبلی برای سابقه در رویداد ممیزی نگه داشته می‌شود. در صورت تغییر به خارج هنرستان، معرفینامهٔ قبلی باطل و در صورت نیاز دوباره صادر می‌شود.';

export type LocationPostCompletionCapability = {
  allowed: boolean;
  code?: string;
  message: string;
};

export type LocationPostCompletionActionsDto = {
  lifecycle: 'not_approved' | 'approved';
  policy: PostApprovalLocationRevisionParams;
  hasGradesFinalized: boolean;
  canRevise: LocationPostCompletionCapability;
  guidance: { edit: string };
};

export function requireNonEmptyLocationRevisionReason(
  reason: unknown,
  requireReason: boolean,
): { ok: true; reason: string } | { ok: false; message: string } {
  const trimmed = String(reason ?? '').trim();
  if (!requireReason) return { ok: true, reason: trimmed };
  if (trimmed.length < 3) {
    return { ok: false, message: LOCATION_POST_COMPLETION_REASON_REQUIRED_FA };
  }
  return { ok: true, reason: trimmed };
}

/** ارزیابی خالص — بدون I/O */
export function evaluateLocationPostCompletionActions(input: {
  status: string;
  hasGradesFinalized: boolean;
  policy?: Partial<PostApprovalLocationRevisionParams> | null;
}): LocationPostCompletionActionsDto {
  const policy: PostApprovalLocationRevisionParams = {
    ...DEFAULT_POST_APPROVAL_LOCATION_REVISION,
    ...(input.policy || {}),
    enabled: input.policy?.enabled === true,
    requireReason: input.policy?.requireReason !== false,
  };

  const status = String(input.status || '')
    .trim()
    .toLowerCase();
  const approved = status === 'approved' || status === 'finalized';

  const base: LocationPostCompletionActionsDto = {
    lifecycle: approved ? 'approved' : 'not_approved',
    policy,
    hasGradesFinalized: input.hasGradesFinalized === true,
    canRevise: {
      allowed: false,
      code: 'NOT_APPROVED',
      message: LOCATION_POST_COMPLETION_NOT_APPROVED_FA,
    },
    guidance: { edit: LOCATION_POST_COMPLETION_NOT_APPROVED_FA },
  };

  if (!approved) return base;

  if (!policy.enabled) {
    base.canRevise = {
      allowed: false,
      code: 'DISABLED_BY_POLICY',
      message: LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA,
    };
    base.guidance = { edit: LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA };
    return base;
  }

  if (input.hasGradesFinalized) {
    base.canRevise = {
      allowed: false,
      code: 'GRADES_FINALIZED',
      message: LOCATION_POST_COMPLETION_GRADES_LOCKED_FA,
    };
    base.guidance = { edit: LOCATION_POST_COMPLETION_GRADES_LOCKED_FA };
    return base;
  }

  base.canRevise = {
    allowed: true,
    message: LOCATION_POST_COMPLETION_EDIT_GUIDANCE_OK_FA,
  };
  base.guidance = { edit: LOCATION_POST_COMPLETION_EDIT_GUIDANCE_OK_FA };
  return base;
}
