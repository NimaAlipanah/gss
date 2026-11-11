import { Eye } from "lucide-react";

import { SLABadge } from "@/components/primitives/SLABadge";
import { StatusBadge } from "@/components/primitives/StatusBadge";
import { Button } from "@/components/ui/button";
import { displayInquiryTitle } from "@/lib/admin-privacy";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type { Inquiry, SystemRole } from "@/types";
import { APPLICANT_TYPE_LABELS } from "@/types";

interface InquiryTableProps {
  rows: Inquiry[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showApplicant?: boolean;
  emptyMessage?: string;
  /** وقتی ROLE_ADMIN باشد عنوان پرونده ماسک می‌شود. */
  viewerRole?: SystemRole;
  /** برچسب دکمهٔ عملیات — پیش‌فرض مشاهده جزئیات */
  actionLabel?: string;
}

export function InquiryTable({
  rows,
  selectedId,
  onSelect,
  showApplicant = true,
  emptyMessage = "موردی برای نمایش وجود ندارد.",
  viewerRole,
  actionLabel = "مشاهده جزئیات",
}: InquiryTableProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-10 text-center text-sm text-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="px-3 py-3 text-right font-medium">ردیف</th>
              <th className="px-3 py-3 text-right font-medium">شماره استعلام</th>
              <th className="px-3 py-3 text-right font-medium">عنوان سؤال</th>
              {showApplicant ? <th className="px-3 py-3 text-right font-medium">متقاضی</th> : null}
              <th className="px-3 py-3 text-right font-medium">تاریخ ثبت</th>
              <th className="px-3 py-3 text-right font-medium">وضعیت</th>
              <th className="px-3 py-3 text-right font-medium">SLA</th>
              <th className="px-3 py-3 text-right font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const active = selectedId === row.id;
              return (
                <tr
                  key={row.id}
                  className={cn(
                    "border-t border-border align-top transition-colors",
                    active ? "bg-brand-soft/70" : "hover:bg-surface-2/80",
                  )}
                >
                  <td className="px-3 py-3 text-muted">{toPersianDigits(index + 1)}</td>
                  <td className="px-3 py-3 font-semibold text-brand">{row.tracking_code}</td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-foreground">
                      {displayInquiryTitle(viewerRole, row.title)}
                    </p>
                    <p className="mt-1 text-xs text-muted">{row.category_title}</p>
                  </td>
                  {showApplicant ? (
                    <td className="px-3 py-3">
                      <p>{row.applicant_name}</p>
                      <p className="text-xs text-muted">{APPLICANT_TYPE_LABELS[row.applicant_type]}</p>
                    </td>
                  ) : null}
                  <td className="px-3 py-3 whitespace-nowrap text-muted">
                    {toPersianDigits(row.created_at_jalali)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={row.status} isArchived={row.is_archived} />
                  </td>
                  <td className="px-3 py-3 min-w-[220px]">
                    <SLABadge
                      slaElapsedHours={row.sla_elapsed_hours}
                      totalDaysElapsed={row.total_days_elapsed}
                      mode={row.status === "PENDING" ? "manager" : "expert"}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <Button size="sm" variant="outline" onClick={() => onSelect?.(row.id)}>
                      <Eye className="h-3.5 w-3.5" />
                      {actionLabel}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
