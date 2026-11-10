import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Send } from "lucide-react";

import { SectionCard, SLABadge } from "@/components/primitives";
import { InquiryTable } from "@/components/widgets/InquiryTable";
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
    return <div className="p-6 text-sm text-muted">در حال هدایت...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">کارتابل صادره / در انتظار تأیید</h1>
        <p className="mt-1 text-sm text-muted">پرونده‌های PENDING</p>
      </div>
      <SectionCard title="صادره" icon={Send}>
        <InquiryTable rows={rows} selectedId={selected?.id} onSelect={selectInquiry} />
      </SectionCard>
      {selected ? (
        <SectionCard title="SLA مدیرکل" description={selected.tracking_code}>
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
