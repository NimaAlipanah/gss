/** حروف فارسی/عربی، ارقام فارسی/لاتین، فاصله و علائم استاندارد اداری */
const ALLOWED =
  /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9۰-۹٠-٩A-Za-z\s.,،؛:!?؟\-_()[\]«»"'/\\%+@#*&ـ‌‍]+$/u;

export function isAllowedPersianAdminText(value: string): boolean {
  if (!value) return true;
  return ALLOWED.test(value);
}

export function findUnauthorizedChars(value: string): string[] {
  const bad = new Set<string>();
  for (const ch of value) {
    if (!ALLOWED.test(ch)) bad.add(ch);
  }
  return [...bad];
}

export function sanitizePasteKeepAllowed(value: string): string {
  return [...value].filter((ch) => ALLOWED.test(ch)).join("");
}

export type FieldErrorMap = Record<string, string>;

export function summarizeFieldErrors(errors: FieldErrorMap): string[] {
  return Object.values(errors).filter(Boolean);
}
