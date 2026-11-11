import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
  {
    variants: {
      tone: {
        safe: "bg-status-safe-bg text-status-safe-fg border-[color:var(--color-ok)]/25",
        warning: "bg-status-warning-bg text-status-warning-fg border-[color:var(--color-warn)]/25",
        danger: "bg-status-danger-bg text-status-danger-fg border-[color:var(--color-danger)]/25",
        draft: "bg-status-draft-bg text-status-draft-fg border-[color:var(--color-info)]/25",
        neutral: "bg-status-neutral-bg text-status-neutral-fg border-[color:var(--color-border)]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
