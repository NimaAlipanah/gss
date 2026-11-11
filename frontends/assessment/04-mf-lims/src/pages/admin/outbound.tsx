import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Send } from "lucide-react";

import { SectionCard, SLABadge } from "@/components/primitives";
import { InquiryTable } from "@/components/widgets/InquiryTable";
import { PageHeader } from "@/components/ui/page-header";
import { useLimsStore } from "@/store/lims-store";

export default function AdminOutboundPage() {
  const navigate = useNavigate();
  const user = useLimsStore((s) => s.currentUser);
  const inquiries = useLimsStore((s) => s.inquiries);
  const selectedInquiryId = useLimsStore((s) => s.selectedInquiryId);
  const selectInquiry = useLimsStore((s) => s.selectInquiry);

  useEffect(() => {
    if (user.role === "ROLE_EXPERT") navigate("/admin/expert/inbox", { replace: true });
  }, [user.role, navigate]);

  const rows = useMemo(
    () => inquiries.filter((i) => i.status === "PENDING" && !i.is_archived),
    [inquiries],
  );
  const selected = rows.find((i) => i.id === selectedInquiryId) ?? rows[0];

  if (user.role === "ROLE_EXPERT") {
    return (
      <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-muted shadow-[var(--elevation-card-shadow)]">
        در حال هدایت...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="کارتابل صادره / در انتظار تأیید"
        description="پرونده‌های PENDING"
      />
      <SectionCard title="صادره" icon={Send} description="فهرست پرونده‌های در انتظار تأیید مدیرکل">
        <div className="rounded-[var(--radius-card)] bg-[color:var(--color-background)]/35">
          <InquiryTable rows={rows} selectedId={selected?.id} onSelect={selectInquiry} />
        </div>
      </SectionCard>
      {selected ? (
        <SectionCard
          title="SLA مدیرکل"
          description={selected.tracking_code}
          bodyClassName="bg-[color:var(--color-background)]/30"
        >
          <SLABadge
            slaElapsedHours={selected.sla_elapsed_hours}
            totalDaysElapsed={selected.total_days_elapsed}
            mode="manager"
          />
        </SectionCard>
      ) : null}
    </div>
  );
}
