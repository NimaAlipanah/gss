import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SurfaceCard } from "@/components/ui/surface-card";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

/**
 * ورودی Mode A (FAQ پیش‌دستانه) —
 * ایجاد INTERNAL DRAFT برای کارشناس جاری، سپس F01.
 * بدون auto-redirect شکننده؛ CTA صریح.
 */
export default function ExpertFaqProactiveEntryPage() {
  const navigate = useNavigate();
  const createInternalFaqDraft = useLimsStore((s) => s.createInternalFaqDraft);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startFaq = () => {
    setError(null);
    setBusy(true);
    const result = createInternalFaqDraft();
    if (!result.ok || !result.inquiry) {
      setError(result.message || "ایجاد پیش‌نویس ممکن نشد.");
      setBusy(false);
      return;
    }
    navigate(`/admin/expert/inquiry/${result.inquiry.id}`, { replace: true });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="ثبت پیش‌دستانه FAQ"
        description="حالت الف F01 — پرونده INTERNAL جدید، تخصیص به شما، سپس فرم پاسخ."
      />
      <SurfaceCard className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
            <Sparkles className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <div className="space-y-1 text-sm leading-7 text-[color:var(--color-muted)]">
            <p>
              با ایجاد پیش‌نویس، یک استعلام داخلی (INTERNAL / DRAFT) ساخته می‌شود و فرم F01
              برای تدوین FAQ باز می‌شود — نه کارتابل وارده.
            </p>
            <p>وضعیت lifecycle جدید اضافه نمی‌شود؛ همان DRAFT موجود است.</p>
          </div>
        </div>

        {error ? (
          <p
            className="rounded-[var(--radius-control)] border border-[color:var(--color-danger)]/35 bg-[color:var(--color-danger-bg)] px-3 py-2 text-sm text-[color:var(--color-danger-fg)]"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={startFaq}>
            {busy ? "در حال ایجاد…" : "ایجاد پیش‌نویس و باز کردن F01"}
          </Button>
          <Link
            to="/admin/expert/inbox?tab=in_review"
            className={cn(buttonVariants({ size: "default", variant: "secondary" }))}
          >
            رفتن به در حال بررسی
          </Link>
          <Link
            to="/admin/expert/knowledge"
            className={cn(buttonVariants({ size: "default", variant: "secondary" }))}
          >
            بانک دانش
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
