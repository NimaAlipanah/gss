const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;

/** Convert Latin digits in any value to Persian digits. */
export function toPersianDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

/** Convert Persian/Arabic-Indic digits back to Latin digits. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632));
}

export function formatPersianNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return toPersianDigits(
    new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0,
      ...options,
    }).format(value),
  );
}
