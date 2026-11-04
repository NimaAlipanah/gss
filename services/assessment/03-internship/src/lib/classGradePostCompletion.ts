/**
 * قابلیت ویرایش نمرات پس از تأیید نهایی — ارزیابی خالص + پیام‌های راهنما (متن کاربرپسند).
 * اسنپ‌شات‌ها append-only می‌مانند؛ بازنگری فقط قفل نهایی را برمی‌دارد.
 */
import type { PostApprovalGradeRevisionParams } from './internshipRuntimePolicies.js';
import { DEFAULT_POST_APPROVAL_GRADE_REVISION } from './internshipRuntimePolicies.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';

export const GRADE_POST_COMPLETION_REASON_REQUIRED_FA = 'لطفاً علت ویرایش را بنویسید.';

export const GRADE_POST_COMPLETION_NOT_FINAL_FA =
  'فقط بعد از تأیید نهایی نمرات می‌توانید درخواست ویرایش بدهید.';

export const GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA =
  'ویرایش بعد از تأیید نهایی غیرفعال شده است.';

export const GRADE_POST_COMPLETION_EDIT_GUIDANCE_OK_FA =
  'با تأیید این درخواست، می‌توانید نمرات را اصلاح کنید. بعد از اصلاح، دوباره «تأیید و ثبت نهایی» را بزنید. اگر برای این کلاس گواهی صادر شده باشد، گواهی‌ها باطل می‌شوند و پس از تأیید دوباره قابل صدور خواهند بود.';

export type GradePostCompletionCapability = {
  allowed: boolean;
  code?: string;
  message: string;
};

export type GradePostCompletionActionsDto = {
  lifecycle: 'in_progress' | 'finalized';
  latestSnapshotVersion: number | null;
  issuedCertificateCount: number;
  policy: PostApprovalGradeRevisionParams;
  canRequestRevision: GradePostCompletionCapability;
  guidance: { edit: string };
};

export function requireNonEmptyGradeRevisionReason(
  reason: unknown,
  requireReason: boolean,
): { ok: true; reason: string } | { ok: false; message: string } {
  const trimmed = String(reason ?? '').trim();
  if (!requireReason) return { ok: true, reason: trimmed };
  if (trimmed.length < 3) {
    return { ok: false, message: GRADE_POST_COMPLETION_REASON_REQUIRED_FA };
  }
  return { ok: true, reason: trimmed };
}

/** ارزیابی خالص — بدون I/O */
export function evaluateGradePostCompletionActions(input: {
  workflowStatus: string;
  latestSnapshotVersion: number | null;
  issuedCertificateCount: number;
  policy?: Partial<PostApprovalGradeRevisionParams> | null;
}): GradePostCompletionActionsDto {
  const policy: PostApprovalGradeRevisionParams = {
    ...DEFAULT_POST_APPROVAL_GRADE_REVISION,
    ...(input.policy || {}),
    enabled: input.policy?.enabled === true,
    requireReason: input.policy?.requireReason !== false,
    supersedeCertificates: input.policy?.supersedeCertificates !== false,
  };

  const finalized = isClassGradeFinalLocked(input.workflowStatus);
  const base: GradePostCompletionActionsDto = {
    lifecycle: finalized ? 'finalized' : 'in_progress',
    latestSnapshotVersion: input.latestSnapshotVersion,
    issuedCertificateCount: Math.max(0, Number(input.issuedCertificateCount) || 0),
    policy,
    canRequestRevision: {
      allowed: false,
      code: 'NOT_FINALIZED',
      message: GRADE_POST_COMPLETION_NOT_FINAL_FA,
    },
    guidance: { edit: GRADE_POST_COMPLETION_NOT_FINAL_FA },
  };

  if (!finalized) return base;

  if (!policy.enabled) {
    base.canRequestRevision = {
      allowed: false,
      code: 'DISABLED_BY_POLICY',
      message: GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA,
    };
    base.guidance.edit = GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA;
    return base;
  }

  base.canRequestRevision = {
    allowed: true,
    message: GRADE_POST_COMPLETION_EDIT_GUIDANCE_OK_FA,
  };
  base.guidance.edit = GRADE_POST_COMPLETION_EDIT_GUIDANCE_OK_FA;
  return base;
}
