import { gregorianToJalali, parseIsoDate, JALALI_MONTH_NAMES } from '../input/dateCalendar';
import type { BooleanCellTextKind, SpecComponent, SpecServiceRefOrMany, SpecServiceRefSingle } from '../../../types';



export function firstServiceRef(s: SpecServiceRefOrMany | null | undefined): SpecServiceRefSingle | undefined {
    if (s == null) return undefined;
    return Array.isArray(s) ? s[0] : s;
}


const DEFAULT_TABLE_PAGE_SIZES = [10, 25, 50, 100] as const;

export function isTablePaginationActive(component: SpecComponent): boolean {
  return component.kind === 'table' && component.pagination?.active === true;
}

export function tablePaginationOptionsList(component: SpecComponent): number[] {
  const opts = component.pagination?.options;
  if (!Array.isArray(opts) || opts.length === 0) return [...DEFAULT_TABLE_PAGE_SIZES];
  const nums = opts
    .map((x) => (typeof x === 'number' ? x : Number(String(x).replace(/,/g, '').replace(/\s/g, ''))))
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : [...DEFAULT_TABLE_PAGE_SIZES];
}

export function tablePaginationDefaultPageSize(component: SpecComponent): number {
  return tablePaginationOptionsList(component)[0] ?? 10;
}


const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function toPersianDigits(s: string): string {
  return s.replace(/\d/g, (d) => PERSIAN_DIGITS[parseInt(d, 10)] ?? d);
}

/** ISO → `۲۸ خرداد ۱۴۰۵` با نام ماه شمسی */
export function formatAsShamsiDateLongCell(value: unknown): string {
  if (value == null || value === '') return '';
  const s = String(value).trim();
  if (!s) return '';
  const t = Date.parse(s);
  if (Number.isNaN(t)) {
    const g = parseIsoDate(s.slice(0, 10));
    if (!g) return s;
    const j = gregorianToJalali(g.year, g.month, g.day);
    const monthName = JALALI_MONTH_NAMES[j.month - 1] ?? '';
    return `${toPersianDigits(String(j.day))} ${monthName} ${toPersianDigits(String(j.year))}`.trim();
  }
  const d = new Date(t);
  const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const monthName = JALALI_MONTH_NAMES[j.month - 1] ?? '';
  return `${toPersianDigits(String(j.day))} ${monthName} ${toPersianDigits(String(j.year))}`.trim();
}

/** ISO (با یا بدون زمان) یا `YYYY-MM-DD` → `۱۴۰۴/۰۱/۰۵` با ارقام فارسی؛ روز بر اساس منطقهٔ زمانی محلی کاربر */
export function formatAsShamsiDateCell(value: unknown): string {
  if (value == null || value === '') return '';
  const s = String(value).trim();
  if (!s) return '';
  const t = Date.parse(s);
  if (!Number.isNaN(t)) {
    const d = new Date(t);
    const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const raw = `${j.year}/${String(j.month).padStart(2, '0')}/${String(j.day).padStart(2, '0')}`;
    return toPersianDigits(raw);
  }
  const g = parseIsoDate(s.slice(0, 10));
  if (!g) return s;
  const j = gregorianToJalali(g.year, g.month, g.day);
  const raw = `${j.year}/${String(j.month).padStart(2, '0')}/${String(j.day).padStart(2, '0')}`;
  return toPersianDigits(raw);
}

/** مثل شمسی تاریخ + ساعت:دقیقه محلی با ارقام فارسی */
export function formatAsShamsiDateTimeCell(value: unknown): string {
  if (value == null || value === '') return '';
  const s = String(value).trim();
  const t = Date.parse(s);
  if (Number.isNaN(t)) return s;
  const d = new Date(t);
  const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const datePart = `${j.year}/${String(j.month).padStart(2, '0')}/${String(j.day).padStart(2, '0')}`;
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${toPersianDigits(datePart)} ${toPersianDigits(hm)}`;
}

/** مقدار سلول را به وضعیت بولین تفسیر می‌کند؛ `null` = ناشناخته/خالی */
export function parseTruthyCellBoolean(value: unknown): boolean | null {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  if (value == null || value === '') return null;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
    if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  }
  return null;
}

/**
 * نمایش متنی بولین طبق اسپک جدول.
 * `boolean_active` → فعال / غیرفعال (پیش‌فرض)؛ `boolean_yes_no` → بله / خیر.
 */
export function formatBooleanCellString(
  value: unknown,
  kind: BooleanCellTextKind,
  labels?: { trueLabel?: string; falseLabel?: string },
): string {
  const v = parseTruthyCellBoolean(value);
  const defaults =
    kind === 'boolean_yes_no'
      ? { t: 'بله', f: 'خیر' }
      : { t: 'فعال', f: 'غیرفعال' };
  if (v === null) return '—';
  return v ? (labels?.trueLabel ?? defaults.t) : (labels?.falseLabel ?? defaults.f);
}
