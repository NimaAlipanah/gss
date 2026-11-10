import { useMemo } from "react";
import { ScrollText } from "lucide-react";

import { SectionCard } from "@/components/primitives";
import { Badge } from "@/components/ui/badge";
import { InteractiveLogsTable, type LogColumn } from "@/components/ui/interactive-logs-table";
import { toPersianDigits } from "@/lib/persian";
import { formatRelativeShamsi } from "@/lib/relative-time";
import { useLimsStore } from "@/store/lims-store";
import type { AuditLog } from "@/types";

export default function SystemAuditPage() {
  const auditLogs = useLimsStore((s) => s.auditLogs);

  const columns = useMemo<LogColumn<AuditLog>[]>(
    () => [
      {
        id: "time",
        header: "زمان",
        sortable: true,
        sortValue: (row) => row.created_at_iso,
        filterValue: (row) => `${row.created_at_jalali} ${row.created_at_iso}`,
        cell: (log) => (
          <div className="whitespace-nowrap text-muted">
            <p>{toPersianDigits(log.created_at_jalali)}</p>
            <p className="text-[11px]">{formatRelativeShamsi(log.created_at_iso)}</p>
          </div>
        ),
      },
      {
        id: "actor",
        header: "بازیگر",
        sortable: true,
        sortValue: (row) => row.actor_name,
        filterValue: (row) => row.actor_name,
        cell: (log) => log.actor_name,
      },
      {
        id: "role",
        header: "نقش",
        filterValue: (row) => row.actor_role,
        cell: (log) => <Badge tone="neutral">{log.actor_role}</Badge>,
      },
      {
        id: "action",
        header: "اکشن",
        sortable: true,
        sortValue: (row) => row.action,
        filterValue: (row) => row.action,
        cell: (log) => <span className="font-medium">{log.action}</span>,
      },
      {
        id: "inquiry",
        header: "پرونده",
        filterValue: (row) => row.inquiry_id ?? "",
        cell: (log) => log.inquiry_id ?? "—",
      },
      {
        id: "details",
        header: "جزئیات",
        filterValue: (row) => row.details,
        cell: (log) => <span className="text-xs leading-6 text-muted">{log.details}</span>,
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">لاگ ممیزی (Audit Trail)</h1>
        <p className="mt-1 text-sm text-muted">
          مشاهده تغییرناپذیر اقدامات کاربران و سیستم — بدون نمایش متن خصوصی استعلام
        </p>
      </div>

      <SectionCard title="جدول تعاملی tbl_audit_log" icon={ScrollText}>
        <InteractiveLogsTable
          rows={auditLogs}
          columns={columns}
          searchPlaceholder="جستجوی اکشن، بازیگر یا کد پرونده"
          emptyText="رویداد ممیزی یافت نشد."
        />
      </SectionCard>
    </div>
  );
}
