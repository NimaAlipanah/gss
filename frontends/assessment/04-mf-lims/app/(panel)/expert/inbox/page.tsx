"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth";
import { Badge, Empty, ErrorBox, FaDate, Loading, Pagination, SlaBadge } from "@/components/ui";
import { useApi } from "@/lib/use-api";

const TABS = [
  ["", "همه"],
  ["SUBMITTED", "جدید"],
  ["IN_REVIEW", "در حال بررسی"],
  ["RETURNED", "بازگشتی"],
  ["PENDING_APPROVAL", "ارسال‌شده"],
] as const;

export default function ExpertInbox() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const { user } = useAuth();
  const list = useApi<{ items: Item[]; pageSize: number; total: number }>(`/api/inquiries?${new URLSearchParams({ status, q, sort: "sla", page: String(page) })}`);
  if (!user) return null;
  return (
    <>
      <div className="page-head"><div><h2>کارتابل کارشناس</h2><p>پذیرش، رد اولیه، ارجاع و تنظیم پاسخ.</p></div></div>
      <div className="tabs">
        {TABS.map(([value, label]) => (
          <button key={label} className={status === value ? "on" : ""} aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{label}</button>
        ))}
      </div>
      <div className="filters">
        <input aria-label="جستجو" placeholder="جستجو در متن" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      {list.loading ? <Loading /> : null}
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.items.length === 0 ? <Empty title="کارتابل خالی است" text="پرونده‌ای با این صافی پیدا نشد." /> : null}
      {list.data && list.data.items.length > 0 ? (
        <div className="card table-wrap">
          <table className="responsive">
            <thead><tr><th>کد</th><th>موضوع</th><th>استان</th><th>وضعیت</th><th>مهلت</th><th>تاریخ</th></tr></thead>
            <tbody>
              {list.data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label="کد"><bdi className="tracking-id">{item.trackingCode}</bdi></td>
                  <td data-label="موضوع" className="case-subject"><Link href={`/expert/inquiries/${item.id}`}>{item.title || "مشاهده پرونده"}</Link></td>
                  <td data-label="استان">{item.province}</td>
                  <td data-label="وضعیت"><Badge status={item.status} label={item.statusLabel} /></td>
                  <td data-label="مهلت"><SlaBadge level={item.sla.level} label={item.sla.label} /></td>
                  <td data-label="تاریخ"><FaDate value={item.createdAt} /></td>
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

interface Item {
  id: string;
  trackingCode: string;
  title: string | null;
  province: string | null;
  status: string;
  statusLabel: string;
  createdAt: string;
  sla: { level: string; label: string };
}
