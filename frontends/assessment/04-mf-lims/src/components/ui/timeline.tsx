import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { Check, Circle, Clock3, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type TimelineItemState = "done" | "current" | "upcoming" | "rejected" | "expired";

export interface TimelineItem {
  id: string;
  title: string;
  description?: string;
  meta?: string;
  state: TimelineItemState;
  icon?: LucideIcon;
}

interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

const STATE_STYLE: Record<TimelineItemState, string> = {
  done: "border-green-300 bg-status-safe-bg text-status-safe-fg",
  current: "border-[color:var(--color-info)]/40 bg-status-draft-bg text-status-draft-fg ring-4 ring-[color:var(--color-brand-soft)]",
  upcoming: "border-border bg-surface text-muted",
  rejected: "border-red-300 bg-status-danger-bg text-status-danger-fg",
  expired: "border-red-300 bg-status-danger-bg text-status-danger-fg",
};

function defaultIcon(state: TimelineItemState): LucideIcon {
  if (state === "done") return Check;
  if (state === "rejected" || state === "expired") return X;
  if (state === "current") return Clock3;
  return Circle;
}

/** تایم‌لاین عمودی متحرک — الگوی 21st Timeline */
export function Timeline({ items, className }: TimelineProps) {
  return (
    <div className={cn("relative pr-2", className)}>
      <div className="absolute bottom-2 top-2 right-[1.15rem] w-px bg-border" />
      <ul className="space-y-4">
        {items.map((item, index) => {
          const Icon = item.icon ?? defaultIcon(item.state);
          return (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05, duration: 0.28 }}
              className="relative flex gap-3"
            >
              <span
                className={cn(
                  "relative z-10 mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2",
                  STATE_STYLE[item.state],
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 rounded-xl border border-border bg-surface p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  {item.meta ? (
                    <span className="text-[11px] text-muted">{item.meta}</span>
                  ) : null}
                </div>
                {item.description ? (
                  <p className="mt-1 text-xs leading-6 text-muted">{item.description}</p>
                ) : null}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
