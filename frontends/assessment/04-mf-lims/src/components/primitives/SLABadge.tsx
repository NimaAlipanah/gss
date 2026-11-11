import { Clock3, Hourglass } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buildSlaSnapshot, getTotalCycleTone, type SlaTone } from "@/lib/sla";
import { cn } from "@/lib/utils";

interface SLABadgeProps {
  slaElapsedHours: number;
  totalDaysElapsed: number;
  mode?: "manager" | "expert";
  showTotal?: boolean;
  className?: string;
}

const TONE_MAP: Record<SlaTone, "safe" | "warning" | "danger" | "neutral"> = {
  safe: "safe",
  warning: "warning",
  danger: "danger",
  expired: "danger",
};

export function SLABadge({
  slaElapsedHours,
  totalDaysElapsed,
  mode = "manager",
  showTotal = true,
  className,
}: SLABadgeProps) {
  const snapshot = buildSlaSnapshot(slaElapsedHours, totalDaysElapsed, mode);
  const totalTone = getTotalCycleTone(totalDaysElapsed);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Badge
        tone={TONE_MAP[snapshot.tone]}
        className={cn(
          snapshot.isPulsing && "animate-sla-pulse border-[color:var(--color-danger)]/40",
        )}
      >
        <Clock3 className="h-3.5 w-3.5" />
        {snapshot.label}
      </Badge>
      {showTotal ? (
        <Badge tone={TONE_MAP[totalTone]}>
          <Hourglass className="h-3.5 w-3.5" />
          {snapshot.totalLabel}
        </Badge>
      ) : null}
    </div>
  );
}
