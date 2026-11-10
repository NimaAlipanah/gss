import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface ReportChartShellProps {
  title?: string;
  subtitle?: string;
  height?: number;
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function ReportChartShell({
  title,
  subtitle,
  height = 320,
  className,
  children,
  footer,
}: ReportChartShellProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-b from-white to-slate-50/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
        className,
      )}
    >
      {title ? (
        <div className="border-b border-border/70 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
      ) : null}
      <div className="p-3 sm:p-4" style={{ height }}>
        {children}
      </div>
      {footer ? <div className="border-t border-border/70 bg-white/60 px-4 py-2.5">{footer}</div> : null}
    </div>
  );
}
