/** نرمال‌سازی کد ملی ایران: ارقام فارسی/عربی/انگلیسی، فقط رقم، بدون کاراکتر اضافه. */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeNationalIdDigits(input: unknown): string {
  return String(input ?? '')
    .trim()
    .replace(/[۰-۹]/g, (ch) => String(FA_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(AR_DIGITS.indexOf(ch)))
    .replace(/\D/g, '');
}

/**
 * کاندیدهای جستجو: ۱۰ رقم کامل، و اگر ۹ رقم بود یک صفر جلو (صفر ابتدای کد ملی که اغلب جا می‌افتد).
 * کد ۸ رقمی هنرجو را به ۱۰ رقم پد نمی‌کنیم تا شناسه اشتباه ساخته نشود.
 */
export function nationalIdLookupCandidates(input: unknown): string[] {
  const digits = normalizeNationalIdDigits(input);
  const out: string[] = [];
  const add = (value: string) => {
    if (/^\d{10}$/.test(value) && !out.includes(value)) out.push(value);
  };
  add(digits);
  if (digits.length === 9) add(`0${digits}`);
  return out;
}

/** اولین کد ملی ۱۰ رقمی معتبر برای استعلام؛ در غیر این صورت تهی. */
export function resolveNationalId10(input: unknown): string {
  return nationalIdLookupCandidates(input)[0] || '';
}

/**
 * شناسه ارسالی به سیدا به‌عنوان StudentId:
 * کد ملی ایرانی ۱۰ رقم، یا شناسه یکتای اتباع ۸ تا ۱۲ رقم (بدون قطع ۱۱–۱۲).
 * ۹ رقم را مثل کد ملی با صفر جلو کامل می‌کند؛ ۸ رقم را به ۱۰ پد نمی‌کند.
 */
export function resolveSidaStudentIdentityCode(input: unknown): string {
  const digits = normalizeNationalIdDigits(input);
  if (!digits) return '';
  if (digits.length === 10) return digits;
  if (digits.length === 9) return `0${digits}`;
  if (digits.length >= 8 && digits.length <= 12) return digits;
  return '';
}

export function sidaStudentIdentityFormatMessage(input: unknown): string {
  const digits = normalizeNationalIdDigits(input);
  if (!digits) return 'کد ملی یا شناسه یکتای اتباع ثبت نشده است.';
  if (digits.length > 12) {
    return 'شناسه یکتای اتباع نباید بیش از ۱۲ رقم باشد.';
  }
  if (digits.length < 8) {
    return 'کد ملی باید ۱۰ رقم باشد؛ شناسه یکتای اتباع ۸ تا ۱۲ رقم است.';
  }
  return 'کد ملی یا شناسه یکتای اتباع برای سیدا معتبر نیست.';
}

/**
 * انتخاب شناسه سیدا از چند منبع.
 * ۱۱–۱۲ رقم (شناسه یکتای قطع‌نشده) بر ۱۰ رقم اولویت دارد؛ ۸ رقم فقط اگر کد بلندتر نباشد.
 */
export function pickSidaStudentIdentityCode(...candidates: unknown[]): string {
  let uniqueLong = '';
  let ten = '';
  let uniqueShort = '';
  for (const c of candidates) {
    const digits = normalizeNationalIdDigits(c);
    if (digits.length >= 11 && digits.length <= 12) {
      if (!uniqueLong) uniqueLong = digits;
      continue;
    }
    const iranian = resolveNationalId10(c);
    if (iranian) {
      if (!ten) ten = iranian;
      continue;
    }
    const sida = resolveSidaStudentIdentityCode(c);
    if (sida && !uniqueShort) uniqueShort = sida;
  }
  return uniqueLong || ten || uniqueShort;
}

export function nationalIdFormatMessage(input: unknown): string {
  const digits = normalizeNationalIdDigits(input);
  if (!digits) return 'کد ملی را وارد کنید.';
  if (digits.length === 8) {
    return 'کد ملی باید دقیقاً ۱۰ رقم باشد. کد هنرجو (۸ رقم) کافی نیست؛ کد ملی کامل را با صفر ابتدایی وارد کنید.';
  }
  if (digits.length < 10) {
    return 'کد ملی باید دقیقاً ۱۰ رقم باشد. ارقام فارسی یا انگلیسی پذیرفته می‌شود و صفر ابتدای کد را هم وارد کنید.';
  }
  if (digits.length > 10) {
    return 'کد ملی نباید بیش از ۱۰ رقم باشد.';
  }
  return 'کد ملی باید ۱۰ رقم باشد.';
}
