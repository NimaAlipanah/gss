import { toPersianDigits } from "@/lib/persian";

/** برچسب زمانی نسبی فارسی — ورودی: Date یا رشته قابل‌parse */
export function formatRelativeShamsi(input: Date | string | number, now = new Date()): string {
  const d = typeof input === "object" && input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "—";

  const diffMs = now.getTime() - d.getTime();
  const sec = Math.round(diffMs / 1000);
  if (sec < 45) return "دقایقی پیش";
  if (sec < 90) return "حدود یک دقیقه پیش";

  const min = Math.round(sec / 60);
  if (min < 45) return `${toPersianDigits(min)} دقیقه پیش`;
  if (min < 90) return "حدود یک ساعت پیش";

  const hour = Math.round(min / 60);
  if (hour < 24) return `${toPersianDigits(hour)} ساعت پیش`;
  if (hour < 42) return "دیروز";

  const day = Math.round(hour / 24);
  if (day < 14) return `${toPersianDigits(day)} روز پیش`;
  if (day < 45) return `${toPersianDigits(Math.round(day / 7))} هفته پیش`;

  const month = Math.round(day / 30);
  if (month < 18) return `${toPersianDigits(month)} ماه پیش`;

  const year = Math.round(day / 365);
  return `${toPersianDigits(Math.max(1, year))} سال پیش`;
}
