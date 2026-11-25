import { formatJalali, toFaDigits } from "@lims/shared";

/** زمان نسبی فارسی + تاریخ شمسی برای اعلان‌ها. */
export function relativeTimeFa(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const diffSec = Math.round((now - t) / 1000);
  if (diffSec < 60) return "لحظاتی پیش";
  if (diffSec < 3600) return `${toFaDigits(Math.floor(diffSec / 60))} دقیقه پیش`;
  if (diffSec < 86400) return `${toFaDigits(Math.floor(diffSec / 3600))} ساعت پیش`;
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  if (t >= dayStart.getTime()) return "امروز";
  const weekAgo = dayStart.getTime() - 6 * 86400_000;
  if (t >= weekAgo) return "هفته گذشته";
  return "قدیمی‌تر";
}

export function notifTimeLine(iso: string | null | undefined): { absolute: string; relative: string } {
  return {
    absolute: iso ? formatJalali(iso, false) : "—",
    relative: relativeTimeFa(iso),
  };
}

export type TimeGroup = "today" | "week" | "older";

export function timeGroup(iso: string, now = Date.now()): TimeGroup {
  const t = new Date(iso).getTime();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  if (t >= dayStart.getTime()) return "today";
  if (t >= dayStart.getTime() - 6 * 86400_000) return "week";
  return "older";
}

export const TIME_GROUP_LABEL: Record<TimeGroup, string> = {
  today: "امروز",
  week: "هفته گذشته",
  older: "قدیمی‌تر",
};
