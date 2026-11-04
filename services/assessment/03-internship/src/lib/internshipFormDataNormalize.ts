/**
 * نرمال‌سازی form_data — یک کلید canonical برای فیلدهای پرتکرار (مثل جنسیت).
 * جلوگیری از باگ «gender» vs «studentGender» در analytics و گزارش‌ها.
 */
function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type NormalizedStudentGender = 'male' | 'female' | 'both' | '';

const MALE_TOKENS = new Set(['male', 'm', '1', 'boy', 'پسر', 'مرد']);
const FEMALE_TOKENS = new Set(['female', 'f', '2', 'girl', 'دختر', 'زن']);
const BOTH_TOKENS = new Set(['both', 'mixed', 'all', 'هر دو', 'مختلط']);

export function normalizeStudentGenderToken(raw: unknown): NormalizedStudentGender {
  const v = str(raw).toLowerCase();
  if (!v) return '';
  if (MALE_TOKENS.has(v)) return 'male';
  if (FEMALE_TOKENS.has(v)) return 'female';
  if (BOTH_TOKENS.has(v)) return 'both';
  return '';
}

/** form_data محل کارورزی — همیشه studentGender + gender mirror */
export function normalizeLocationFormData(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const fd = { ...input };
  const fromStudent = normalizeStudentGenderToken(fd.studentGender);
  const fromGender = normalizeStudentGenderToken(fd.gender);
  const canonical = fromStudent || fromGender;
  if (canonical) {
    fd.studentGender = canonical;
    fd.gender = canonical;
  }
  if (fd.orgAddress != null) {
    fd.internshipLocationAddress = str(fd.internshipLocationAddress) || str(fd.orgAddress);
  }
  return fd;
}

export function resolveConsentLetterStatus(formData: Record<string, unknown> | null | undefined): {
  status: string;
  hasConsent: boolean;
} {
  const fd = formData && typeof formData === 'object' ? formData : {};
  // محل داخل هنرستان (اختصاص مدیر / کلاس‌بندی داخل) — آپلود رضایت‌نامه لازم نیست
  const insideSchool =
    fd.consentNotRequired === true ||
    str(fd.consentWaivedReason) === 'inside_school_manager_assign' ||
    str(fd.placementMode) === 'inside_school_classify' ||
    str(fd.workplaceLocationScope) === 'inside_school';
  if (insideSchool) {
    return { hasConsent: true, status: 'لازم نیست (داخل هنرستان)' };
  }
  const hasFile =
    Boolean(str(fd.consentLetterFile)) ||
    Boolean(str(fd.consentFileUrl)) ||
    Boolean(str(fd.consentLetterName));
  return {
    hasConsent: hasFile,
    status: hasFile ? 'بارگذاری شده' : 'ندارد',
  };
}

export type ManagerWorkplaceScope = 'inside_school' | 'outside_school';

/** همان قاعدهٔ تأیید مدیر: workplaceLocationScope، سپس placementMode، سپس orgType=school. */
export function resolveManagerWorkplaceScope(input: {
  workplaceLocationScope?: unknown;
  placementMode?: unknown;
  orgType?: unknown;
}): ManagerWorkplaceScope {
  const scope = str(input.workplaceLocationScope);
  if (scope === 'inside_school') return 'inside_school';
  if (scope === 'outside_school') return 'outside_school';
  if (str(input.placementMode) === 'inside_school_classify') return 'inside_school';
  if (str(input.orgType).toLowerCase() === 'school') return 'inside_school';
  return 'outside_school';
}

/** «هنرستان فلان» — اگر نام خودش با هنرستان شروع شده باشد تکرار نمی‌شود. */
export function formatArtSchoolCertificatePlace(schoolName: unknown): string {
  const name = str(schoolName);
  if (!name || name === '—' || name === '-') return '';
  if (/^هنرستان(?:\s|$)/u.test(name)) return name;
  return `هنرستان ${name}`;
}

function hasStudentWorkplaceSignal(input: {
  workplaceLocationScope?: unknown;
  placementMode?: unknown;
  orgType?: unknown;
}): boolean {
  const scope = str(input.workplaceLocationScope);
  if (scope === 'inside_school' || scope === 'outside_school') return true;
  if (str(input.placementMode) === 'inside_school_classify') return true;
  return str(input.orgType).toLowerCase() === 'school';
}

/**
 * جای «در محل» گواهی.
 * اول نوع تأیید محل خود هنرجو؛ اگر ثبت محل نداشته باشد، محل کلاس.
 * داخل: نام هنرستان با پیشوند. خارج: نام محل تأییدشده، نه آدرس و نه نام مدرسه.
 */
export function formatCertificateInternshipLocation(input: {
  workplaceLocationScope?: unknown;
  placementMode?: unknown;
  orgType?: unknown;
  orgName?: unknown;
  schoolName?: unknown;
  classLocationScope?: unknown;
}): string {
  const classScope = str(input.classLocationScope);
  const scope = hasStudentWorkplaceSignal(input)
    ? resolveManagerWorkplaceScope(input)
    : classScope === 'inside_school' || classScope === 'outside_school'
      ? classScope
      : resolveManagerWorkplaceScope(input);
  if (scope === 'inside_school') {
    return formatArtSchoolCertificatePlace(input.schoolName);
  }
  const place = str(input.orgName);
  if (!place || place === '—' || place === '-') return '';
  return place;
}

export function resolveInternshipLocationAddress(
  formData: Record<string, unknown> | null | undefined,
  orgName?: string,
): string {
  const fd = formData && typeof formData === 'object' ? formData : {};
  const candidates = [
    fd.internshipLocationAddress,
    fd.orgAddress,
    fd.workplaceAddress,
    fd.address,
    fd.companyAddress,
    orgName,
  ];
  for (const c of candidates) {
    const v = str(c);
    if (v) return v;
  }
  return '—';
}

export function mergePersistedFormData(
  existing: Record<string, unknown> | null | undefined,
  patch: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  const base = existing && typeof existing === 'object' ? { ...existing } : {};
  const next = patch && typeof patch === 'object' ? patch : {};
  return { ...base, ...next };
}
