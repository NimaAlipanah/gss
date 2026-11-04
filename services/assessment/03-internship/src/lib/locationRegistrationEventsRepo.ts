import { query } from '../db/index.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';

export type LocationRegistrationEventAction =
  | 'flow_started'
  | 'flow_step'
  | 'draft_saved'
  | 'submitted'
  | 'resubmitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'manager_assigned'
  | 'post_approval_revision'
  | 'cancelled_by_guest_end';

export interface LocationRegistrationEventRow {
  id: string;
  registration_id: string;
  action: LocationRegistrationEventAction | string;
  actor_user_id: string | null;
  actor_role: string;
  from_status: string | null;
  to_status: string | null;
  comment: string;
  meta?: Record<string, unknown> | null;
  created_at: string;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function appendLocationRegistrationEvent(input: {
  registrationId: string;
  action: LocationRegistrationEventAction | string;
  actorUserId?: string | null;
  actorRole?: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  comment?: string;
  meta?: Record<string, unknown> | null;
}): Promise<void> {
  const meta =
    input.meta && typeof input.meta === 'object' && !Array.isArray(input.meta) ? input.meta : {};
  await query(
    `INSERT INTO internship.location_registration_events (
       registration_id, action, actor_user_id, actor_role, from_status, to_status, comment, meta
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [
      input.registrationId,
      str(input.action),
      str(input.actorUserId) || null,
      str(input.actorRole),
      input.fromStatus ?? null,
      input.toStatus ?? null,
      str(input.comment),
      JSON.stringify(meta),
    ],
  );
}

export async function listLocationRegistrationEvents(
  registrationId: string,
): Promise<LocationRegistrationEventRow[]> {
  const r = await query<LocationRegistrationEventRow>(
    `SELECT * FROM internship.location_registration_events
     WHERE registration_id = $1
     ORDER BY created_at ASC, id ASC`,
    [registrationId],
  );
  return r.rows;
}

/** برای ردیف‌های تاییدشده قبل از لاگ رویداد — یک‌بار backfill از وضعیت فعلی */
export async function ensureBackfilledLocationEvents(row: LocationRegistrationRow): Promise<void> {
  const existing = await listLocationRegistrationEvents(row.id);
  if (existing.length > 0) return;

  if (row.status === 'draft') {
    if (str(row.flow_instance_id)) {
      await appendLocationRegistrationEvent({
        registrationId: row.id,
        action: 'flow_started',
        actorUserId: row.student_user_id,
        actorRole: 'student',
        fromStatus: null,
        toStatus: 'draft',
        comment: '',
      });
    }
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'draft_saved',
      actorUserId: row.student_user_id,
      actorRole: 'student',
      fromStatus: null,
      toStatus: 'draft',
      comment: '',
    });
    return;
  }

  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  await appendLocationRegistrationEvent({
    registrationId: row.id,
    action: row.assigned_by_manager ? 'manager_assigned' : 'submitted',
    actorUserId: row.student_user_id,
    actorRole: row.assigned_by_manager ? 'manager' : 'student',
    fromStatus: 'draft',
    toStatus: 'submitted',
    comment: '',
  });

  if (row.status === 'returned' && str(row.correction_note)) {
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'returned',
      actorUserId: row.manager_decision_by,
      actorRole: 'manager',
      fromStatus: 'submitted',
      toStatus: 'returned',
      comment: str(row.correction_note),
    });
  }

  if (row.status === 'rejected') {
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'rejected',
      actorUserId: row.manager_decision_by,
      actorRole: 'manager',
      fromStatus: 'submitted',
      toStatus: 'rejected',
      comment: str(row.rejection_note) || str(row.manager_decision_note),
    });
  }

  if (row.status === 'approved') {
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'approved',
      actorUserId: row.manager_decision_by,
      actorRole: 'manager',
      fromStatus: 'submitted',
      toStatus: 'approved',
      comment: str(row.manager_decision_note) || str((fd as Record<string, unknown>).managerName),
    });
  }
}

export async function listLocationRegistrationEventsResolved(
  row: LocationRegistrationRow,
): Promise<LocationRegistrationEventRow[]> {
  await ensureBackfilledLocationEvents(row);
  return listLocationRegistrationEvents(row.id);
}

export const LOCATION_EVENT_ACTION_FA: Record<string, string> = {
  flow_started: 'شروع فرایند ثبت محل',
  flow_step: 'پیشرفت در فرایند',
  draft_saved: 'ذخیره پیش‌نویس',
  submitted: 'ارسال برای بررسی',
  resubmitted: 'ارسال مجدد پس از اصلاح',
  approved: 'تایید محل کارورزی',
  returned: 'بازگشت جهت اصلاح',
  rejected: 'رد درخواست',
  manager_assigned: 'تعیین محل توسط مدیر',
  post_approval_revision: 'ویرایش محل پس از تأیید',
  cancelled_by_guest_end: 'باطل شدن محل به‌خاطر حذف هنرجوی مهمان',
};
