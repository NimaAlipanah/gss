/**
 * قوانین نمایش پرونده در GET ?scope=mine برای session سطح مدرسه.
 * پیش‌نویس‌ها permit_requests ندارند؛ باید با school_org_path دیده شوند.
 * ردیف‌های قدیمی بدون path (تا قبل از backfill) برای همان manager بازیابی می‌شوند.
 */
export function timingCaseVisibleInSchoolMineScope(input: {
  status: string;
  schoolOrgPath: string;
  activeSchoolOrgPath: string;
  /** آیا permit_request با schoolOrgPath مدرسهٔ فعال دارد؟ */
  hasPermitForActiveSchool: boolean;
}): boolean {
  const casePath = String(input.schoolOrgPath || '').trim();
  const activePath = String(input.activeSchoolOrgPath || '').trim();
  const isDraft = String(input.status || '').trim().toLowerCase() === 'draft';

  if (casePath && activePath && casePath === activePath) return true;
  if (input.hasPermitForActiveSchool) return true;

  // پیش‌نویس قدیمی بدون path ستونی و بدون PR
  if (isDraft && !casePath && !input.hasPermitForActiveSchool) return true;

  return false;
}
