import { query } from '../db/index.js';
import {
  DEFAULT_GUEST_STUDENT_ADD,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  normalizeGuestStudentAddParams,
  resolveGuestStudentAddParams,
  type GuestStudentAddParams,
} from './internshipRuntimePolicies.js';

export async function loadGuestStudentAddParams(): Promise<GuestStudentAddParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolveGuestStudentAddParams(mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data));
  } catch {
    return normalizeGuestStudentAddParams({}, DEFAULT_GUEST_STUDENT_ADD);
  }
}

export const GUEST_STUDENT_ADD_DISABLED_MESSAGE_FA =
  'افزودن هنرجوی مهمان از تنظیمات فرایند ثبت محل کارورزی غیرفعال است.';

export const GUEST_STUDENT_REMOVAL_DISABLED_MESSAGE_FA =
  'حذف هنرجوی مهمان از تنظیمات فرایند ثبت محل کارورزی غیرفعال است.';

/** تأیید اجباری مدیر قبل از POST /guest-students/assign — فقط `true` literal پذیرفته می‌شود. */
export const GUEST_STUDENT_ACK_REQUIRED_MESSAGE_FA =
  'برای افزودن هنرجوی مهمان، تأیید مسئولیت پذیرش (سیدا و اداره منطقه) الزامی است.';

export function isGuestStudentLegalProcessAcknowledged(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const raw = (body as Record<string, unknown>).legalProcessAcknowledged;
  return raw === true;
}

export { GUEST_STUDENT_LEGAL_ACK_TEXT_VERSION } from './guestStudentMembershipAccess.js';
