const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function unicodeDigitsToAscii(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

/** نرمال‌سازی به حداکثر ۱۱ رقم لاتین (پیش از اعتبارسنجی موبایل ایران). */
export function normalizeIranMobileDigits(raw: unknown): string {
  let d = unicodeDigitsToAscii(raw).replace(/\D/g, '');
  if (d.startsWith('98') && d.length >= 12) d = `0${d.slice(2)}`;
  else if (d.startsWith('989') && d.length === 12) d = `0${d.slice(3)}`;
  else if (d.startsWith('9') && d.length === 10) d = `0${d}`;
  return d.slice(0, 11);
}

/** موبایل ایران: دقیقاً ۱۱ رقم با پیش‌شماره ۰۹. */
export function isValidIranMobileDigits(digits: string): boolean {
  return /^09\d{9}$/.test(digits);
}
