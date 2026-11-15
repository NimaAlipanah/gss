"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge, Empty, ErrorBox, Loading, Pagination, SlaBadge } from "@/components/ui";
import { useApi } from "@/lib/use-api";

export default function ManagerInbox() {
  const [status, setStatus] = useState("PENDING_APPROVAL");
  const [page, setPage] = useState(1);
  const list = useApi<{ total: number; pageSize: number; items: { id: string; trackingCode: string; title: string | null; province: string | null; status: string; statusLabel: string; sla: { level: string; label: string; remainingDays: number } }[] }>(
    `/api/inquiries?status=${status}&sort=sla&page=${page}`,
  );
  return (
    <>
      <div className="page-head"><div><h2>کارتابل تأیید مدیرکل</h2><p>مرتب‌شده بر اساس نزدیک‌ترین مهلت گام.</p></div></div>
      <div className="filters">
        <select aria-label="وضعیت پرونده" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="PENDING_APPROVAL">در انتظار تأیید</option>
          <option value="SUBMITTED">ثبت‌شده</option>
          <option value="IN_REVIEW">در حال بررسی</option>
          <option value="RETURNED">بازگشتی</option>
          <option value="PUBLISHED">منتشرشده</option>
          <option value="UNPUBLISHED">خارج‌شده از انتشار</option>
          <option value="">همه وضعیت‌ها</option>
        </select>
      </div>
      {list.loading ? <Loading /> : null}
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.items.length === 0 ? <Empty title="پرونده‌ای یافت نشد" text="برای دیدن پرونده‌های دیگر، وضعیت را تغییر دهید." /> : null}
      {list.data && list.data.items.length > 0 ? (
        <div className="card table-wrap">
          <table className="responsive">
            <thead><tr><th>کد</th><th>موضوع</th><th>استان</th><th>وضعیت</th><th>مهلت</th></tr></thead>
            <tbody>
              {list.data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label="کد"><bdi className="tracking-id">{item.trackingCode}</bdi></td>
                  <td data-label="موضوع" className="case-subject"><Link href={`/manager/inquiries/${item.id}`}>{item.title || "مشاهده پرونده"}</Link></td>
                  <td data-label="استان">{item.province}</td>
                  <td data-label="وضعیت"><Badge status={item.status} label={item.statusLabel} /></td>
                  <td data-label="مهلت"><SlaBadge level={item.sla.level} label={item.sla.label} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {list.data && <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} busy={list.loading} onPage={setPage} />}
    </>
  );
}
