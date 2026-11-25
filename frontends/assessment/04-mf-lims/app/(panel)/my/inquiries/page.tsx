"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS } from "@lims/shared";
import { inquiryPath, useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { Empty, ErrorBox, FaDate, FaNum, Loading, Pagination, TrackingCode } from "@/components/ui";
import {
  applicantActionLabel,
  applicantBucket,
  applicantStatusLabel,
  type ApplicantBucket,
} from "@/lib/applicantStatus";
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

type FilterKey = "all" | ApplicantBucket;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "action", label: "نیاز به اقدام" },
  { key: "open", label: "در جریان" },
  { key: "answered", label: "پاسخ‌داده‌شده" },
  { key: "closed", label: "بسته‌شده" },
];

export default function MyInquiries() {
  const router = useRouter();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const list = useApi<List>(`/api/inquiries?page=${page}`);

  const sorted = useMemo(() => {
    const items = [...(list.data?.items ?? [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return items;
  }, [list.data?.items]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: sorted.length, action: 0, open: 0, answered: 0, closed: 0 };
    for (const item of sorted) {
      const b = applicantBucket(item.status);
      c[b] = (c[b] ?? 0) + 1;
    }
    return c;
  }, [sorted]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const catLabel = category ? CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] : "";
    return sorted.filter((item) => {
      if (filter !== "all" && applicantBucket(item.status) !== filter) return false;
      if (catLabel && item.categoryLabel !== catLabel) return false;
      if (!needle) return true;
      const hay = `${item.trackingCode} ${item.title ?? ""}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [sorted, filter, q, category]);

  if (!user) return null;

  return (
    <div className="my-inq">
      <div className="page-head">
        <div>
          <h2>استعلام‌های من</h2>
          <p>فقط پرونده‌هایی که خودتان ثبت کرده‌اید.</p>
        </div>
        <Link className="btn" href="/inquiries/new"><Icon name="form" /> ثبت استعلام جدید</Link>
      </div>

      <div className="my-inq-toolbar card">
        <div className="my-inq-filters" role="tablist" aria-label="فیلتر وضعیت">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={filter === f.key ? "on" : ""}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className="tabular"><FaNum value={counts[f.key] ?? 0} /></span>
            </button>
          ))}
        </div>
        <div className="my-inq-search">
          <input
            aria-label="جستجوی کد یا موضوع"
            placeholder="کد یا موضوع…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select aria-label="دسته موضوعی" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">همه دسته‌ها</option>
            {Object.entries(CATEGORY_LABELS).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && <Loading />}
      {list.data && (visible.length === 0 ? (
        <Empty title="موردی نیست" text="فیلتر را عوض کنید یا استعلام تازه ثبت کنید." />
      ) : (
        <div className="card table-wrap">
          <table className="responsive my-inq-table">
            <thead>
              <tr>
                <th>کد رهگیری</th>
                <th>موضوع</th>
                <th>دسته</th>
                <th>وضعیت</th>
                <th>تاریخ</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const href = inquiryPath(user.role, item.id);
                const bucket = applicantBucket(item.status);
                const label = applicantStatusLabel(item.status, item.statusLabel);
                return (
                  <tr key={item.id} {...rowNavHandlers(href, (path) => router.push(path))}>
                    <td data-label="کد"><TrackingCode value={item.trackingCode} /></td>
                    <td data-label="موضوع" className="case-subject">{item.title || "—"}</td>
                    <td data-label="دسته">{item.categoryLabel || "—"}</td>
                    <td data-label="وضعیت"><span className={`applicant-pill bucket-${bucket}`}>{label}</span></td>
                    <td data-label="تاریخ"><FaDate value={item.createdAt} /></td>
                    <td data-label="عملیات">
                      <Link
                        className={`btn small ${bucket === "answered" ? "" : bucket === "action" ? "warn" : "secondary"}`}
                        href={href}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {applicantActionLabel(item.status)}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      {list.data && (
        <Pagination
          page={page}
          pageSize={list.data.pageSize}
          total={list.data.total}
          busy={list.loading}
          onPage={setPage}
        />
      )}
    </div>
  );
}
