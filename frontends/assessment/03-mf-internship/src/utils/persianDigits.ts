const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** منطقهٔ زمانی رسمی نمایش در UI کارورزی */
export const TEHRAN_TIME_ZONE = 'Asia/Tehran';

/** تقویم شمسی + ارقام فارسی */
export const PERSIAN_DISPLAY_LOCALE = 'fa-IR-u-ca-persian';

const TEHRAN_OFFSET = '+03:30';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function wallIsoFromUtcDateParts(d: Date): string {
  return (
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`
  );
}

function normalizeWallString(raw: string): string {
  return raw
    .replace(' ', 'T')
    .replace(/\.\d{4,6}$/, (m) => m.slice(0, 4))
    .replace(/\.\d$/, (m) => `${m}00`)
    .replace(/\.\d\d$/, (m) => `${m}0`);
}

/** ISO UTC از API بدون پسوند zone (مثلاً 2026-07-07T17:33:06.000) */
function isUtcApiIsoWithoutZone(raw: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/i.test(raw);
}

/** تبدیل ورودی به epoch UTC — برای نمایش و مرتب‌سازی یکسان */
export function parseInstantToUtcMs(value: unknown): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return null;
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : ms;
  }
  // PG internship: «2026-07-07 21:03:06» = دیوار تهران
  if (/^\d{4}-\d{2}-\d{2}\s/.test(raw)) {
    const ms = Date.parse(`${normalizeWallString(raw)}${TEHRAN_OFFSET}`);
    return Number.isNaN(ms) ? null : ms;
  }
  // API internship: ISO UTC بدون Z
  if (isUtcApiIsoWithoutZone(raw)) {
    const ms = Date.parse(`${raw}Z`);
    return Number.isNaN(ms) ? null : ms;
  }
  const ms = Date.parse(`${normalizeWallString(raw)}${TEHRAN_OFFSET}`);
  return Number.isNaN(ms) ? null : ms;
}

export function parseInstantToUtcIso(value: unknown): string | null {
  const ms = parseInstantToUtcMs(value);
  return ms == null ? null : new Date(ms).toISOString();
}

/** نرمال‌سازی instant — TIMESTAMP بدون TZ = ساعت تهران؛ ISO با Z = UTC واقعی */
export function normalizeInstantForTehranDisplay(value: unknown): string | null {
  return parseInstantToUtcIso(value);
}

export function toPersianDigits(input: string | number | null | undefined): string {
  if (input == null || input === '') return '';
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

/** ارقام فارسی/عربی → ASCII (برای استعلام کد رسید) */
export function toAsciiDigits(input: string | number | null | undefined): string {
  if (input == null || input === '') return '';
  return String(input)
    .replace(/[۰-۹]/g, (ch) => String(FA_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

function formatWithIntl(date: Date, opts: Intl.DateTimeFormatOptions): string {
  const formatted = new Intl.DateTimeFormat(PERSIAN_DISPLAY_LOCALE, {
    timeZone: TEHRAN_TIME_ZONE,
    ...opts,
  }).format(date);
  return toPersianDigits(formatted);
}

/**
 * fa-IR-u-ca-persian گاهی timeZone را برای ساعت نادیده می‌گیرد (نمایش UTC).
 * تاریخ شمسی + ساعت جدا با en-GB و Asia/Tehran.
 */
function formatTehranJalaliDateTime(ms: number, withSeconds = true): string {
  const d = new Date(ms);
  const datePart = new Intl.DateTimeFormat(PERSIAN_DISPLAY_LOCALE, {
    timeZone: TEHRAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const timeOpts: Intl.DateTimeFormatOptions = {
    timeZone: TEHRAN_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  };
  if (withSeconds) timeOpts.second = '2-digit';
  const timePart = new Intl.DateTimeFormat('en-GB', timeOpts).format(d);
  return toPersianDigits(`${datePart}، ${timePart}`);
}

/** ISO / timestamp → «۱۴۰۵/۰۳/۱۷، ۱۹:۵۴:۴۱» (شمسی + ساعت تهران) */
export function formatPersianDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const raw = String(iso).trim();
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return toPersianDigits(raw);
  const ms = parseInstantToUtcMs(raw);
  if (ms == null) return toPersianDigits(raw);
  return formatTehranJalaliDateTime(ms, true);
}

/** فقط تاریخ شمسی (بدون ساعت) */
export function formatPersianDateOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  const raw = String(iso).trim();
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) {
    return toPersianDigits(raw.split(/\s+/)[0] || raw);
  }
  const norm = normalizeInstantForTehranDisplay(iso);
  const d = new Date(norm ?? iso);
  if (Number.isNaN(d.getTime())) return toPersianDigits(raw);
  return formatWithIntl(d, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

/** فقط ساعت در تهران */
export function formatPersianTimeOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = parseInstantToUtcMs(iso);
  if (ms == null) return '—';
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: TEHRAN_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
  return toPersianDigits(timePart);
}

export function coerceToDate(value: unknown): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return null;
  if (/^\d+$/.test(raw) && raw.length >= 10) {
    const d = new Date(Number(raw));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const norm = normalizeInstantForTehranDisplay(raw);
  if (norm) {
    const d = new Date(norm);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** ورودی انعطاف‌پذیر (ISO، timestamp، رشتهٔ شمسی) → نمایش یکدست */
export function formatPersianDateTimeFromValue(value: unknown): string {
  if (value == null || value === '') return '—';
  const raw = String(value).trim();
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) return toPersianDigits(raw);
  const d = coerceToDate(value);
  if (!d) return raw ? toPersianDigits(raw) : '—';
  const norm = normalizeInstantForTehranDisplay(d.toISOString());
  return formatPersianDateTime(norm ?? d.toISOString());
}

export function formatPersianDateFromValue(value: unknown): string {
  if (value == null || value === '') return '—';
  const raw = String(value).trim();
  if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) {
    return toPersianDigits(raw.split(/\s+/)[0] || raw);
  }
  const d = coerceToDate(value);
  if (!d) return raw ? toPersianDigits(raw) : '—';
  return formatPersianDateOnly(d.toISOString());
}

function instantCompareMs(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = parseInstantToUtcMs(value);
  return ms == null ? 0 : ms;
}

export function compareInstantsAsc(a: string | null | undefined, b: string | null | undefined): number {
  const ta = instantCompareMs(a);
  const tb = instantCompareMs(b);
  if (!ta && !tb) return 0;
  if (!ta) return -1;
  if (!tb) return 1;
  return ta - tb;
}

export function earliestInstant(values: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestMs = Number.POSITIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const ms = instantCompareMs(value);
    if (!ms) continue;
    if (ms < bestMs) {
      bestMs = ms;
      best = parseInstantToUtcIso(value) ?? value;
    }
  }
  return best;
}

export function latestInstant(values: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestMs = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const ms = instantCompareMs(value);
    if (!ms) continue;
    if (ms > bestMs) {
      bestMs = ms;
      best = parseInstantToUtcIso(value) ?? value;
    }
  }
  return best;
}
