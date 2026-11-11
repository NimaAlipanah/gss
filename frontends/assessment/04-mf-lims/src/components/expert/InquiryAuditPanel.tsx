import { useMemo, useState } from "react";
import { ScrollText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SurfaceCard } from "@/components/ui/surface-card";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { useLimsStore } from "@/store/lims-store";

interface InquiryAuditPanelProps {
  inquiryId: string;
  className?: string;
  /** کلاس هدر هم‌سبک پنل‌های F01 */
  headerClassName?: string;
}

/** UR-19: تاریخچه audit فقط برای همین پرونده — بدون لاگ سیستم سراسری. */
export function InquiryAuditPanel({
  inquiryId,
  className,
  headerClassName,
}: InquiryAuditPanelProps) {
  const auditLogs = useLimsStore((s) => s.auditLogs);
  const [open, setOpen] = useState(true);

  const rows = useMemo(
    () =>
      auditLogs
        .filter((log) => log.inquiry_id === inquiryId)
        .slice()
        .sort((a, b) => {
          if (a.created_at_iso !== b.created_at_iso) {
            return a.created_at_iso < b.created_at_iso ? 1 : -1;
          }
          return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
        }),
    [auditLogs, inquiryId],
  );

  return (
    <SurfaceCard as="section" padded={false} className={className}>
      <header className={cn(headerClassName, "flex-wrap justify-between")}>
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-[color:var(--color-brand-soft)] text-[color:var(--color-brand)]">
            <ScrollText className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[color:var(--color-foreground)]">
              تاریخچه اقدامات پرونده
            </h2>
            <p className="text-xs text-[color:var(--color-muted)]">
              {toPersianDigits(rows.length)} رویداد مرتبط با این استعلام
            </p>
          </div>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen((v) => !v)}>
          {open ? "بستن" : "نمایش"}
        </Button>
      </header>
      <div className="p-4">
        {!open ? (
          <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-6 text-center text-sm text-[color:var(--color-muted)]">
            برای مشاهده اقدامات، نمایش را باز کنید.
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-[var(--radius-control)] border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-background)]/50 px-3 py-6 text-center text-sm text-[color:var(--color-muted)]">
            رویدادی برای این پرونده ثبت نشده است.
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((log) => (
              <li
                key={log.id}
                className="rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-3"
              >
                <p className="text-[11px] text-[color:var(--color-muted)]">
                  {toPersianDigits(log.created_at_jalali)} · {log.actor_name} · {log.actor_role}
                </p>
                <p className="mt-1 text-sm font-medium text-[color:var(--color-foreground)]">
                  {log.action}
                </p>
                <p className="mt-1 text-xs leading-6 text-[color:var(--color-muted)]">
                  {log.details}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SurfaceCard>
  );
}
