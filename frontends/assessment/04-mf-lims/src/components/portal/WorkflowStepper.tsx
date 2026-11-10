import { useEffect, useMemo, useState } from "react";

import {
  fetchPublishedFlowSpecMeta,
  LIMS_FLOW_SPEC_FALLBACK,
} from "@/api/flowRuntime";
import { Timeline, type TimelineItem } from "@/components/ui/timeline";
import { LIMS_INQUIRY_FLOW_KEY } from "@/lib/limsFlowCatalog";
import { buildInquiryWorkflow } from "@/lib/inquiry-workflow";
import { cn } from "@/lib/utils";
import type { Inquiry } from "@/types";

interface WorkflowStepperProps {
  inquiry: Inquiry;
  className?: string;
}

const STATE_META_FA: Record<string, string> = {
  done: "انجام‌شده",
  current: "جاری",
  pending: "آینده",
  rejected: "رد شده",
  expired: "منقضی",
};

/** گردش کار پرونده به‌صورت تایم‌لاین متحرک — ظاهر؛ داده inquiry دست‌نخورده */
export function WorkflowStepper({ inquiry, className }: WorkflowStepperProps) {
  const [nodeLabels, setNodeLabels] = useState<Record<string, string>>(
    LIMS_FLOW_SPEC_FALLBACK.labels,
  );

  useEffect(() => {
    let cancelled = false;
    fetchPublishedFlowSpecMeta(inquiry.flow_key || LIMS_INQUIRY_FLOW_KEY)
      .then((meta) => {
        if (!cancelled && meta.labels) setNodeLabels(meta.labels);
      })
      .catch(() => {
        /* fallback already set */
      });
    return () => {
      cancelled = true;
    };
  }, [inquiry.flow_key]);

  const items: TimelineItem[] = useMemo(() => {
    const steps = buildInquiryWorkflow(inquiry, { nodeLabels });
    return steps.map((step) => ({
      id: step.key,
      title: step.label,
      description: step.description,
      // برچسب انسانی وضعیت — نه کلید فنی node
      meta: STATE_META_FA[step.state] ?? undefined,
      state: step.state === "pending" ? "upcoming" : step.state,
    }));
  }, [inquiry, nodeLabels]);

  return (
    <div
      className={cn(
        "rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 p-3 sm:p-4",
        className,
      )}
    >
      <p className="mb-3 text-xs font-semibold text-[color:var(--color-muted)]">
        گردش کار پرونده
      </p>
      <Timeline items={items} />
    </div>
  );
}
