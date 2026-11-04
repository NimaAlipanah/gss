/**
 * ثابت‌های دامنهٔ کارورزی/کارآموزی — پورت‌شده از پروتوتایپ تاییدشده.
 * منبع: legacy-prototype/helper/config/constants.js
 */

export interface Option {
  value: string;
  label: string;
}

export const PERIOD_TYPES: Option[] = [
  { value: 'during_year', label: 'ضمن سال' },
  { value: 'summer', label: 'تابستان' },
];

export const LOCATION_SCOPES: Option[] = [
  { value: 'inside_school', label: 'داخل هنرستان' },
  { value: 'outside_school', label: 'خارج هنرستان' },
];

/** مسیر تأیید مدیر در ثبت محل — از placementMode/workplaceLocationScope */
export const LOCATION_APPROVAL_PATH_OPTIONS: Option[] = [
  { value: 'inside_school', label: 'تأیید داخل هنرستان' },
  { value: 'outside_school', label: 'تأیید خارج هنرستان' },
];

/** زمینه کاری مرکز — هم‌تراز form-spec ثبت محل */
export const ACTIVITY_FIELD_OPTIONS: Option[] = [
  { value: 'فناوری اطلاعات', label: 'فناوری اطلاعات' },
  { value: 'مهندسی', label: 'مهندسی' },
  { value: 'هنر', label: 'هنر' },
  { value: 'صنعت', label: 'صنعت' },
  { value: 'خدمات', label: 'خدمات' },
  { value: 'بهداشت', label: 'بهداشت' },
  { value: 'کشاورزی', label: 'کشاورزی' },
  { value: 'مالی', label: 'مالی' },
];

export const GRADE_OPTIONS: Option[] = [
  { value: '11', label: 'پایه یازدهم' },
  { value: '12', label: 'پایه دوازدهم' },
];

/** جنسیت مشمولین مجوز — در form_data به‌صورت studentGender ذخیره می‌شود. */
export const STUDENT_GENDER_OPTIONS: Option[] = [
  { value: 'male', label: 'پسر' },
  { value: 'female', label: 'دختر' },
  { value: 'both', label: 'هر دو (مختلط)' },
];

export const MAJORS = [
  'کامپیوتر',
  'الکترونیک',
  'برق',
  'مکانیک',
  'معماری',
  'گرافیک',
  'حسابداری',
  'آشپزی',
  'تاسیسات',
  'صنایع چوب',
] as const;

export const MAJOR_BRANCHES: Option[] = [
  { value: 'industry', label: 'صنعت' },
  { value: 'art', label: 'هنر' },
  { value: 'services', label: 'خدمات' },
  { value: 'agriculture', label: 'کشاورزی' },
];

export const MAJORS_BY_BRANCH: Record<string, string[]> = {
  industry: [MAJORS[0], MAJORS[1], MAJORS[2], MAJORS[3], MAJORS[4], MAJORS[8], MAJORS[9]],
  art: [MAJORS[5]],
  services: [MAJORS[6]],
  agriculture: [MAJORS[7]],
};

export const MAJOR_TO_BRANCH: Record<string, string> = Object.keys(MAJORS_BY_BRANCH).reduce(
  (map, branchKey) => {
    (MAJORS_BY_BRANCH[branchKey] || []).forEach((major) => {
      map[major] = branchKey;
    });
    return map;
  },
  {} as Record<string, string>,
);

export const COURSE_CODES: Record<string, string> = {
  کامپیوتر: 'CS101',
  الکترونیک: 'EE203',
  برق: 'EE105',
  مکانیک: 'ME302',
  معماری: 'AR401',
  گرافیک: 'GR504',
  حسابداری: 'AC607',
  آشپزی: 'CO702',
  تاسیسات: 'HVAC801',
  'صنایع چوب': 'W090',
};

/** ساعت استاندارد پیش‌فرض هر رشته (بدون منبع دادهٔ هنرجو در پایلوت). */
export const DEFAULT_COURSE_HOURS = 280;

export const PERIOD_LABELS: Record<string, string> = PERIOD_TYPES.reduce(
  (m, o) => ((m[o.value] = o.label), m),
  {} as Record<string, string>,
);

export const LOCATION_LABELS: Record<string, string> = LOCATION_SCOPES.reduce(
  (m, o) => ((m[o.value] = o.label), m),
  {} as Record<string, string>,
);

export const STUDENT_GENDER_LABELS: Record<string, string> = STUDENT_GENDER_OPTIONS.reduce(
  (m, o) => ((m[o.value] = o.label), m),
  {} as Record<string, string>,
);

/** سال‌های تحصیلی قابل فیلتر در گزارش تحلیلی */
export const ACADEMIC_YEAR_OPTIONS: Option[] = [
  { value: '1404-1405', label: '۱۴۰۴–۱۴۰۵' },
  { value: '1405-1406', label: '۱۴۰۵–۱۴۰۶' },
];

/** گروه‌بندی محور زمان در نمودار روند گزارش */
export const ANALYTICS_TIME_BUCKET_OPTIONS: Option[] = [
  { value: 'day', label: 'روزانه' },
  { value: 'week', label: 'هفتگی (شنبه–جمعه)' },
  { value: 'month', label: 'ماهانه' },
];

export const BRANCH_LABELS: Record<string, string> = MAJOR_BRANCHES.reduce(
  (m, o) => ((m[o.value] = o.label), m),
  {} as Record<string, string>,
);

/** برچسب/رنگ وضعیت‌های آیتم مجوز (هم‌تراز با state‌های فلو). */
export const ITEM_STATE_META: Record<
  string,
  { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }
> = {
  draft_stage_1: { label: 'پیش‌نویس', color: 'warning' },
  pending_stage_1: { label: 'در انتظار بررسی منطقه', color: 'info' },
  pending_stage_2: { label: 'در انتظار بررسی استان', color: 'info' },
  pending_stage_3: { label: 'در انتظار بررسی ستاد', color: 'info' },
  needs_correction_stage_1: { label: 'نیازمند اصلاح (منطقه)', color: 'warning' },
  needs_correction_stage_2: { label: 'نیازمند اصلاح (استان)', color: 'warning' },
  needs_correction_stage_3: { label: 'نیازمند اصلاح (ستاد)', color: 'warning' },
  needs_manager_correction: { label: 'بازگشت برای اصلاح مدیر', color: 'warning' },
  approved_final: { label: 'تاییدشده / صادر شد', color: 'success' },
  no_permit_required: { label: 'بدون نیاز به مجوز', color: 'success' },
  rejected_at_any_stage: { label: 'ردشده', color: 'error' },
  cancelled_by_manager: { label: 'لغوشده', color: 'default' },
};

export function itemStateMeta(state: string): { label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' } {
  return ITEM_STATE_META[state] || { label: state || '—', color: 'default' };
}
