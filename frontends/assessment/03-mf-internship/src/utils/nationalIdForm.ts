const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function iranNationalIdDigitsOnly(raw: unknown): string {
  if (raw == null) return '';
  const s = String(raw).trim();
  let digits = '';
  for (const c of s) {
    const fa = FA_DIGITS.indexOf(c);
    if (fa >= 0) {
      digits += String(fa);
      continue;
    }
    const ar = AR_DIGITS.indexOf(c);
    if (ar >= 0) {
      digits += String(ar);
      continue;
    }
    if (c >= '0' && c <= '9') digits += c;
  }
  return digits;
}
