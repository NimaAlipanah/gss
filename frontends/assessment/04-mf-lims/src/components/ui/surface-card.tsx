import type { ElementType, HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type SurfaceCardProps = HTMLAttributes<HTMLElement> & {
  children?: ReactNode;
  /** Default true — 16px padding (2×8 grid) */
  padded?: boolean;
  /** Soft hover elevation (CSS only; no layout shift) */
  interactive?: boolean;
  as?: "div" | "section" | "article";
};

/**
 * Neutral elevated surface — border 1px + soft shadow, radius-card 14.
 */
export function SurfaceCard({
  children,
  className,
  padded = true,
  interactive = false,
  as: Tag = "div",
  ...props
}: SurfaceCardProps) {
  const Comp = Tag as ElementType;

  return (
    <Comp
      className={cn(
        "lims-surface overflow-hidden",
        padded && "p-4",
        interactive &&
          "transition-[box-shadow,border-color] duration-[var(--motion-hover)] ease-out hover:border-[color:var(--color-brand)]/20 hover:shadow-[var(--elevation-card-shadow-hover)]",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}
