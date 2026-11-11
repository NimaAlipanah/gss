import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { dateToJalaliParts, gregorianToJalali } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;
const MONTHS = [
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

function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  const leap = (((jy - 979) % 33) + 33) % 33;
  return [1, 5, 9, 13, 17, 22, 26, 30].includes(leap) ? 30 : 29;
}

/** تقویم فشرده هجری شمسی برای مرجع زمانی سریع */
export function ShamsiMiniCalendar({
  className,
  compact = false,
  chrome = "default",
}: {
  className?: string;
  /** فشرده‌تر برای فوتر سایدبار ادمین */
  compact?: boolean;
  /** سایدبار همیشه تیره است — تقویم سفید ممنوع */
  chrome?: "default" | "sidebar";
}) {
  const onSidebar = chrome === "sidebar";
  const today = useMemo(() => {
    const [jy, jm, jd] = dateToJalaliParts(new Date());
    return { jy, jm, jd };
  }, []);
  const [viewYear, setViewYear] = useState(today.jy);
  const [viewMonth, setViewMonth] = useState(today.jm);

  const cells = useMemo(() => {
    const len = jalaliMonthLength(viewYear, viewMonth);
    // Approximate weekday: convert first of month via reverse rough mapping using gregorian of today offset
    // Use known algorithm: find Gregorian of Jalali 1st via binary search around today
    const gApprox = jalaliToApproxGregorian(viewYear, viewMonth, 1);
    const weekday = (gApprox.getDay() + 1) % 7; // Saturday=0 in Persian calendars
    const blanks = Array.from({ length: weekday }, () => null as number | null);
    const days = Array.from({ length: len }, (_, i) => i + 1);
    return [...blanks, ...days];
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  return (
    <div
      className={cn(
        "rounded-[var(--radius-control)] border shadow-[var(--elevation-card-shadow)]",
        onSidebar
          ? "border-white/10 bg-[rgba(11,18,32,0.55)] text-[#E8EEF7] shadow-none backdrop-blur-[2px]"
          : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-foreground)]",
        compact ? "p-2" : "p-3",
        className,
      )}
    >
      <div className={cn("flex items-center justify-between gap-1", compact ? "mb-1.5" : "mb-2")}>
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center rounded-[var(--radius-control)]",
            onSidebar ? "hover:bg-white/10" : "hover:bg-[color:var(--color-surface-2)]",
            compact ? "h-6 w-6" : "h-7 w-7",
          )}
          onClick={() => shiftMonth(1)}
          aria-label="ماه بعد"
        >
          <ChevronLeft className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
        <p
          className={cn(
            "font-semibold",
            onSidebar ? "text-[#E8EEF7]" : "text-[color:var(--color-foreground)]",
            compact ? "text-[11px]" : "text-xs",
          )}
        >
          {MONTHS[viewMonth - 1]} {toPersianDigits(viewYear)}
        </p>
        <button
          type="button"
          className={cn(
            "inline-flex items-center justify-center rounded-[var(--radius-control)]",
            onSidebar ? "hover:bg-white/10" : "hover:bg-[color:var(--color-surface-2)]",
            compact ? "h-6 w-6" : "h-7 w-7",
          )}
          onClick={() => shiftMonth(-1)}
          aria-label="ماه قبل"
        >
          <ChevronRight className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      </div>
      <div
        className={cn(
          "grid grid-cols-7 text-center",
          onSidebar ? "text-[#93A4BD]" : "text-[color:var(--color-muted)]",
          compact ? "gap-0 text-[9px]" : "gap-0.5 text-[10px]",
        )}
      >
        {WEEKDAYS.map((d) => (
          <span key={d} className={cn("font-medium", compact ? "py-0.5" : "py-1")}>
            {d}
          </span>
        ))}
        {cells.map((day, idx) => {
          if (!day) return <span key={`b-${idx}`} />;
          const isToday =
            day === today.jd && viewMonth === today.jm && viewYear === today.jy;
          return (
            <span
              key={day}
              className={cn(
                "inline-flex items-center justify-center rounded-[var(--radius-control)]",
                compact ? "h-6 text-[10px]" : "h-7 text-[11px]",
                isToday
                  ? "bg-[color:var(--color-action)] font-bold text-white"
                  : onSidebar
                    ? "text-[#E8EEF7] hover:bg-white/10"
                    : "text-[color:var(--color-foreground)] hover:bg-[color:var(--color-surface-2)]",
              )}
            >
              {toPersianDigits(day)}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function jalaliToApproxGregorian(jy: number, jm: number, jd: number): Date {
  // Search gregorian dates near epoch mapping
  const guess = new Date();
  guess.setFullYear(jy + 621, Math.max(0, jm - 2), 1);
  for (let i = 0; i < 800; i++) {
    const [y, m, d] = gregorianToJalali(guess.getFullYear(), guess.getMonth() + 1, guess.getDate());
    if (y === jy && m === jm && d === jd) return new Date(guess);
    if (y > jy || (y === jy && m > jm) || (y === jy && m === jm && d > jd)) {
      guess.setDate(guess.getDate() - 1);
    } else {
      guess.setDate(guess.getDate() + 1);
    }
  }
  return guess;
}
