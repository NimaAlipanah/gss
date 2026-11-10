import type { ReactNode } from "react";

import { SectionCard } from "@/components/primitives";
import type { LucideIcon } from "lucide-react";

interface ChartFrameProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  height?: number;
}

export function ChartFrame({
  title,
  description,
  icon,
  actions,
  children,
  className,
  height = 280,
}: ChartFrameProps) {
  return (
    <SectionCard title={title} description={description} icon={icon} actions={actions} className={className}>
      <div style={{ width: "100%", height }} className="min-h-[220px]">
        {children}
      </div>
    </SectionCard>
  );
}
