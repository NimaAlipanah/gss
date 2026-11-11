/** جداکننده پایدار برای ذخیره در فیلد string موجود `legal_references`. */
export const LEGAL_REF_SEP = " | ";

export const LEGAL_REF_MIN = 10;
export const LEGAL_REF_MAX = 200;

export function parseLegalRefs(value: string): string[] {
  return value
    .split(/\s*\|\s*|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinLegalRefs(refs: string[]): string {
  return refs.map((r) => r.trim()).filter(Boolean).join(LEGAL_REF_SEP);
}

/** اعتبارسنجی هر تراشه + حداقل یک مرجع برای PENDING. */
export function validateLegalRefsForPending(joined: string): string | null {
  const refs = parseLegalRefs(joined);
  if (refs.length === 0) {
    return "حداقل یک مرجع قانونی برای ارسال به مدیرکل الزامی است.";
  }
  for (const ref of refs) {
    if (ref.length < LEGAL_REF_MIN || ref.length > LEGAL_REF_MAX) {
      return `هر مرجع قانونی باید بین ${LEGAL_REF_MIN} تا ${LEGAL_REF_MAX} کاراکتر باشد.`;
    }
  }
  return null;
}
