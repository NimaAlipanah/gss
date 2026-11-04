import { normalizeOrgPath } from './orgPath.js';

export type GuestEndBlockReason =
  | 'already_ended'
  | 'host_mismatch'
  | 'host_path_required'
  | 'has_final_grade_or_certificate';

export type GuestEndGateInput = {
  membershipStatus: 'active' | 'ended' | string;
  actorOrgPath: string;
  hostSchoolOrgPath: string;
  hasFinalGradeOrCertificate: boolean;
};

export type GuestEndGateResult =
  | { ok: true }
  | { ok: false; reason: GuestEndBlockReason; status: number; message: string };

const MESSAGES: Record<GuestEndBlockReason, string> = {
  already_ended: 'این هنرجوی مهمان قبلاً از فهرست هنرستان میزبان حذف شده است.',
  host_mismatch: 'فقط مدیر هنرستان میزبان می‌تواند این عضویت را مدیریت کند.',
  host_path_required: 'مدرسهٔ میزبان مشخص نیست.',
  has_final_grade_or_certificate:
    'این هنرجو نمرهٔ تأیید نهایی یا گواهی دارد. درخواست حذف ممکن نیست.',
};

export function guestEndBlockMessage(reason: GuestEndBlockReason): string {
  return MESSAGES[reason];
}

export function evaluateGuestEndGate(input: GuestEndGateInput): GuestEndGateResult {
  const host = normalizeOrgPath(input.hostSchoolOrgPath);
  if (!host) {
    return {
      ok: false,
      reason: 'host_path_required',
      status: 400,
      message: MESSAGES.host_path_required,
    };
  }

  const actor = normalizeOrgPath(input.actorOrgPath);
  if (!actor || actor !== host) {
    return {
      ok: false,
      reason: 'host_mismatch',
      status: 403,
      message: MESSAGES.host_mismatch,
    };
  }

  if (String(input.membershipStatus || '').trim() !== 'active') {
    return {
      ok: false,
      reason: 'already_ended',
      status: 409,
      message: MESSAGES.already_ended,
    };
  }

  if (input.hasFinalGradeOrCertificate) {
    return {
      ok: false,
      reason: 'has_final_grade_or_certificate',
      status: 409,
      message: MESSAGES.has_final_grade_or_certificate,
    };
  }

  return { ok: true };
}
