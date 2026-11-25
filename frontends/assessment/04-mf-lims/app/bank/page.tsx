"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATEGORY_LABELS } from "@lims/shared";
import { useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { Shell } from "@/components/shell";
import { Emblem, Empty, ErrorBox, FaDate, FaNum, Loading, Pagination } from "@/components/ui";
import { applyCommittedSearch } from "@/lib/committedSearch";
import { useFaqList } from "@/lib/use-faq";

export default function BankPage() {
  const { user, ready } = useAuth();
  const params = useSearchParams();
  const urlQ = params.get("q") || "";
  const [page, setPage] = useState(1);
  const [inputQ, setInputQ] = useState(urlQ);
  const [q, setQ] = useState(urlQ);
  const [categoryCode, setCategoryCode] = useState("");
  const data = useFaqList(
    `/api/faq?q=${encodeURIComponent(q)}&categoryCode=${categoryCode}&page=${page}`,
  );
  const cats = useMemo(() => Object.entries(CATEGORY_LABELS), []);

  useEffect(() => {
    setInputQ(urlQ);
    setQ(urlQ);
    setPage(1);
  }, [urlQ]);

  const body = (
    <>
      <section className="faq-hero">
        <svg className="scales" viewBox="0 0 64 64" aria-hidden>
          <path d="M12 18h40M32 18v34M18 18l-8 16h16zm28 0l-8 16h16z" fill="none" stroke="#fff" strokeWidth="3" />
        </svg>
        <div className="page-head" style={{ color: "#fff", marginBottom: 14 }}>
          <div>
            <h2 style={{ color: "#fff" }}>بانک پرسش‌های پرتکرار</h2>
            <p style={{ color: "#d7e6e6" }}>فقط پاسخ‌های تأیید و منتشرشده</p>
          </div>
        </div>
        <form
          className="faq-search"
          onSubmit={(e) => {
            e.preventDefault();
            applyCommittedSearch({
              input: inputQ,
              applied: q,
              setApplied: setQ,
              reload: data.reload,
              setPage,
            });
          }}
        >
          <input
            aria-label="عبارت جستجو"
            placeholder="جستجو در پرسش‌ها…"
            value={inputQ}
            onChange={(e) => setInputQ(e.target.value)}
          />
          <button className="btn gold" type="submit"><Icon name="search" /> جستجو</button>
        </form>
        <div className="faq-cats" role="tablist" aria-label="دسته‌ها" dir="rtl">
          <button type="button" className={!categoryCode ? "on" : ""} onClick={() => { setCategoryCode(""); setPage(1); }}>همه</button>
          {cats.map(([code, label]) => (
            <button key={code} type="button" className={categoryCode === code ? "on" : ""} onClick={() => { setCategoryCode(code); setPage(1); }}>{label}</button>
          ))}
        </div>
      </section>
      <div className="faq-layout">
        <div>
          {data.loading ? <Loading /> : null}
          {data.error ? (
            <ErrorBox message={data.error} onRetry={data.authDenied ? undefined : data.reload} />
          ) : null}
          {data.authDenied && !user ? (
            <p className="hint" style={{ marginTop: 8 }}>
              <Link href="/">ورود به سامانه</Link> برای ادامه، یا بعداً دوباره تلاش کنید.
            </p>
          ) : null}
          {data.fromFallback ? (
            <p className="hint" role="status">نمایش آزمایشی (DEMO seed) — محتوای زندهٔ بانک نیست.</p>
          ) : null}
          {data.data && data.data.items.length === 0 ? <Empty title="پاسخی یافت نشد" text="عبارت را کوتاه‌تر کنید یا استعلام تازه ثبت کنید." /> : null}
          <div className="grid">
            {data.data?.items.map((item) => (
              <Link key={item.id} href={`/bank/${item.id}`} className="card bank-card qa-card">
                <span className="badge s-PUBLISHED"><Icon name="book" /> منتشرشده</span>
                <h3 className="clamp-2" title={item.title}>{item.title}</h3>
                <p className="clamp-2">{item.excerpt}</p>
                <div className="meta-row">
                  <span className="hint"><Icon name="check" /> مفید · بازدید <FaNum value={item.viewCount} /></span>
                  <span className="hint">{item.categoryName} · <FaDate value={item.publishedAt} /></span>
                </div>
              </Link>
            ))}
          </div>
          {data.data && <Pagination page={page} pageSize={data.data.pageSize} total={data.data.total} busy={data.loading} onPage={setPage} />}
        </div>
        <aside className="faq-rail" aria-label="فهرست دسته‌ها">
          <h3><Icon name="folder" /> دسته‌بندی</h3>
          <button type="button" className={!categoryCode ? "on" : ""} onClick={() => { setCategoryCode(""); setPage(1); }}>همه دسته‌ها</button>
          {cats.map(([code, label]) => (
            <button key={code} type="button" className={categoryCode === code ? "on" : ""} onClick={() => { setCategoryCode(code); setPage(1); }}>{label}</button>
          ))}
          {user ? <Link className="btn small secondary" href="/inquiries/new" style={{ marginTop: 12 }}><Icon name="form" /> ثبت پرسش تازه</Link> : null}
        </aside>
      </div>
    </>
  );
  if (!ready) return <Loading />;
  if (user) return <Shell>{body}</Shell>;
  return (
    <>
      <header className="topbar">
        <div className="topbar-brand"><Emblem /><div><h1>بانک پرسش‌ها</h1><p>دسترسی عمومی به پاسخ‌های منتشرشده</p></div></div>
        <Link className="btn small secondary" href="/">ورود</Link>
      </header>
      <main className="main public-main" id="main">{body}</main>
    </>
  );
}
