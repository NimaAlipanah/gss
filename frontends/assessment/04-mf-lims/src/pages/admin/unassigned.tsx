import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Users } from "lucide-react";

import { InquiryTable } from "@/components/widgets/InquiryTable";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { toPersianDigits } from "@/lib/persian";
import { useLimsStore } from "@/store/lims-store";

export default function AdminUnassignedPage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);
  const inquiries = useLimsStore((s) => s.inquiries);
  const selectedInquiryId = useLimsStore((s) => s.selectedInquiryId);
  const selectInquiry = useLimsStore((s) => s.selectInquiry);

  useEffect(() => {
    if (role === "ROLE_EXPERT") navigate("/admin/expert/inbox", { replace: true });
  }, [role, navigate]);

  const rows = useMemo(
    () =>
      inquiries.filter(
        (i) => i.status === "USER_SUBMITTED" && !i.assigned_expert_id && !i.is_archived,
      ),
    [inquiries],
  );

  if (role === "ROLE_EXPERT") {
    return (
      <div className="p-6 text-sm text-[color:var(--color-muted)]">در حال هدایت...</div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="صف عمومی بدون مسئول"
        description="نمای مدیریتی صف بدون کارشناس — فقط پرونده‌های S1 بدون تخصیص"
        actions={
          <MetricCard
            className="min-w-[8.5rem] shadow-none"
            label="در صف"
            value={toPersianDigits(rows.length)}
            tone="info"
          />
        }
      />

      <SurfaceCard as="section" padded={false}>
        <header className="flex items-center gap-3 border-b border-[color:var(--color-border)] px-4 py-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
            <Users className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
              صف بدون مسئول
            </h2>
            <p className="text-xs text-[color:var(--color-muted)]">
              ردیف · شماره استعلام · عنوان+دسته · متقاضی · تاریخ · وضعیت S1 · SLA دوتایی · مشاهده جزئیات
            </p>
          </div>
        </header>

        <div className="p-3 sm:p-4">
          <InquiryTable
            rows={rows}
            selectedId={selectedInquiryId}
            onSelect={selectInquiry}
            emptyMessage="پرونده‌ای در صف عمومی بدون مسئول نیست."
          />
        </div>
      </SurfaceCard>
    </div>
  );
}
