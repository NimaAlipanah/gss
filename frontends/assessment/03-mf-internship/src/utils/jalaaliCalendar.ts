/**
 * تبدیل تاریخ جلالی ↔ میلادی — `jalaali-js`
 */
// @ts-expect-error — بدون @types رسمی
import jalaali from 'jalaali-js';

export type JalaliParts = { year: number; month: number; day: number };
export type GregorianParts = { year: number; month: number; day: number };

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliParts {
  const j = jalaali.toJalaali(gy, gm, gd);
  return { year: j.jy, month: j.jm, day: j.jd };
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianParts {
  const g = jalaali.toGregorian(jy, jm, jd);
  return { year: g.gy, month: g.gm, day: g.gd };
}

export function formatGregorianYMD(g: GregorianParts): string {
  return `${String(g.year).padStart(4, '0')}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

export function normalizeAsciiDigits(value: string): string {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .trim();
}

export function formatJalaliSlash(j: JalaliParts): string {
  return `${String(j.year).padStart(4, '0')}/${String(j.month).padStart(2, '0')}/${String(j.day).padStart(2, '0')}`;
}

const JALALI_YEAR_MIN = 1200;
const JALALI_YEAR_MAX = 1600;
const GREGORIAN_YEAR_MIN = 1700;

function isJalaliYear(y: number): boolean {
  return y >= JALALI_YEAR_MIN && y <= JALALI_YEAR_MAX;
}

export function parseGregorianYMD(value: string): GregorianParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  if (isJalaliYear(year)) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const j = jalaali.toJalaali(year, month, day);
  const back = jalaali.toGregorian(j.jy, j.jm, j.jd);
  if (back.gy !== year || back.gm !== month || back.gd !== day) return null;
  return { year, month, day };
}

function parseGregorianParts(y: number, m: number, d: number): GregorianParts | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < GREGORIAN_YEAR_MIN) return null;
  const j = jalaali.toJalaali(y, m, d);
  const back = jalaali.toGregorian(j.jy, j.jm, j.jd);
  if (back.gy !== y || back.gm !== m || back.gd !== d) return null;
  return { year: y, month: m, day: d };
}

function partsFromYyyymmdd(n: number): JalaliParts | null {
  const jy = Math.floor(n / 10000);
  const jm = Math.floor((n % 10000) / 100);
  const jd = n % 100;
  if (!jalaali.isValidJalaaliDate(jy, jm, jd)) return null;
  return { year: jy, month: jm, day: jd };
}

export function parseJalaliSlash(input: string): JalaliParts | null {
  const raw = normalizeAsciiDigits(input);
  const compact = /^(\d{8})$/.exec(raw);
  if (compact) {
    const n = parseInt(compact[1], 10);
    const jy = Math.floor(n / 10000);
    if (!isJalaliYear(jy)) return null;
    return partsFromYyyymmdd(n);
  }
  const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(raw);
  if (!m) return null;
  const jy = parseInt(m[1], 10);
  const jm = parseInt(m[2], 10);
  const jd = parseInt(m[3], 10);
  if (!isJalaliYear(jy) || !jalaali.isValidJalaaliDate(jy, jm, jd)) return null;
  return { year: jy, month: jm, day: jd };
}

export function parseBirthDateFormValue(value: string): JalaliParts | null {
  const raw = normalizeAsciiDigits(value);
  if (!raw) return null;

  const iso = parseGregorianYMD(raw);
  if (iso) return gregorianToJalali(iso.year, iso.month, iso.day);

  const dashJalali = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw);
  if (dashJalali) {
    const jy = parseInt(dashJalali[1], 10);
    const jm = parseInt(dashJalali[2], 10);
    const jd = parseInt(dashJalali[3], 10);
    if (isJalaliYear(jy) && jalaali.isValidJalaaliDate(jy, jm, jd)) {
      return { year: jy, month: jm, day: jd };
    }
  }

  const slash = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(raw);
  if (slash) {
    const y = parseInt(slash[1], 10);
    const mo = parseInt(slash[2], 10);
    const d = parseInt(slash[3], 10);
    if (y >= GREGORIAN_YEAR_MIN) {
      const g = parseGregorianParts(y, mo, d);
      if (g) return gregorianToJalali(g.year, g.month, g.day);
    }
    if (isJalaliYear(y) && jalaali.isValidJalaaliDate(y, mo, d)) {
      return { year: y, month: mo, day: d };
    }
  }

  return parseJalaliSlash(raw);
}

export function formatBirthDateForDisplay(value: unknown, toPersianDigits?: (s: string) => string): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const j = parseBirthDateFormValue(raw);
  if (j) {
    const slash = formatJalaliSlash(j);
    return toPersianDigits ? toPersianDigits(slash) : slash;
  }
  return raw;
}

export function gregorianYmdFromJalali(jy: number, jm: number, jd: number): string {
  return formatGregorianYMD(jalaliToGregorian(jy, jm, jd));
}
