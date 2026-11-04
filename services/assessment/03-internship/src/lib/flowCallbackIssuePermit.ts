import { query } from '../db/index.js';

export type IssuePermitGateResult =
  | { ok: true; idempotent: boolean; trackingCode: string | null }
  | { ok: false; message: string };

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type PermitRequestMirrorRow = {
  status: string;
  course_route: string | null;
  region_decision: string | null;
  province_decision: string | null;
  hq_decision: string | null;
  tracking_code: string | null;
};

function isApproveDecision(v: unknown): boolean {
  const d = str(v).toLowerCase();
  return d === 'approve' || d === 'approved';
}

export function evaluateIssuePermitEligibility(
  pr: PermitRequestMirrorRow | null | undefined,
): IssuePermitGateResult {
  if (!pr) {
    return { ok: false, message: 'درخواست مجوز برای این آیتم یافت نشد.' };
  }

  const status = str(pr.status).toUpperCase();
  if (status === 'ISSUED') {
    return { ok: true, idempotent: true, trackingCode: pr.tracking_code };
  }
  // Terminal-negative: never re-issue — including summer-outside (no_permit).
  // Align with healDirectIssuePermitMirrors which skips these statuses.
  if (status === 'REJECTED' || status === 'REVOKED' || status === 'CANCELLED') {
    return { ok: false, message: 'این درخواست مجوز قابل صدور نیست.' };
  }

  const route = str(pr.course_route).toLowerCase();
  // تابستان-خارج هنرستان کارتابل ندارد؛ ارسال مدیر همان تأیید نهایی است و باید مجوز صادر شود.
  if (route === 'no_permit') {
    if (status === 'NO_PERMIT_REQUIRED' && str(pr.tracking_code)) {
      return { ok: true, idempotent: true, trackingCode: pr.tracking_code };
    }
    return { ok: true, idempotent: false, trackingCode: pr.tracking_code };
  }
  if (status === 'NO_PERMIT_REQUIRED') {
    return { ok: false, message: 'این درخواست مجوز قابل صدور نیست.' };
  }

  if (!isApproveDecision(pr.region_decision)) {
    return { ok: false, message: 'تأیید منطقه/مدرسه برای صدور مجوز ثبت نشده است.' };
  }

  if (route === 'no_hq') {
    if (!isApproveDecision(pr.province_decision)) {
      return { ok: false, message: 'تأیید استان برای صدور مجوز ثبت نشده است.' };
    }
    return { ok: true, idempotent: false, trackingCode: pr.tracking_code };
  }

  if (!isApproveDecision(pr.province_decision)) {
    return { ok: false, message: 'تأیید استان برای صدور مجوز ثبت نشده است.' };
  }
  if (!isApproveDecision(pr.hq_decision)) {
    return { ok: false, message: 'تأیید ستاد برای صدور مجوز ثبت نشده است.' };
  }

  return { ok: true, idempotent: false, trackingCode: pr.tracking_code };
}

/**
 * جلوگیری از صدور مجوز بدون عبور از مسیر تأیید کارشناسی —
 * حتی اگر endpoint callback از بیرون فراخوانی شود.
 */
export async function assertIssuePermitAllowed(input: {
  caseId: string;
  itemId: string;
}): Promise<IssuePermitGateResult> {
  const caseId = str(input.caseId);
  const itemId = str(input.itemId);
  if (!caseId || !itemId) {
    return { ok: false, message: 'شناسه پرونده یا آیتم مجوز نامعتبر است.' };
  }

  const prRes = await query<PermitRequestMirrorRow>(
    `SELECT status, course_route, region_decision, province_decision, hq_decision, tracking_code
     FROM internship.permit_requests
     WHERE case_id = $1::uuid AND item_id = $2
     LIMIT 1`,
    [caseId, itemId],
  );
  return evaluateIssuePermitEligibility(prRes.rows[0]);
}
