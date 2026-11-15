"use client";

import { useState } from "react";
import Link from "next/link";
import { CATEGORY_LABELS } from "@lims/shared";
import { useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { Shell } from "@/components/shell";
import { Emblem, Empty, ErrorBox, FaDate, FaNum, Loading, Pagination } from "@/components/ui";
import { useApi } from "@/lib/use-api";

export default function BankPage() {
  const { user, ready } = useAuth();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [categoryCode, setCategoryCode] = useState("");
  const data = useApi<{ pageSize: number; total: number; items: { id: string; title: string; excerpt: string; categoryName: string; publishedAt: string; viewCount: number }[] }>(
    `/api/faq?q=${encodeURIComponent(q)}&categoryCode=${categoryCode}&page=${page}`,
  );
  const body = (
    <>
      <div className="page-head"><div><h2>بانک پرسش‌های پرتکرار</h2><p>فقط پاسخ‌های تأیید و منتشرشده.</p></div></div>
      <div className="filters">
        <input aria-label="عبارت جستجو" placeholder="عبارت جستجو" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select aria-label="دسته" value={categoryCode} onChange={(e) => { setCategoryCode(e.target.value); setPage(1); }}>
          <option value="">همه دسته‌ها</option>
          {Object.entries(CATEGORY_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select>
      </div>
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorBox message={data.error} onRetry={data.reload} /> : null}
      {data.data && data.data.items.length === 0 ? <Empty title="پاسخی یافت نشد" text="عبارت را کوتاه‌تر کنید یا استعلام تازه ثبت کنید." /> : null}
      <div className="grid">
        {data.data?.items.map((item) => (
          <Link key={item.id} href={`/bank/${item.id}`} className="card bank-card">
            <h3>{item.title}<Icon name="arrow" /></h3>
            <p>{item.excerpt}</p>
            <div className="hint"><span>{item.categoryName} · بازدید <FaNum value={item.viewCount} /></span><FaDate value={item.publishedAt} /></div>
          </Link>
        ))}
      </div>
      {data.data && <Pagination page={page} pageSize={data.data.pageSize} total={data.data.total} busy={data.loading} onPage={setPage} />}
    </>
  );
  if (!ready) return <Loading />;
  if (user) return <Shell>{body}</Shell>;
  return (
    <>
      <header className="mast"><div className="brand"><Emblem /><div><h1>بانک پرسش‌ها</h1><p>دسترسی عمومی به پاسخ‌های منتشرشده</p></div></div><Link className="btn small secondary" href="/">ورود</Link></header>
      <main className="main public-main" id="main">{body}</main>
    </>
  );
}
