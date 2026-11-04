import type { AuthenticatedRequest } from '../middleware/auth.js';
import { normalizeOrgPath, orgPathFromRoleNotation } from './orgPath.js';
import { activeSchoolOrgPath } from './schoolRoster.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export const GUEST_MEMBERSHIP_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const GUEST_END_REASON_MIN = 3;
export const GUEST_END_REASON_MAX = 500;

export const GUEST_STUDENT_LEGAL_ACK_TEXT_VERSION = 'v1-20260926';

export const GUEST_MEMBERSHIP_NOT_FOUND_MESSAGE_FA = 'عضویت هنرجوی مهمان یافت نشد.';
export const GUEST_END_REASON_REQUIRED_MESSAGE_FA =
  'علت حذف را با حداقل ۳ نویسه وارد کنید.';
export const GUEST_END_REASON_TOO_LONG_MESSAGE_FA =
  'علت حذف نباید بیشتر از ۵۰۰ نویسه باشد.';
export const GUEST_END_CONSEQUENCES_ACK_REQUIRED_FA =
  'برای حذف، باید عواقب نمایش‌داده‌شده را بپذیرید.';
export const GUEST_HOST_ONLY_MESSAGE_FA =
  'فقط مدیر هنرستان میزبان می‌تواند این عضویت را مدیریت کند.';

export type GuestMembershipEventSource = 'manager_ui' | 'hq_ui' | 'api' | 'system' | 'backfill';

export type GuestMembershipEventActor = {
  userId: string;
  displayName: string;
  activeRole: string;
  orgPath: string;
  ip: string;
  userAgent: string;
  requestId: string;
};

export function parseGuestMembershipId(raw: unknown): string | null {
  const id = str(raw);
  if (!GUEST_MEMBERSHIP_UUID_RE.test(id)) return null;
  return id.toLowerCase();
}

export function sanitizeGuestEndReason(
  body: unknown,
): { ok: true; reason: string } | { ok: false; message: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: GUEST_END_REASON_REQUIRED_MESSAGE_FA };
  }
  const o = body as Record<string, unknown>;
  const raw = o.reason ?? o.endReason;
  if (typeof raw !== 'string') {
    return { ok: false, message: GUEST_END_REASON_REQUIRED_MESSAGE_FA };
  }
  const reason = raw.trim().replace(/\s+/g, ' ');
  if (reason.length < GUEST_END_REASON_MIN) {
    return { ok: false, message: GUEST_END_REASON_REQUIRED_MESSAGE_FA };
  }
  if (reason.length > GUEST_END_REASON_MAX) {
    return { ok: false, message: GUEST_END_REASON_TOO_LONG_MESSAGE_FA };
  }
  return { ok: true, reason };
}

/** فیلدهای authority کلاینت هرگز persist نمی‌شوند؛ این تابع فقط آن‌ها را حذف می‌کند. */
export function stripGuestClientBypassFields(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  const o = { ...(body as Record<string, unknown>) };
  delete o.status;
  delete o.ended_at;
  delete o.endedAt;
  delete o.ended_by_user_id;
  delete o.endedByUserId;
  delete o.assigned_by_user_id;
  delete o.host_school_org_path;
  delete o.hostSchoolOrgPath;
  delete o.origin_school_org_path;
  delete o.history;
  delete o.events;
  delete o.actor;
  delete o.actorUserId;
  delete o.meta;
  delete o.canRemove;
  delete o.items;
  delete o.impact;
  delete o.cascade;
  delete o.voidLocation;
  delete o.hasFinalGradeOrCertificate;
  return o;
}

export function isGuestEndConsequencesAcknowledged(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  return (body as Record<string, unknown>).consequencesAcknowledged === true;
}

function headerFirst(req: AuthenticatedRequest, name: string): string {
  const raw = req.headers[name];
  if (Array.isArray(raw)) return str(raw[0]);
  return str(raw);
}

export function buildGuestMembershipEventActor(req: AuthenticatedRequest): GuestMembershipEventActor {
  const forwarded = headerFirst(req, 'x-forwarded-for').split(',')[0]?.trim() || '';
  const activeRole = str(req.user?.activeRole);
  const orgFromRole = normalizeOrgPath(orgPathFromRoleNotation(activeRole));
  return {
    userId: str(req.user?.id),
    displayName: '',
    activeRole,
    orgPath: orgFromRole || normalizeOrgPath(activeSchoolOrgPath(req)),
    ip: forwarded || str(req.ip),
    userAgent: headerFirst(req, 'user-agent').slice(0, 512),
    requestId: headerFirst(req, 'x-request-id') || headerFirst(req, 'x-correlation-id'),
  };
}

export function assertGuestMembershipHostAccess(
  actorOrgPath: string,
  hostSchoolOrgPath: string,
): { ok: true } | { ok: false; status: number; message: string } {
  const actor = normalizeOrgPath(actorOrgPath);
  const host = normalizeOrgPath(hostSchoolOrgPath);
  if (!actor || !host) {
    return { ok: false, status: 403, message: GUEST_HOST_ONLY_MESSAGE_FA };
  }
  if (actor !== host) {
    return { ok: false, status: 403, message: GUEST_HOST_ONLY_MESSAGE_FA };
  }
  return { ok: true };
}
