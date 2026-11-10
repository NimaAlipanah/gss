import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type SkeletonProps = HTMLAttributes<HTMLDivElement> & {
  /** Rounded pill (tags / badges) */
  pill?: boolean;
};

/** Atomic glassy placeholder bone with RTL shimmer. */
export function Skeleton({ className, pill, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(
        "skeleton-glass",
        pill ? "rounded-full" : "rounded-[var(--radius-control)]",
        className,
      )}
      {...props}
    />
  );
}

type SkeletonLinesProps = {
  count?: number;
  className?: string;
  /** Varying widths for paragraph realism (RTL-aware) */
  widths?: Array<string>;
};

export function SkeletonLines({
  count = 3,
  className,
  widths = ["100%", "92%", "78%", "88%", "64%"],
}: SkeletonLinesProps) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton
          key={i}
          className="h-3"
          style={{ width: widths[i % widths.length] }}
        />
      ))}
    </div>
  );
}

type SkeletonCardProps = HTMLAttributes<HTMLDivElement> & {
  padded?: boolean;
};

export function SkeletonCard({ className, padded = true, children, ...props }: SkeletonCardProps) {
  return (
    <div
      className={cn(
        "skeleton-glass-card overflow-hidden rounded-[var(--radius-card)]",
        padded && "p-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
