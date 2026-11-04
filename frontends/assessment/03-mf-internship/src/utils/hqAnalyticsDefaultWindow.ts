import { formatGregorianYMD } from './jalaaliCalendar';
import { TEHRAN_TIME_ZONE } from './persianDigits';

/**
 * بازهٔ پیشنهادی ۹۰روزه برای وقتی کاربر عمداً تاریخ را محدود می‌کند.
 * صفحات گزارش تخصصی HQ دیگر این بازه را به‌عنوان پیش‌فرض اعمال نمی‌کنند (کل داده).
 */
export const HQ_ANALYTICS_DEFAULT_WINDOW_DAYS = 90;

function tehranGregorianToday(): { year: number; month: number; day: number } {
  const parts: Record<string, string> = {};
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .formatToParts(new Date())
    .forEach((p) => {
      if (p.type !== 'literal') parts[p.type] = p.value;
    });
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

function addGregorianDays(
  base: { year: number; month: number; day: number },
  deltaDays: number,
): { year: number; month: number; day: number } {
  const d = new Date(base.year, base.month - 1, base.day);
  d.setDate(d.getDate() + deltaDays);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

/** YYYY-MM-DD میلادی — همان قالب API گزارش تحلیلی */
export function defaultHqAnalyticsDateWindow(
  days = HQ_ANALYTICS_DEFAULT_WINDOW_DAYS,
): { from: string; to: string } {
  const today = tehranGregorianToday();
  const to = formatGregorianYMD(today);
  const from = formatGregorianYMD(addGregorianDays(today, -Math.max(1, days)));
  return { from, to };
}
