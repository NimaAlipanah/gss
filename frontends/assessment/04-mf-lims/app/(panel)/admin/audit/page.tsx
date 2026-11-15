"use client";
import { useState } from "react";
import { STATUS_META, type InquiryStatus } from "@lims/shared";
import { useApi } from "@/lib/use-api";
import { Empty, ErrorBox, FaDate, FaNum, Loading, Pagination } from "@/components/ui";

export default function AuditPage() {
  const [page, setPage] = useState(1);
  const data = useApi<{ total: number; items: { seq: number; actionType: string; actionAt: string; entity: string; prevStatus: string | null; nextStatus: string | null; user: { fullName: string } | null }[] }>(`/api/audit-logs?page=${page}`);
  return (
    <>
      <div className="page-head"><div><h2>ممیزی</h2><p>دفتر وقایع فقط‌افزودنی است و زنجیره درهم‌سازی دارد.</p></div></div>
      {data.error && <ErrorBox message={data.error} onRetry={data.reload} />}
      {data.loading && <Loading />}
      {data.data && (data.data.items.length ? <div className="card table-wrap">
        <table className="responsive">
          <thead><tr><th>ردیف</th><th>اقدام</th><th>کاربر</th><th>از</th><th>به</th><th>زمان</th></tr></thead>
          <tbody>
            {data.data.items.map((item) => (
              <tr key={item.seq}>
                <td data-label="ردیف"><FaNum value={item.seq} /></td>
                <td data-label="اقدام"><bdi>{item.actionType}</bdi></td>
                <td data-label="کاربر">{item.user?.fullName || "سامانه"}</td>
                <td data-label="از">{STATUS_META[item.prevStatus as InquiryStatus]?.label || item.prevStatus || "—"}</td>
                <td data-label="به">{STATUS_META[item.nextStatus as InquiryStatus]?.label || item.nextStatus || "—"}</td>
                <td data-label="زمان"><FaDate value={item.actionAt} time /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div> : <Empty title="رویدادی ثبت نشده" text="رویدادهای سامانه در این فهرست نمایش داده می‌شوند." />)}
      {data.data && <Pagination page={page} pageSize={30} total={data.data.total} busy={data.loading} onPage={setPage} />}
    </>
  );
}
