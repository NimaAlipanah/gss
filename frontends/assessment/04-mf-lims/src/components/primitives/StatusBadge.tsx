import { Archive, CheckCircle2, CircleDot, Clock3, FilePenLine, RotateCcw, Send, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STATUS_META, type InquiryStatus } from "@/types";

const ICONS: Record<InquiryStatus, typeof CircleDot> = {
  USER_SUBMITTED: Send,
  DRAFT: FilePenLine,
  PENDING: Clock3,
  RETURNED: RotateCcw,
  APPROVED: CheckCircle2,
  PUBLISHED: CheckCircle2,
  REJECTED: XCircle,
  EXPIRED: Clock3,
};

interface StatusBadgeProps {
  status: InquiryStatus;
  isArchived?: boolean;
  className?: string;
  showCode?: boolean;
}

export function StatusBadge({ status, isArchived = false, className, showCode = true }: StatusBadgeProps) {
  if (isArchived) {
    return (
      <Badge tone="neutral" className={cn(className)}>
        <Archive className="h-3.5 w-3.5" />
        بایگانی شده
      </Badge>
    );
  }

  const meta = STATUS_META[status];
  const Icon = ICONS[status];

  return (
    <Badge tone={meta.tone} className={cn(className)}>
      <Icon className="h-3.5 w-3.5" />
      <span>{meta.label}</span>
      {showCode ? <span className="opacity-70">({meta.code})</span> : null}
    </Badge>
  );
}
