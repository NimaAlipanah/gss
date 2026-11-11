import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Users } from "lucide-react";

import { SLABadge, StatusBadge } from "@/components/primitives";
import { InquiryTable } from "@/components/widgets/InquiryTable";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { toPersianDigits } from "@/lib/persian";
import { useLimsStore } from "@/store/lims-store";

const panelHeaderClass =
  "flex items-center gap-3 border-b border-[color:var(--color-border)] bg-[color:var(--color-brand-soft)]/40 px-4 py-3";

export default function AdminUnassignedPage() {
  const navigate = useNavigate();
  const role = useLimsStore((s) => s.currentUser.role);
  const inquiries = useLimsStore((s) => s.inquiries);
  const selectedInquiryId = useLimsStore((s) => s.selectedInquiryId);
  const selectInquiry = useLimsStore((s) => s.selectInquiry);

  useEffect(() => {
    if (role === "ROLE_EXPERT") navigate("/admin/expert/inbox", { replace: true });
    if (role === "ROLE_ADMIN") navigate("/admin/system/dashboard", { replace: true });
  }, [role, navigate]);

  const rows = useMemo(
    () =>
      inquiries.filter(
        (i) => i.status === "USER_SUBMITTED" && !i.assigned_expert_id && !i.is_archived,
      ),
    [inquiries],
  );

  const selected = useMemo(
    () => rows.find((i) => i.id === selectedInquiryId) ?? null,
    [rows, selectedInquiryId],
  );

  if (role === "ROLE_EXPERT" || role === "ROLE_ADMIN") {
    return (
      <div className="rounded-[var(--radius-card)] border border-border bg-[color:var(--color-surface)] p-6 text-sm text-[color:var(--color-muted)] shadow-[var(--elevation-card-shadow)]">
        در حال هدایت...
      </div>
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

      <p className="rounded-[var(--radius-control)] border border-[color:var(--color-info)]/25 bg-[color:var(--color-info-bg)] px-3 py-2 text-xs leading-6 text-[color:var(--color-info-fg)]">
        نکته UX: کارشناس همان صف را در کارتابل خود با تب «صف حوزه / بدون مسئول» می‌بیند و
        می‌تواند claim کند. این صفحه مالکیت مدیریتی دارد؛ فرایند عوض نشده است.
      </p>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
        <SurfaceCard as="section" padded={false}>
          <header className={panelHeaderClass}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-action)]">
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

          <div className="bg-[color:var(--color-background)]/35 p-3 sm:p-4">
            <InquiryTable
              rows={rows}
              selectedId={selectedInquiryId}
              onSelect={selectInquiry}
              emptyMessage="پرونده‌ای در صف عمومی بدون مسئول نیست."
            />
          </div>
        </SurfaceCard>

        <SurfaceCard as="section" padded={false}>
          <header className="border-b border-[color:var(--color-border)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
              جزئیات پرونده انتخاب‌شده
            </h2>
            <p className="mt-0.5 text-xs text-[color:var(--color-muted)]">
              {selected
                ? toPersianDigits(selected.tracking_code)
                : "یک ردیف را از جدول انتخاب کنید"}
            </p>
          </header>
          <div className="space-y-3 p-4">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={selected.status} isArchived={selected.is_archived} />
                  <SLABadge
                    slaElapsedHours={selected.sla_elapsed_hours}
                    totalDaysElapsed={selected.total_days_elapsed}
                    mode="expert"
                  />
                </div>
                <p className="text-sm font-medium text-[color:var(--color-foreground)]">
                  {selected.title}
                </p>
                <p className="text-sm leading-7 text-[color:var(--color-muted)]">
                  {selected.question_text}
                </p>
                <dl className="grid gap-2 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 p-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[color:var(--color-muted)]">متقاضی</dt>
                    <dd className="mt-0.5 font-medium text-[color:var(--color-foreground)]">
                      {selected.applicant_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--color-muted)]">استان</dt>
                    <dd className="mt-0.5 font-medium text-[color:var(--color-foreground)]">
                      {selected.province}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--color-muted)]">دسته</dt>
                    <dd className="mt-0.5 font-medium text-[color:var(--color-foreground)]">
                      {selected.category_title}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--color-muted)]">تاریخ ثبت</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[color:var(--color-foreground)]">
                      {toPersianDigits(selected.created_at_jalali)}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] px-4 py-8 text-center text-sm text-[color:var(--color-muted)]">
                برای مشاهده جزئیات، یک پرونده را انتخاب کنید.
              </p>
            )}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
