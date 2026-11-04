import { jalaliToGregorian } from './dateCalendar';


export const DEFAULT_SHAMSI_YEAR_MIN = 1300;
export const DEFAULT_SHAMSI_YEAR_MAX = 1450;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toPersianDigits(s: string): string {
  return s.replace(/\d/g, (d) => PERSIAN_DIGITS[parseInt(d, 10)] ?? d);
}

/** شنبه = ستون اول (راست‌به‌چپ) */
export const WEEKDAY_LABELS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

/** ماه/سال داخل نوار ltr؛ خود Select راست‌چین برای متن فارسی */
export const SHAMSI_SELECT_SX = {
  width: '100%',
  minWidth: 0,
  direction: 'rtl' as const,
  '& .MuiSelect-select': {
    textAlign: 'right',
    display: 'flex',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
};

export const SHAMSI_SELECT_MENU_PROPS = {
  PaperProps: {
    sx: { direction: 'rtl' as const },
  },
  anchorOrigin: { vertical: 'bottom' as const, horizontal: 'right' as const },
  transformOrigin: { vertical: 'top' as const, horizontal: 'right' as const },
};

/** فاصلهٔ روز اول ماه از شنبه (۰ = شنبه، …، ۶ = جمعه) */
export function jalaliFirstDayOffsetFromSaturday(jy: number, jm: number): number {
  const g = jalaliToGregorian(jy, jm, 1);
  const d = new Date(g.year, g.month - 1, g.day);
  const jsDay = d.getDay();
  return (jsDay + 1) % 7;
}

export function addJalaliMonths(jy: number, jm: number, delta: number): { year: number; month: number } {
  let y = jy;
  let m = jm + delta;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  return { year: y, month: m };
}

export function todayGregorianParts(): { year: number; month: number; day: number } {
  const n = new Date();
  return { year: n.getFullYear(), month: n.getMonth() + 1, day: n.getDate() };
}
