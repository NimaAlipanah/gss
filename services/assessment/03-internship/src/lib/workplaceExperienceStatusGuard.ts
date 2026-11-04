/**
 * Sanitize / status machine for workplace experiences — بدون اعتماد به status کلاینت.
 */
export type WorkplaceExperienceStatus =
  | 'draft'
  | 'pending_review'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'withdrawn';

export type WorkplaceExperienceKind = 'workplace' | 'course';

export type WorkplaceExperienceStudentAction = 'SAVE_DRAFT' | 'SUBMIT';
export type WorkplaceExperienceReviewDecision = 'APPROVE' | 'REJECT';

const BODY_MAX = 2000;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function resolveStudentExperienceAction(
  body: Record<string, unknown>,
): WorkplaceExperienceStudentAction {
  const action = str(body.action || body.decision || body.saveMode).toUpperCase();
  if (action === 'SAVE' || action === 'DRAFT' || action === 'SAVE_DRAFT') return 'SAVE_DRAFT';
  if (action === 'SUBMIT' || action === 'PUBLISH' || action === 'FINAL') return 'SUBMIT';
  return 'SUBMIT';
}

export function statusFromStudentAction(
  action: WorkplaceExperienceStudentAction,
  kind: WorkplaceExperienceKind = 'workplace',
): 'draft' | 'pending_review' | 'submitted' {
  if (action === 'SAVE_DRAFT') return 'draft';
  return kind === 'course' ? 'submitted' : 'pending_review';
}

export function sanitizeExperienceWriteBody(
  body: Record<string, unknown>,
  kind: WorkplaceExperienceKind = 'workplace',
): {
  body: string;
  rating: number | null;
  action: WorkplaceExperienceStudentAction;
  status: 'draft' | 'pending_review' | 'submitted';
  ignoredClientStatus: unknown;
  ignoredBypass: unknown;
  ignoredContext: unknown;
  ignoredRatingSubject: unknown;
} {
  const action = resolveStudentExperienceAction(body);
  const text = str(body.body ?? body.text ?? body.experience).slice(0, BODY_MAX);
  let rating: number | null = null;
  if (body.rating != null && body.rating !== '') {
    const n = Number(body.rating);
    if (Number.isFinite(n) && n >= 1 && n <= 5) rating = Math.round(n);
  }
  return {
    body: text,
    rating,
    action,
    status: statusFromStudentAction(action, kind),
    ignoredClientStatus: body.status,
    ignoredBypass: body._bypass ?? body.gateOk ?? body.isLocked,
    ignoredContext: body.contextSnapshot ?? body.context_snapshot ?? body.context ?? body.meta,
    ignoredRatingSubject: body.ratingSubject ?? body.rating_subject,
  };
}

export function canOwnerEditExperience(status: string): boolean {
  return str(status).toLowerCase() === 'draft';
}

/** پیش‌نویس، در انتظار بررسی، یا ثبت‌شدهٔ دوره تا قبل از مشاهدهٔ staff. */
export function canOwnerWithdrawExperience(status: string): boolean {
  const s = str(status).toLowerCase();
  return s === 'draft' || s === 'pending_review' || s === 'submitted';
}

export function canReviewExperience(status: string): boolean {
  return str(status).toLowerCase() === 'pending_review';
}

export function canRevokeApprovedExperience(status: string): boolean {
  return str(status).toLowerCase() === 'approved';
}

export function canApplyReviewDecision(
  fromStatus: string,
  decision: WorkplaceExperienceReviewDecision,
): boolean {
  const from = str(fromStatus).toLowerCase();
  if (decision === 'APPROVE') return from === 'pending_review';
  if (decision === 'REJECT') return from === 'pending_review' || from === 'approved';
  return false;
}

export function resolveReviewDecision(
  body: Record<string, unknown>,
): WorkplaceExperienceReviewDecision | null {
  const d = str(body.decision || body.action).toUpperCase();
  if (d === 'APPROVE' || d === 'ACCEPT' || d === 'PUBLISH') return 'APPROVE';
  if (d === 'REJECT' || d === 'DENY') return 'REJECT';
  return null;
}

export function statusFromReviewDecision(
  decision: WorkplaceExperienceReviewDecision,
): 'approved' | 'rejected' {
  return decision === 'APPROVE' ? 'approved' : 'rejected';
}

export function assertTransitionAllowed(input: {
  fromStatus: string;
  toStatus: WorkplaceExperienceStatus;
  kind?: WorkplaceExperienceKind;
}): { ok: true } | { ok: false; message: string } {
  const from = str(input.fromStatus).toLowerCase();
  const to = input.toStatus;
  const kind: WorkplaceExperienceKind = input.kind === 'course' ? 'course' : 'workplace';
  if (from === to) return { ok: true };
  if (from === 'draft' && to === 'draft') return { ok: true };
  if (from === 'draft' && to === 'pending_review' && kind === 'workplace') return { ok: true };
  if (from === 'draft' && to === 'submitted' && kind === 'course') return { ok: true };
  if (from === 'draft' && to === 'withdrawn') return { ok: true };
  if (from === 'submitted' && to === 'withdrawn') return { ok: true };
  if (kind === 'workplace' && from === 'pending_review' && to === 'withdrawn') return { ok: true };
  if (kind === 'workplace' && from === 'pending_review' && (to === 'approved' || to === 'rejected')) {
    return { ok: true };
  }
  if (kind === 'workplace' && from === 'approved' && to === 'rejected') return { ok: true };
  return {
    ok: false,
    message: `گذار وضعیت از «${from || '—'}» به «${to}» مجاز نیست.`,
  };
}

export function experienceKindFromRatingSubject(subject: unknown): WorkplaceExperienceKind {
  return str(subject).toLowerCase() === 'course' ? 'course' : 'workplace';
}

export { BODY_MAX as WORKPLACE_EXPERIENCE_BODY_MAX };
