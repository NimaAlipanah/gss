import { toPersianDigits } from "@/lib/persian";

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

function div(a: number, b: number) {
  return Math.floor(a / b);
}

/** Convert Gregorian date parts to Jalali [jy, jm, jd]. */
export function gregorianToJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    div(gy2 + 3, 4) -
    div(gy2 + 99, 100) +
    div(gy2 + 399, 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * div(days, 12053);
  days %= 12053;
  jy += 4 * div(days, 1461);
  days %= 1461;
  if (days > 365) {
    jy += div(days - 1, 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

export function dateToJalaliParts(date: Date = new Date()): [number, number, number] {
  return gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function formatJalaliDate(
  date: Date | string | number,
  options: { withTime?: boolean; monthName?: boolean } = {},
): string {
  const d = typeof date === "object" ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  const [jy, jm, jd] = dateToJalaliParts(d);
  const datePart = options.monthName
    ? `${toPersianDigits(jd)} ${PERSIAN_MONTHS[jm - 1]} ${toPersianDigits(jy)}`
    : `${toPersianDigits(jy)}/${toPersianDigits(String(jm).padStart(2, "0"))}/${toPersianDigits(String(jd).padStart(2, "0"))}`;

  if (!options.withTime) return datePart;

  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${datePart} ${toPersianDigits(hh)}:${toPersianDigits(mm)}`;
}

export function formatJalaliNow(options?: { withTime?: boolean; monthName?: boolean }): string {
  return formatJalaliDate(new Date(), options);
}

const PERSIAN_WEEKDAYS = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
  "شنبه",
] as const;

/** Chrome clock label — weekday + Jalali date + time. Presentation only. */
export function formatJalaliChromeClock(date: Date = new Date()): string {
  if (Number.isNaN(date.getTime())) return "—";
  const weekday = PERSIAN_WEEKDAYS[date.getDay()];
  return `${weekday}، ${formatJalaliDate(date, { monthName: true, withTime: true })}`;
}

/** Build a stable Jalali tracking-style string like ۱۴۰۴/۰۰۱۲۳۴ */
export function buildInquiryCode(yearJalali: number, serial: number): string {
  return `${toPersianDigits(yearJalali)}/${toPersianDigits(String(serial).padStart(6, "0"))}`;
}
