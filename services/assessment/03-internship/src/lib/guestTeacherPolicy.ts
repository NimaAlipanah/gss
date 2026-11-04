import { query } from '../db/index.js';
import {
  DEFAULT_GUEST_TEACHER_ADD,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  normalizeGuestTeacherAddParams,
  resolveGuestTeacherAddParams,
  type GuestTeacherAddParams,
} from './internshipRuntimePolicies.js';

export async function loadGuestTeacherAddParams(): Promise<GuestTeacherAddParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolveGuestTeacherAddParams(mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data));
  } catch {
    return normalizeGuestTeacherAddParams({}, DEFAULT_GUEST_TEACHER_ADD);
  }
}

export const GUEST_TEACHER_ADD_DISABLED_MESSAGE_FA =
  'افزودن هنرآموز مهمان از تنظیمات فرایند کلاس‌بندی غیرفعال است.';

export const GUEST_TEACHER_REMOVAL_DISABLED_MESSAGE_FA =
  'حذف هنرآموز مهمان از تنظیمات فرایند کلاس‌بندی غیرفعال است.';

/** تأیید اجباری مدیر قبل از POST /guest-teachers/assign — فقط `true` literal پذیرفته می‌شود. */
export const GUEST_TEACHER_ACK_REQUIRED_MESSAGE_FA =
  'برای افزودن هنرآموز مهمان، تأیید مسئولیت الزامی است.';

export function isGuestTeacherResponsibilityAcknowledged(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const raw = (body as Record<string, unknown>).responsibilityAcknowledged;
  return raw === true;
}
