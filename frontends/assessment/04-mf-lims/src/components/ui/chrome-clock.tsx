import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";

import { formatJalaliChromeClock } from "@/lib/jalali";
import { cn } from "@/lib/utils";

type ChromeClockProps = {
  className?: string;
  /** Hide icon on very tight layouts */
  showIcon?: boolean;
};

/**
 * Live Shamsi datetime for chrome. Presentation only — ticks every 30s.
 */
export function ChromeClock({ className, showIcon = true }: ChromeClockProps) {
  const [label, setLabel] = useState(() => formatJalaliChromeClock());

  useEffect(() => {
    const tick = () => setLabel(formatJalaliChromeClock());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className={cn(
        "hidden items-center gap-1.5 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2.5 py-1.5 text-[11px] tabular-nums text-[color:var(--color-muted)] shadow-sm sm:flex",
        className,
      )}
      aria-live="polite"
    >
      {showIcon ? <CalendarClock className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden /> : null}
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
}
