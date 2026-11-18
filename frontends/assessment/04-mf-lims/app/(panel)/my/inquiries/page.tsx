"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { inquiryPath, useAuth } from "@/components/auth";
import { Badge, Empty, ErrorBox, FaDate, Loading, Pagination, SlaBadge } from "@/components/ui";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";

interface List {
  pageSize: number;
  total: number;
  items: {
    id: string;
    trackingCode: string;
    title: string | null;
    status: string;
    statusLabel: string;
    createdAt: string;
    sla: { level: string; label: string };
    categoryLabel: string | null;
  }[];
}

export default function MyInquiries() {
  const router = useRouter();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const list = useApi<List>(`/api/inquiries?page=${page}`);
  if (!user) return null;
  return (
    <>
      <div className="page-head"><div><h2>استعلام‌های من</h2><p>فقط پرونده‌هایی که خودتان ثبت کرده‌اید.</p></div></div>
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && <Loading />}
      {list.data && (list.data.items.length === 0 ? <Empty title="هنوز استعلامی ندارید" text="از بانک پرسش‌ها شروع کنید یا استعلام تازه ثبت کنید." /> : (
        <div className="card table-wrap">
          <table className="responsive">
            <thead><tr><th>کد</th><th>موضوع</th><th>دسته</th><th>وضعیت</th><th>مهلت</th><th>تاریخ</th></tr></thead>
            <tbody>
              {list.data.items.map((item) => {
                const href = inquiryPath(user.role, item.id);
                return (
                  <tr key={item.id} {...rowNavHandlers(href, (path) => router.push(path))}>
                    <td data-label="کد"><bdi className="tracking-id">{item.trackingCode}</bdi></td>
                    <td data-label="موضوع" className="case-subject"><Link href={href}>{item.title || "مشاهده پرونده"}</Link></td>
                    <td data-label="دسته">{item.categoryLabel}</td>
                    <td data-label="وضعیت"><Badge status={item.status} label={item.statusLabel} /></td>
                    <td data-label="مهلت"><SlaBadge level={item.sla.level} label={item.sla.label} /></td>
                    <td data-label="تاریخ"><FaDate value={item.createdAt} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      {list.data && <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} busy={list.loading} onPage={setPage} />}
    </>
  );
}
