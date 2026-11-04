import type { LocationRegistrationStatus } from './locationRegistrationsRepo.js';

export type LocationStatusTransitionResult =
  | { ok: true }
  | { ok: false; message: string };

const STUDENT_WRITABLE_PREV = new Set<LocationRegistrationStatus | 'null'>([
  'null',
  'draft',
  'returned',
]);

/**
 * هنرجو فقط در پیش‌نویس، یا پس از «برگشت برای اصلاح» می‌تواند ذخیره/ارسال کند.
 * وضعیت‌های تأییدشده/ردشده/در حال بررسی قابل بازنویسی از API نیستند.
 */
export function assertStudentLocationStatusTransition(
  prevStatus: LocationRegistrationStatus | null,
  nextStatus: LocationRegistrationStatus,
): LocationStatusTransitionResult {
  const prevKey = (prevStatus ?? 'null') as LocationRegistrationStatus | 'null';
  if (!STUDENT_WRITABLE_PREV.has(prevKey)) {
    return {
      ok: false,
      message:
        'این ثبت‌نام در وضعیت نهایی یا در حال بررسی است و از طریق فرم هنرجو قابل ویرایش نیست.',
    };
  }

  if (nextStatus !== 'draft' && nextStatus !== 'submitted') {
    return { ok: false, message: 'وضعیت درخواستی نامعتبر است.' };
  }

  return { ok: true };
}
