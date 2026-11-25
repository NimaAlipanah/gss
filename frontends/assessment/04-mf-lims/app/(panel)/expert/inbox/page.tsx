"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth";
import { Badge, Empty, ErrorBox, FaDate, Loading, Pagination, SlaBar, TrackingCode } from "@/components/ui";
import { applyCommittedSearch } from "@/lib/committedSearch";
import {
  buildExpertInboxQuery,
  EXPERT_INBOX_TABS,
  type ExpertInboxTab,
} from "@/lib/expertInboxQuery";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";

export default function ExpertInbox() {
  const router = useRouter();
  const [tab, setTab] = useState<ExpertInboxTab>("all");
  const [page, setPage] = useState(1);
  const [inputQ, setInputQ] = useState("");
  const [q, setQ] = useState("");
  const { user } = useAuth();
  const list = useApi<{ items: Item[]; pageSize: number; total: number }>(
    `/api/inquiries?${buildExpertInboxQuery({ tab, q, page })}`,
  );
  if (!user) return null;

  return (
    <>
      <div className="page-head"><div><h2>کارتابل وارده</h2><p>پذیرش، رد اولیه، ارجاع و تنظیم پاسخ.</p></div></div>
      <div className="tabs">
        {EXPERT_INBOX_TABS.map(({ key, label }) => (
          <button
            key={key}
            className={tab === key ? "on" : ""}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault();
          applyCommittedSearch({
            input: inputQ,
            applied: q,
            setApplied: setQ,
            reload: list.reload,
            setPage,
          });
        }}
      >
        <input
          aria-label="جستجو"
          placeholder="جستجو در متن"
          value={inputQ}
          onChange={(e) => setInputQ(e.target.value)}
        />
        <button type="submit" className="btn small">جستجو</button>
      </form>
      {list.loading ? <Loading /> : null}
      {list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : null}
      {list.data && list.data.items.length === 0 ? <Empty title="کارتابل خالی است" text="پرونده‌ای با این صافی پیدا نشد." /> : null}
      {list.data && list.data.items.length > 0 ? (
        <div className="card table-wrap">
          <table className="responsive">
            <thead><tr><th>کد</th><th>موضوع</th><th>استان</th><th>وضعیت</th><th>مهلت SLA</th><th>تاریخ</th></tr></thead>
            <tbody>
              {list.data.items.map((item) => {
                const href = `/expert/inquiries/${item.id}`;
                return (
                  <tr key={item.id} {...rowNavHandlers(href, (path) => router.push(path))}>
                    <td data-label="کد"><TrackingCode value={item.trackingCode} /></td>
                    <td data-label="موضوع" className="case-subject">
                      <Link className="clamp-2" title={item.title || undefined} href={href}>{item.title || "مشاهده پرونده"}</Link>
                    </td>
                    <td data-label="استان">{item.province}</td>
                    <td data-label="وضعیت"><Badge status={item.status} label={item.statusLabel} /></td>
                    <td data-label="مهلت"><SlaBar level={item.sla.level} label={item.sla.label} /></td>
                    <td data-label="تاریخ"><FaDate value={item.createdAt} /></td>
                  </tr>
                );
              })}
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
