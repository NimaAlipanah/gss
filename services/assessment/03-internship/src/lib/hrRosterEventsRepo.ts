import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function clip(v: unknown, max: number): string {
  const s = str(v);
  return s.length > max ? s.slice(0, max) : s;
}

export type HrRosterEventDomain = 'manual_roster_add' | 'guest_teacher';

export type HrRosterEventType =
  | 'manual_add.inquiry'
  | 'manual_add.created'
  | 'manual_add.create_rejected'
  | 'manual_add.ended'
  | 'manual_add.end_rejected'
  | 'guest_teacher.inquiry'
  | 'guest_teacher.created'
  | 'guest_teacher.create_rejected'
  | 'guest_teacher.ended'
  | 'guest_teacher.end_rejected';

export type HrRosterEventOutcome = 'success' | 'rejected' | 'info';

export type HrRosterEventRequestContext = {
  actorUserId: string;
  actorActiveRole: string;
  actorBranch: string;
  actorOrgPath: string;
  clientIp: string;
  forwardedFor: string;
  userAgent: string;
  requestId: string;
  httpMethod: string;
  httpPath: string;
};

type HeaderBag = Record<string, string | string[] | undefined>;

function header(headers: HeaderBag | undefined, name: string): string {
  const raw = headers?.[name];
  return Array.isArray(raw) ? str(raw[0]) : str(raw);
}

/** کاربر و محل درخواست از نشست و هدرهای gateway؛ هیچ‌چیز از body خوانده نمی‌شود. */
export function buildHrRosterEventRequestContext(req: {
  user?: AuthenticatedRequest['user'];
  headers?: HeaderBag;
  ip?: string;
  method?: string;
  originalUrl?: string;
  url?: string;
}): HrRosterEventRequestContext {
  const forwardedFor = header(req.headers, 'x-forwarded-for');
  const firstForwarded = str(forwardedFor.split(',')[0]);
  const orgPath = Array.isArray(req.user?.role?.orgPath) ? str(req.user?.role?.orgPath?.[0]) : '';
  const path = str(req.originalUrl || req.url).split('?')[0];
  return {
    actorUserId: clip(req.user?.id, 200),
    actorActiveRole: clip(req.user?.activeRole, 300),
    actorBranch: clip(req.user?.role?.branch, 300),
    actorOrgPath: clip(orgPath, 200),
    clientIp: clip(firstForwarded || header(req.headers, 'x-real-ip') || req.ip, 100),
    forwardedFor: clip(forwardedFor, 500),
    userAgent: clip(header(req.headers, 'user-agent'), 500),
    requestId: clip(header(req.headers, 'x-request-id') || header(req.headers, 'x-correlation-id'), 200),
    httpMethod: clip(req.method, 10),
    httpPath: clip(path, 300),
  };
}

export type HrRosterEventInput = {
  domain: HrRosterEventDomain;
  eventType: HrRosterEventType;
  outcome: HrRosterEventOutcome;
  reasonCode?: string;
  messageFa?: string;
  subject: {
    personnelId?: string;
    nationalId?: string;
    displayName?: string;
  };
  position?: {
    cadreKind?: string;
    code?: string;
    label?: string;
  };
  school: {
    orgPath: string;
    name?: string;
    regionPath?: string;
    regionName?: string;
    provincePath?: string;
    provinceName?: string;
  };
  academicYear?: string;
  membershipId?: string | null;
  payload?: Record<string, unknown>;
};

