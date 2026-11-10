import type { HTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { SurfaceCard } from "@/components/ui/surface-card";
import { cn } from "@/lib/utils";

export type MetricTone = "default" | "ok" | "warn" | "danger" | "info";

export type MetricCardProps = HTMLAttributes<HTMLDivElement> & {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: MetricTone;
  hint?: string;
};

const TONE_ICON: Record<MetricTone, string> = {
  default: "bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]",
  ok: "bg-[color:var(--color-ok-bg)] text-[color:var(--color-ok-fg)]",
  warn: "bg-[color:var(--color-warn-bg)] text-[color:var(--color-warn-fg)]",
  danger: "bg-[color:var(--color-danger-bg)] text-[color:var(--color-danger-fg)]",
  info: "bg-[color:var(--color-info-bg)] text-[color:var(--color-info-fg)]",
};

const TONE_VALUE: Record<MetricTone, string> = {
  default: "text-[color:var(--color-foreground)]",
  ok: "text-[color:var(--color-ok-fg)]",
  warn: "text-[color:var(--color-warn-fg)]",
  danger: "text-[color:var(--color-danger-fg)]",
  info: "text-[color:var(--color-info-fg)]",
};

/**
 * KPI / metric tile for dashboards and inbox summaries.
 */
export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = "default",
  hint,
  className,
  ...props
}: MetricCardProps) {
  return (
    <SurfaceCard className={cn("p-4", className)} padded={false} {...props}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[color:var(--color-muted)]">{label}</p>
        {Icon ? (
          <span
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)]",
              TONE_ICON[tone],
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </span>
        ) : null}
      </div>
      <p className={cn("mt-3 text-2xl font-bold tabular-nums", TONE_VALUE[tone])}>{value}</p>
      {hint ? (
        <p className="mt-1 text-[11px] leading-5 text-[color:var(--color-muted)]">{hint}</p>
      ) : null}
    </SurfaceCard>
  );
}
