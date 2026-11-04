/**
 * راهنمای پیش‌نمایش برای فرم‌های ویزارد پیش‌ثبت‌نام در FormEditor.
 * منطق کامل UI در MF پیش‌ثبت‌نام است؛ اینجا فقط توضیح برای طراح فرم است.
 * با `resolvePreregWizardLayoutKind` / `extensions.preregWizard.stepKind` در فرانت هم‌خوان نگه دارید.
 */
export function preRegistrationWizardPreviewHint(formKey: string | undefined): string | null {
  if (!formKey || !formKey.startsWith('pre_registration.wizard_')) {
    return null;
  }
  const hints: Record<string, string> = {
    'pre_registration.wizard_00_senjesh_entry':
      'گام سنجش: UI سفارشی (رادیو وضعیت) علاوه بر فیلدهای spec.',
    'pre_registration.wizard_01_student_profile':
      'بلوک تصویر پرسنلی از extensions.studentPortrait بالای فیلدها رندر می‌شود (پنل جدا در همین پیش‌نمایش).',
    'pre_registration.wizard_02_registration_track': 'مسیر ثبت‌نامی؛ در صورت نیاز شاخه‌های شرطی در ویزارد.',
    'pre_registration.wizard_03_insurance_books':
      'گام اطلاع‌رسانی بیمه/کتاب: چیدمان کارت‌محور؛ فیلدهای spec ممکن است بخشی مخفی/پیش‌فرض داشته باشند.',
    'pre_registration.wizard_04_school_selection':
      'انتخاب مدرسه: UI سفارشی (استان/منطقه/کارت مدارس) — فقط بخشی از فیلدها در حلقهٔ جنریک تکرار می‌شود.',
    'pre_registration.wizard_04b_shahed_scoring':
      'امتیاز شاهد: بدنهٔ تمام‌صفحه از extensions.shahedScoring (نه فقط sections).',
    'pre_registration.wizard_05_postal_address':
      'کد پستی و نشانی: UI سفارشی استعلام پستی + تلفن ثابت؛ با فیلدهای spec هم‌تراز است.',
    'pre_registration.wizard_06_supplementary': 'اطلاعات تکمیلی: زیرمجموعهٔ فیلدهای رندرشده در UI فعلی.',
    'pre_registration.wizard_07_preview': 'پیش‌نمایش نهایی: بلوک‌های تأیید و خلاصهٔ شاهد؛ با spec ترکیب شده است.',
    'pre_registration.wizard_08_shahed_ethical_charter':
      'منشور اخلاقی: بدنهٔ تمام‌صفحه از extensions.shahedEthicalCharter.',
  };
  return hints[formKey] ?? `فرم ویزارد (${formKey}): بخشی از چیدمان در MF پیش‌ثبت‌نام سفارشی است؛ علاوه بر فیلدهای sections.`;
}
