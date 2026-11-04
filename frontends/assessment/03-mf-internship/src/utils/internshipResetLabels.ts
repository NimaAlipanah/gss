const PERMIT_STATUS_FA: Record<string, string> = {
  IN_PROGRESS: 'در جریان',
  ISSUED: 'مجوز صادر شد',
  REJECTED: 'رد شده',
  NO_PERMIT_REQUIRED: 'بدون نیاز به مجوز',
  DRAFT: 'پیش‌نویس',
  COMPLETED: 'پایان‌یافته',
};

const CASE_STATUS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  in_progress: 'در جریان',
  submitted: 'ارسال‌شده',
  approved: 'تایید شده',
  rejected: 'رد شده',
};

const LOCATION_STATUS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال‌شده',
  approved: 'تأییدشده',
  returned: 'بازگشت برای اصلاح',
  rejected: 'ردشده',
};

export function internshipPermitStatusFa(status: string): string {
  const key = String(status || '').trim();
  return PERMIT_STATUS_FA[key] || PERMIT_STATUS_FA[key.toUpperCase()] || key || '—';
}

export function internshipCaseStatusFa(status: string): string {
  return CASE_STATUS_FA[String(status || '').trim()] || String(status || '—');
}

export function internshipLocationRegistrationStatusFa(status: string): string {
  const key = String(status || '').trim().toLowerCase();
  return LOCATION_STATUS_FA[key] || String(status || '—');
}

const CLASSIFICATION_STATUS_FA: Record<string, string> = {
  classification_complete: 'کلاس‌بندی تکمیل‌شده',
  draft: 'پیش‌نویس',
  end_draft_saved: 'پیش‌نویس ذخیره‌شده',
  ready_for_staff: 'آماده تخصیص نیرو',
  end_class_ready_for_staff: 'آماده تخصیص نیرو',
  supervisor_assigned: 'سرپرست تعیین‌شده',
  class_created: 'کلاس ایجاد‌شده',
  course_selected: 'دوره انتخاب‌شده',
  active: 'فعال',
  archived: 'بایگانی',
  unknown: 'نامشخص',
};

export function internshipClassificationStatusFa(status: string): string {
  const key = String(status || '').trim().toLowerCase();
  return CLASSIFICATION_STATUS_FA[key] || String(status || '—');
}

const STAFF_ASSIGNMENT_STATUS_FA: Record<string, string> = {
  not_started: 'شروع‌نشده',
  eligible: 'واجد شرایط',
  admin_draft: 'پیش‌نویس اداری',
  submitted_to_region: 'ارسال به منطقه',
  region_approved: 'تأیید و ثبت‌شده',
  region_rejected: 'رد منطقه',
  region_returned: 'بازگشت از منطقه',
  submitted_to_hrm: 'تأیید و ثبت‌شده',
  hrm_approved_locked: 'تأیید و ثبت‌شده',
  hrm_rejected: 'ردشده',
  superseded: 'منسوخ (جایگزین شده)',
  unknown: 'نامشخص',
};

export function internshipStaffAssignmentStatusFa(status: string): string {
  const key = String(status || '').trim().toLowerCase();
  return STAFF_ASSIGNMENT_STATUS_FA[key] || String(status || '—');
}

const GRADE_CERTIFICATE_STATUS_FA: Record<string, string> = {
  not_started: 'شروع نشده',
  supervisor_draft: 'پیش‌نویس مربی',
  workshop_draft: 'پیش‌نویس کارشناس',
  in_progress: 'در حال ثبت',
  pending_manager_review: 'در دست بررسی مدیر',
  returned_to_supervisor: 'بازگشت به مربی',
  manager_in_progress: 'در حال ثبت مدیر',
  manager_approved: 'تأیید نهایی',
  supervisor_submitted: 'در دست بررسی مدیر',
  supervisor_returned: 'بازگشت به مربی',
  workshop_submitted: 'ارسال کارشناس کارگاه',
  both_submitted: 'در دست بررسی مدیر',
  workshop_returned: 'بازگشت بخش کارشناس',
};

export function internshipGradeCertificateStatusFa(status: string): string {
  const key = String(status || '').trim().toLowerCase();
  return GRADE_CERTIFICATE_STATUS_FA[key] || String(status || '—');
}

export function internshipPeriodLocationFa(
  periodType: unknown,
  locationScope: unknown,
  courseRoute?: unknown,
): string {
  const pt = String(periodType || '').trim();
  const ls = String(locationScope || '').trim();
  const ptFa = pt === 'summer' ? 'تابستان' : pt === 'during_year' ? 'ضمن سال' : pt || '';
  const lsFa =
    ls === 'inside_school' ? 'داخل هنرستان' : ls === 'outside_school' ? 'خارج هنرستان' : ls || '';
  if (ptFa || lsFa) {
    if (!ptFa) return lsFa;
    if (!lsFa) return ptFa;
    return `${ptFa} · ${lsFa}`;
  }
  const cr = String(courseRoute || '').trim();
  if (cr === 'full') return 'مسیر کامل';
  if (cr === 'direct') return 'ثبت مستقیم';
  return cr || '—';
}
