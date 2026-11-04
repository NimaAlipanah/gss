import { query } from '../db/index.js';

export interface CourseStaffAssignmentEventRow {
  id: string;
  profile_id: string;
  action: string;
  actor_user_id: string | null;
  actor_role: string;
  from_status: string | null;
  to_status: string | null;
  comment: string;
  meta: Record<string, unknown>;
  created_at: string;
}

export const COURSE_STAFF_EVENT_ACTION_FA: Record<string, string> = {
  flow_started: 'شروع گردش‌کار تخصیص نیرو',
  draft_saved: 'ذخیره پیش‌نویس ویزارد',
  wizard_step_saved: 'ذخیره گام ویزارد',
  admin_draft_saved: 'ذخیره پیش‌نویس نیروی اداری',
  admin_updated: 'به‌روزرسانی نیروی اداری',
  admin_updated_while_pending: 'اصلاح نیروی اداری پیش از بررسی منطقه',
  submitted_to_region: 'ارسال به کارشناس منطقه',
  region_approved: 'تأیید منطقه',
  region_returned: 'بازگشت منطقه جهت اصلاح',
  region_rejected: 'رد منطقه',
  submitted_to_hrm: 'تأیید و ثبت نهایی',
  hrm_auto_approved: 'تأیید و ثبت نهایی',
  hrm_approved: 'تأیید و ثبت نهایی',
  hrm_rejected: 'رد نهایی',
  post_approval_revision_requested: 'درخواست ویرایش تخصیص پس از تأیید منطقه',
  classification_roster_stale: 'ناسازگاری سقف ساعت پس از ویرایش هنرجویان کلاس',
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function courseStaffEventActionFa(action: string): string {
  return COURSE_STAFF_EVENT_ACTION_FA[str(action)] || action || '—';
}

export async function listCourseStaffAssignmentEvents(
  profileId: string,
): Promise<CourseStaffAssignmentEventRow[]> {
  const r = await query<CourseStaffAssignmentEventRow>(
    `SELECT * FROM internship.course_staff_assignment_events
     WHERE profile_id = $1
     ORDER BY created_at ASC, id ASC`,
    [profileId],
  );
  return r.rows;
}
