/**
 * قابلیت ویرایش تخصیص ساعت پس از تأیید منطقه — ارزیابی خالص.
 * اسنپ‌شات‌ها append-only می‌مانند؛ بازنگری فقط قفل را برمی‌دارد تا مدیر اصلاح کند و دوباره به منطقه بفرستد.
 */
import type { PostApprovalLocationRevisionParams } from './internshipRuntimePolicies.js';
import { DEFAULT_POST_APPROVAL_LOCATION_REVISION } from './internshipRuntimePolicies.js';
import { isStaffAssignmentFinalLockedStatus } from './staffAssignmentFlowKeys.js';

export type StaffAssignmentPostApprovalRevisionParams = PostApprovalLocationRevisionParams;

export const STAFF_POST_COMPLETION_REASON_REQUIRED_FA = 'لطفاً علت ویرایش را بنویسید.';

export const STAFF_POST_COMPLETION_NOT_FINAL_FA =
  'فقط بعد از تأیید منطقه می‌توانید درخواست ویرایش تخصیص ساعت بدهید.';

export const STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA =
  'ویرایش تخصیص ساعت پس از تأیید منطقه در تنظیمات فرایند غیرفعال است.';

export const STAFF_POST_COMPLETION_EDIT_GUIDANCE_OK_FA =
  'با تأیید این درخواست، تخصیص ساعت برای اصلاح باز می‌شود. ساعت‌های تأییدشدهٔ قبلی به‌صورت نسخه حفظ می‌شوند. پس از اصلاح باید دوباره به کارشناس منطقه ارسال کنید تا نسخهٔ جدید مهر شود.';

export const STAFF_POST_COMPLETION_UNLOCKED_FA =
  'تخصیص برای اصلاح باز شد. نسخهٔ تأییدشدهٔ قبلی حفظ شده است. پس از اصلاح، دوباره به منطقه ارسال کنید.';

const STAFF_OFFICIAL_FORM_KEYS = [
  'postApprovalRevision',
  'approvedAssignment',
  'approvedAssignmentStale',
  'officialSnapshotVersion',
] as const;

export function stripStaffOfficialClientMeta(body: Record<string, unknown>): Record<string, unknown> {
  const next = { ...body };
  for (const key of STAFF_OFFICIAL_FORM_KEYS) delete next[key];
  return next;
}

export function restoreStaffOfficialFormMeta(
  existing: Record<string, unknown> | null | undefined,
  merged: Record<string, unknown>,
): Record<string, unknown> {
  const prev = asObject(existing);
  const next = { ...merged };
  for (const key of STAFF_OFFICIAL_FORM_KEYS) {
    if (key in prev) next[key] = prev[key];
  }
  return next;
}

export function mergeStaffAssignmentFormDataPreservingOfficial(
  existing: Record<string, unknown> | null | undefined,
  body: Record<string, unknown>,
  mergeFn: (
    existing: Record<string, unknown>,
    patch: Record<string, unknown>,
  ) => Record<string, unknown>,
): Record<string, unknown> {
  return restoreStaffOfficialFormMeta(
    existing,
    mergeFn(
      existing && typeof existing === 'object' ? existing : {},
      stripStaffOfficialClientMeta(body),
    ),
  );
}

export type StaffPostCompletionCapability = {
  allowed: boolean;
  code?: string;
  message: string;
};

export type StaffPostCompletionActionsDto = {
  lifecycle: 'in_progress' | 'finalized' | 'revision_open';
  latestSnapshotVersion: number | null;
  approvedAssignmentStale: boolean;
  policy: StaffAssignmentPostApprovalRevisionParams;
  canRequestRevision: StaffPostCompletionCapability;
  guidance: { edit: string };
};

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function isStaffPostApprovalRevisionActive(formData: unknown): boolean {
  return asObject(asObject(formData).postApprovalRevision).active === true;
}

export function isStaffApprovedAssignmentStale(formData: unknown): boolean {
  return asObject(formData).approvedAssignmentStale === true;
}

export function requireNonEmptyStaffRevisionReason(
  reason: unknown,
  requireReason: boolean,
): { ok: true; reason: string } | { ok: false; message: string } {
  const trimmed = String(reason ?? '').trim();
  if (!requireReason) return { ok: true, reason: trimmed };
  if (trimmed.length < 3) {
    return { ok: false, message: STAFF_POST_COMPLETION_REASON_REQUIRED_FA };
  }
  return { ok: true, reason: trimmed };
}

export function evaluateStaffPostCompletionActions(input: {
  workflowStatus: string;
  latestSnapshotVersion: number | null;
  formData?: unknown;
  policy?: Partial<StaffAssignmentPostApprovalRevisionParams> | null;
}): StaffPostCompletionActionsDto {
  const policy: StaffAssignmentPostApprovalRevisionParams = {
    ...DEFAULT_POST_APPROVAL_LOCATION_REVISION,
    ...(input.policy || {}),
    enabled: input.policy?.enabled === true,
    requireReason: input.policy?.requireReason !== false,
  };

  const revisionOpen = isStaffPostApprovalRevisionActive(input.formData);
  const finalized = isStaffAssignmentFinalLockedStatus(input.workflowStatus);
  const stale = isStaffApprovedAssignmentStale(input.formData);
  const lifecycle: StaffPostCompletionActionsDto['lifecycle'] = revisionOpen
    ? 'revision_open'
    : finalized
      ? 'finalized'
      : 'in_progress';

  const base: StaffPostCompletionActionsDto = {
    lifecycle,
    latestSnapshotVersion:
      input.latestSnapshotVersion != null ? Number(input.latestSnapshotVersion) : null,
    approvedAssignmentStale: stale,
    policy,
    canRequestRevision: {
      allowed: false,
      code: 'NOT_FINALIZED',
      message: STAFF_POST_COMPLETION_NOT_FINAL_FA,
    },
    guidance: { edit: STAFF_POST_COMPLETION_NOT_FINAL_FA },
  };

  if (revisionOpen) {
    base.canRequestRevision = {
      allowed: false,
      code: 'REVISION_ALREADY_OPEN',
      message: STAFF_POST_COMPLETION_UNLOCKED_FA,
    };
    base.guidance.edit = STAFF_POST_COMPLETION_UNLOCKED_FA;
    return base;
  }

  if (!finalized) return base;

  if (!policy.enabled) {
    base.canRequestRevision = {
      allowed: false,
      code: 'DISABLED_BY_POLICY',
      message: STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA,
    };
    base.guidance.edit = STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA;
    return base;
  }

  base.canRequestRevision = {
    allowed: true,
    message: STAFF_POST_COMPLETION_EDIT_GUIDANCE_OK_FA,
  };
  base.guidance.edit = STAFF_POST_COMPLETION_EDIT_GUIDANCE_OK_FA;
  return base;
}
