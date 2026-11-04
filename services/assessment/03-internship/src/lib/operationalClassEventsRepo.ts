import type { PoolClient } from 'pg';
import { query } from '../db/index.js';

export type OperationalClassEventAction =
  | 'flow_started'
  | 'draft_saved'
  | 'wizard_step_saved'
  | 'classification_complete'
  | 'updated'
  | 'archived'
  | 'deleted';

export interface OperationalClassEventRow {
  id: string;
  operational_class_id: string;
  action: string;
  actor_user_id: string | null;
  actor_role: string;
  from_status: string | null;
  to_status: string | null;
  comment: string;
  meta: Record<string, unknown>;
  created_at: string;
}

const ACTION_FA: Record<string, string> = {
  flow_started: 'شروع گردش‌کار کلاس‌بندی',
  draft_saved: 'ذخیره پیش‌نویس',
  wizard_step_saved: 'ذخیره گام ویزارد',
  classification_complete: 'تکمیل کلاس‌بندی',
  updated: 'به‌روزرسانی کلاس',
  archived: 'بایگانی کلاس',
  deleted: 'حذف کلاس',
  submitted: 'ارسال برای ادامه فرایند',
  flow_step: 'پیشرفت گردش‌کار',
  rejected: 'لغو / رد فرایند',
};

const STATUS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  active: 'فعال',
  archived: 'بایگانی',
  deleted: 'حذف‌شده',
  course_selected: 'مجوز انتخاب شد',
  class_created: 'کلاس ساخته شد',
  supervisor_assigned: 'مربی تخصیص یافت',
  classification_complete: 'کلاس‌بندی تکمیل شد',
  ready_for_staff: 'آماده تخصیص نیرو',
  end_draft_saved: 'پایان ذخیره پیش‌نویس',
  end_classification_complete: 'پایان تکمیل کلاس‌بندی',
  end_class_ready_for_staff: 'آماده تخصیص نیروی اداری',
  end_cancelled: 'لغو شده',
  step_select_course: 'انتخاب مجوز',
  step_create_class: 'ایجاد کلاس و هنرجویان',
  step_assign_supervisor: 'تخصیص مربی ناظر',
  step_classification_summary: 'خلاصه و تأیید نهایی',
  side_effect_finalize_class: 'نهایی‌سازی کلاس',
  notify_class_ready_for_staff: 'اعلان آمادگی تخصیص نیرو',
  start: 'شروع',
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function operationalClassEventActionFa(action: string): string {
  return ACTION_FA[str(action)] || action || '—';
}

export function operationalClassStatusFa(status: string): string {
  const raw = str(status);
  if (!raw) return '';
  return STATUS_FA[raw] || STATUS_FA[raw.toLowerCase()] || raw;
}

const WIZARD_STEP_FA: Record<number, string> = {
  0: 'انتخاب مجوز',
  1: 'ایجاد کلاس و هنرجویان',
  2: 'تخصیص مربی ناظر',
  3: 'خلاصه و تأیید نهایی',
};

/** توضیح کاربرپسند برای رویدادهای ذخیره/به‌روزرسانی کلاس‌بندی */
export function operationalClassEventCommentFa(input: {
  action: string;
  wizardStep?: number | null;
  className?: string | null;
  studentCount?: number | null;
}): string {
  const action = str(input.action).toLowerCase();
  const step =
    input.wizardStep != null && Number.isFinite(Number(input.wizardStep))
      ? Math.trunc(Number(input.wizardStep))
      : null;
  const stepLabel = step != null ? WIZARD_STEP_FA[step] : '';
  const classPart = str(input.className) ? ` کلاس «${str(input.className)}»` : '';
  const studentsPart =
    input.studentCount != null && Number.isFinite(Number(input.studentCount))
      ? ` — ${Math.trunc(Number(input.studentCount))} هنرجو`
      : '';

  if (action === 'flow_started') {
    return 'گردش‌کار کلاس‌بندی آغاز شد.';
  }
  if (action === 'draft_saved') {
    return stepLabel
      ? `پیش‌نویس در مرحله «${stepLabel}» ذخیره شد.${classPart}${studentsPart}`
      : `پیش‌نویس کلاس‌بندی ذخیره شد.${classPart}${studentsPart}`;
  }
  if (action === 'wizard_step_saved') {
    return stepLabel
      ? `گام «${stepLabel}» ذخیره و هم‌تراز با گردش‌کار شد.${classPart}${studentsPart}`
      : `گام ویزارد ذخیره شد.${classPart}${studentsPart}`;
  }
  if (action === 'classification_complete') {
    return `کلاس‌بندی تکمیل شد و هدف نهایی فرایند محقق شد.${classPart}${studentsPart}`;
  }
  if (action === 'updated') {
    return stepLabel
      ? `اطلاعات کلاس در مرحله «${stepLabel}» به‌روزرسانی شد.${classPart}${studentsPart}`
      : `اطلاعات کلاس به‌روزرسانی شد.${classPart}${studentsPart}`;
  }
  if (action === 'archived') {
    return `کلاس بایگانی شد.${classPart}`;
  }
  return '';
}

export async function appendOperationalClassEvent(input: {
  operationalClassId: string;
  action: OperationalClassEventAction | string;
  actorUserId?: string | null;
  actorRole?: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  comment?: string;
  meta?: Record<string, unknown>;
  client?: PoolClient;
}): Promise<void> {
  const q = input.client ? input.client.query.bind(input.client) : query;
  await q(
    `INSERT INTO internship.operational_class_events (
       operational_class_id, action, actor_user_id, actor_role, from_status, to_status, comment, meta
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [
      input.operationalClassId,
      str(input.action),
      str(input.actorUserId) || null,
      str(input.actorRole),
      input.fromStatus ?? null,
      input.toStatus ?? null,
      str(input.comment),
      JSON.stringify(input.meta ?? {}),
    ],
  );
}

export async function listOperationalClassEvents(
  operationalClassId: string,
): Promise<OperationalClassEventRow[]> {
  const r = await query<OperationalClassEventRow>(
    `SELECT * FROM internship.operational_class_events
     WHERE operational_class_id = $1
     ORDER BY created_at ASC, id ASC`,
    [operationalClassId],
  );
  return r.rows;
}
