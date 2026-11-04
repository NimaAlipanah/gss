import { jalaliYearFromGregorian } from './shamsiCalendar.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function birthMetaRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

/** سال تولد شمسی از رشتهٔ تاریخ — برای fallback (meta، profile، location). */
export function extractBirthYearFromDateString(value: unknown): string {
  const raw = str(value);
  if (!raw) return '';

  const jalaliSlash = /^(\d{4})\/\d{1,2}\/\d{1,2}/.exec(raw);
  if (jalaliSlash) return jalaliSlash[1]!;

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (iso) {
    return String(jalaliYearFromGregorian(Number(iso[1]), Number(iso[2]), Number(iso[3])));
  }

  const compact = raw.replace(/\D/g, '');
  if (compact.length === 8 && /^\d{8}$/.test(compact)) {
    return compact.slice(0, 4);
  }

  if (/^\d{4}$/.test(raw)) return raw;

  return '';
}

function shamsiYearFromMeta(meta: Record<string, unknown>): string {
  const shamsiRaw = str(meta.Birthdate_shamsi ?? meta.birthdate_shamsi ?? meta.BirthDate_shamsi);
  const shamsiDigits = shamsiRaw.replace(/\D/g, '');
  if (shamsiDigits.length >= 4) {
    const year = shamsiDigits.slice(0, 4);
    if (/^\d{4}$/.test(year)) return year;
  }
  const yearOnly = str(meta.BirthYear ?? meta.birthYear);
  if (/^\d{4}$/.test(yearOnly)) return yearOnly;
  return '';
}

/** سال تولد شمسی از پاسخ موجود GET /persons/:id/full (birthDate + birthMeta). */
export function resolveBirthYearFromPersonHomo(birthDate: unknown, birthMeta: unknown): string {
  const meta = birthMetaRecord(birthMeta);
  if (meta) {
    const fromMeta = shamsiYearFromMeta(meta);
    if (fromMeta) return fromMeta;
  }
  return extractBirthYearFromDateString(birthDate);
}
