import { query, type InternshipQueryable } from '../db/index.js';
import type { GuestStudentMembershipRow } from './guestStudentMembershipsRepo.js';
import type {
  GuestMembershipEventActor,
  GuestMembershipEventSource,
} from './guestStudentMembershipAccess.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function db(client?: InternshipQueryable): InternshipQueryable {
  return client ?? { query };
}

export type GuestMembershipEventAction =
  | 'assigned'
  | 'removed'
  | 'meta_updated'
  | 'reactivated'
  | 'backfill';

export type GuestStudentMembershipEventRow = {
  id: string;
  membership_id: string;
  student_user_id: string;
  national_id: string;
  academic_year: string;
  action: GuestMembershipEventAction;
  status_before: string | null;
  status_after: string | null;
  actor_user_id: string;
  actor_display_name: string;
  actor_active_role: string;
  actor_org_path: string;
  host_school_org_path: string;
  origin_school_org_path: string;
  source: GuestMembershipEventSource;
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  request_id: string | null;
  changes: Record<string, unknown>;
  meta: Record<string, unknown>;
  created_at: string;
};

export type InsertGuestMembershipEventInput = {
  membership: GuestStudentMembershipRow;
  action: GuestMembershipEventAction;
  statusBefore?: string | null;
  statusAfter?: string | null;
  actor: GuestMembershipEventActor;
  source: GuestMembershipEventSource;
  reason?: string | null;
  changes?: Record<string, { from: unknown; to: unknown }> | Record<string, unknown>;
  meta?: Record<string, unknown>;
};

export async function insertGuestMembershipEvent(
  input: InsertGuestMembershipEventInput,
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipEventRow> {
  const membership = input.membership;
  const r = await db(client).query<GuestStudentMembershipEventRow>(
    `INSERT INTO internship.guest_student_membership_events (
       membership_id, student_user_id, national_id, academic_year,
       action, status_before, status_after,
       actor_user_id, actor_display_name, actor_active_role, actor_org_path,
       host_school_org_path, origin_school_org_path,
       source, reason, ip, user_agent, request_id, changes, meta
     ) VALUES (
       $1, $2, $3, $4,
       $5, $6, $7,
       $8, $9, $10, $11,
       $12, $13,
       $14, $15, $16, $17, $18, $19::jsonb, $20::jsonb
     )
     RETURNING *`,
    [
      membership.id,
      membership.student_user_id,
      membership.national_id,
      membership.academic_year,
      input.action,
      input.statusBefore ?? null,
      input.statusAfter ?? null,
      str(input.actor.userId),
      str(input.actor.displayName),
      str(input.actor.activeRole),
      str(input.actor.orgPath),
      membership.host_school_org_path,
      membership.origin_school_org_path,
      input.source,
      input.reason == null ? null : str(input.reason) || null,
      str(input.actor.ip) || null,
      str(input.actor.userAgent) || null,
      str(input.actor.requestId) || null,
      JSON.stringify(input.changes && typeof input.changes === 'object' ? input.changes : {}),
      JSON.stringify(input.meta && typeof input.meta === 'object' ? input.meta : {}),
    ],
  );
  const row = r.rows[0];
  if (!row) throw new Error('ثبت سابقهٔ عضویت هنرجوی مهمان ناموفق بود');
  return row;
}

export async function listGuestMembershipEvents(
  membershipId: string,
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipEventRow[]> {
  const id = str(membershipId);
  if (!id) return [];
  const r = await db(client).query<GuestStudentMembershipEventRow>(
    `SELECT * FROM internship.guest_student_membership_events
     WHERE membership_id = $1::uuid
     ORDER BY created_at ASC, id ASC`,
    [id],
  );
  return r.rows;
}