export type HrRosterEventRow = {
  id: string;
  occurredAt: string;
  domain: string;
  eventType: string;
  outcome: string;
  reasonCode: string;
  messageFa: string;
  subjectPersonnelId: string;
  subjectNationalId: string;
  subjectDisplayName: string;
  cadreKind: string;
  positionCode: string;
  positionLabel: string;
  schoolOrgPath: string;
  schoolName: string;
  academicYear: string;
  membershipId: string | null;
  actorUserId: string;
  actorActiveRole: string;
  payload: Record<string, unknown>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function insertHrRosterEvent(
  ctx: HrRosterEventRequestContext,
  input: HrRosterEventInput,
  client?: PoolClient,
): Promise<string> {
  const membershipId = str(input.membershipId);
  const sql = `INSERT INTO internship.hr_roster_events (
       domain, event_type, outcome, reason_code, message_fa,
       subject_personnel_id, subject_national_id, subject_display_name,
       cadre_kind, position_code, position_label,
       school_org_path, school_name, region_path, region_name, province_path, province_name,
       academic_year, membership_id,
       actor_user_id, actor_active_role, actor_branch, actor_org_path,
       client_ip, forwarded_for, user_agent, request_id, http_method, http_path,
       payload
     ) VALUES (
       $1,$2,$3,$4,$5,
       $6,$7,$8,
       $9,$10,$11,
       $12,$13,$14,$15,$16,$17,
       $18,$19::uuid,
       $20,$21,$22,$23,
       $24,$25,$26,$27,$28,$29,
       $30::jsonb
     )
     RETURNING id`;
  const params = [
    input.domain,
    input.eventType,
    input.outcome,
    clip(input.reasonCode, 100),
    clip(input.messageFa, 1000),
    clip(input.subject.personnelId, 200),
    clip(input.subject.nationalId, 20),
    clip(input.subject.displayName, 300),
    clip(input.position?.cadreKind, 50),
    clip(input.position?.code, 50),
    clip(input.position?.label, 200),
    clip(input.school.orgPath, 200),
    clip(input.school.name, 300),
    clip(input.school.regionPath, 200),
    clip(input.school.regionName, 300),
    clip(input.school.provincePath, 200),
    clip(input.school.provinceName, 300),
    clip(input.academicYear, 20),
    UUID_RE.test(membershipId) ? membershipId : null,
    ctx.actorUserId,
    ctx.actorActiveRole,
    ctx.actorBranch,
    ctx.actorOrgPath,
    ctx.clientIp,
    ctx.forwardedFor,
    ctx.userAgent,
    ctx.requestId,
    ctx.httpMethod,
    ctx.httpPath,
    JSON.stringify(input.payload || {}),
  ];
  const r = client ? await client.query<{ id: string }>(sql, params) : await query<{ id: string }>(sql, params);
  return str(r.rows[0]?.id);
}

/** برای استعلام و اقدام‌های ردشده: اگر ثبت سابقه شکست بخورد، پاسخ کاربر عوض نمی‌شود ولی خطا در لاگ سرور می‌ماند. */
export async function recordHrRosterEventBestEffort(
  ctx: HrRosterEventRequestContext,
  input: HrRosterEventInput,
): Promise<void> {
  try {
    await insertHrRosterEvent(ctx, input);
  } catch (err) {
    console.error('[hr-roster-events] insert failed', input.eventType, input.subject.personnelId, err);
  }
}

function mapEventRow(row: Record<string, unknown>): HrRosterEventRow {
  const payload = row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
    ? (row.payload as Record<string, unknown>)
    : {};
  const occurred = row.occurred_at instanceof Date ? row.occurred_at.toISOString() : str(row.occurred_at);
  return {
    id: str(row.id),
    occurredAt: occurred,
    domain: str(row.domain),
    eventType: str(row.event_type),
    outcome: str(row.outcome),
    reasonCode: str(row.reason_code),
    messageFa: str(row.message_fa),
    subjectPersonnelId: str(row.subject_personnel_id),
    subjectNationalId: str(row.subject_national_id),
    subjectDisplayName: str(row.subject_display_name),
    cadreKind: str(row.cadre_kind),
    positionCode: str(row.position_code),
    positionLabel: str(row.position_label),
    schoolOrgPath: str(row.school_org_path),
    schoolName: str(row.school_name),
    academicYear: str(row.academic_year),
    membershipId: row.membership_id ? str(row.membership_id) : null,
    actorUserId: str(row.actor_user_id),
    actorActiveRole: str(row.actor_active_role),
    payload,
  };
}

/** سوابق همین هنرستان؛ IP و مرورگر فقط در دیتابیس برای ممیزی می‌ماند و به مدیر برنمی‌گردد. */
export async function listHrRosterEventsForSchool(input: {
  schoolOrgPath: string;
  personnelId?: string;
  limit?: number;
}): Promise<HrRosterEventRow[]> {
  const school = str(input.schoolOrgPath);
  if (!school) return [];
  const limit = Math.min(Math.max(Math.trunc(Number(input.limit) || 50), 1), 200);
  const personnelId = str(input.personnelId);
  const r = await query(
    `SELECT id, occurred_at, domain, event_type, outcome, reason_code, message_fa,
            subject_personnel_id, subject_national_id, subject_display_name,
            cadre_kind, position_code, position_label, school_org_path, school_name,
            academic_year, membership_id, actor_user_id, actor_active_role, payload
     FROM internship.hr_roster_events
     WHERE school_org_path = $1
       AND ($2 = '' OR subject_personnel_id = $2)
     ORDER BY occurred_at DESC
     LIMIT $3`,
    [school, personnelId, limit],
  );
  return r.rows.map((row) => mapEventRow(row as Record<string, unknown>));
}
