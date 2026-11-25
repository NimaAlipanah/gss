"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATEGORY_LABELS } from "@lims/shared";
import { useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { Shell } from "@/components/shell";
import { Emblem, Empty, ErrorBox, FaDate, FaNum, Loading, Pagination } from "@/components/ui";
import { isNoiseTitle } from "@/lib/applicantStatus";
import { applyCommittedSearch } from "@/lib/committedSearch";
import { useFaqDetail, useFaqList } from "@/lib/use-faq";

export default function BankPage() {
  const { user, ready } = useAuth();
  const params = useSearchParams();
  const urlQ = params.get("q") || "";
  const urlCat = params.get("categoryCode") || "";
  const [page, setPage] = useState(1);
  const [inputQ, setInputQ] = useState(urlQ);
  const [q, setQ] = useState(urlQ);
  const [categoryCode, setCategoryCode] = useState(urlCat);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const data = useFaqList(
    `/api/faq?q=${encodeURIComponent(q)}&categoryCode=${categoryCode}&page=${page}`,
  );
  const detail = useFaqDetail(selectedId);
  const cats = useMemo(() => Object.entries(CATEGORY_LABELS), []);

  const items = useMemo(() => {
    const list = [...(data.data?.items ?? [])].filter((i) => !isNoiseTitle(i.title));
    list.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
    return list;
  }, [data.data?.items]);

  useEffect(() => {
    setInputQ(urlQ);
    setQ(urlQ);
    setCategoryCode(urlCat);
    setPage(1);
  }, [urlQ, urlCat]);

  useEffect(() => {
    if (!items.length) {
      setSelectedId(undefined);
      return;
    }
    if (!selectedId || !items.some((i) => i.id === selectedId)) {
      setSelectedId(items[0]?.id);
    }
  }, [items, selectedId]);

  async function copyLink(id: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/legal-inquiry/bank/${id}`);
    } catch { /* ignore */ }
  }

  const body = (
    <div className="bank-md">
      <header className="bank-md-head">
        <div>
          <h2>بانک پرسش‌های مصوب</h2>
          <p>
            {data.data ? (
              <>
                <FaNum value={data.data.total} /> پاسخ منتشرشده
              </>
            ) : (
              "فقط پاسخ‌های تأییدشده مدیرکل"
            )}
          </p>
        </div>
        <form
          className="bank-md-search"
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
          <span className="applicant-spotlight-icon" aria-hidden><Icon name="search" /></span>
          <input
            aria-label="عبارت جستجو"
            placeholder="جستجو در پرسش‌ها…"
            value={inputQ}
            onChange={(e) => setInputQ(e.target.value)}
          />
          <button type="button" className="btn icon-ctrl ghost" aria-label="پایلوت صوتی" title="پایلوت صوتی">
            <Icon name="comment" />
          </button>
          <button className="btn secondary" type="submit">جستجو</button>
        </form>
        <div className="bank-md-cats" role="tablist" aria-label="دسته‌ها" dir="rtl">
          <button type="button" className={!categoryCode ? "on" : ""} onClick={() => { setCategoryCode(""); setPage(1); }}>همه</button>
          {cats.map(([code, label]) => (
            <button key={code} type="button" className={categoryCode === code ? "on" : ""} onClick={() => { setCategoryCode(code); setPage(1); }}>{label}</button>
          ))}
        </div>
      </header>

      {data.fromFallback ? (
        <p className="hint" role="status">نمایش آزمایشی — محتوای زندهٔ بانک نیست.</p>
      ) : null}

      <div className="bank-md-layout">
        <section className="bank-md-list card" aria-label="فهرست پرسش‌ها">
          {data.loading ? <Loading /> : null}
          {data.error ? (
            <ErrorBox message={data.error} onRetry={data.authDenied ? undefined : data.reload} />
          ) : null}
          {!data.loading && items.length === 0 ? (
            <Empty title="پاسخی یافت نشد" text="عبارت را کوتاه‌تر کنید یا استعلام تازه ثبت کنید." />
          ) : null}
          <ul className="bank-md-cards">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`bank-md-card${selectedId === item.id ? " is-selected" : ""}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span className="bank-md-cat">{item.categoryName}</span>
                  <strong className="clamp-2">{item.title}</strong>
                  <p className="clamp-2 hint">{item.excerpt}</p>
                  <span className="hint"><FaDate value={item.publishedAt} /></span>
                </button>
              </li>
            ))}
          </ul>
          {data.data ? (
            <Pagination page={page} pageSize={data.data.pageSize} total={data.data.total} busy={data.loading} onPage={setPage} />
          ) : null}
        </section>

        <aside className="bank-md-pane card" aria-label="مطالعه پاسخ">
          {!selectedId ? (
            <Empty title="یک پرسش انتخاب کنید" text="از فهرست راست، مورد را برگزینید." />
          ) : detail.loading ? (
            <Loading />
          ) : detail.error || !detail.data ? (
            <ErrorBox message={detail.error || "جزئیات در دسترس نیست"} onRetry={detail.reload} />
          ) : (
            <>
              <div className="bank-md-pane-top">
                <span className="trust-seal">تأیید مدیرکل · <FaDate value={detail.data.signedAt || detail.data.publishedAt} /></span>
                <Link className="btn small ghost" href={`/bank/${detail.data.id}`}>
                  نمای کامل ↗
                </Link>
              </div>
              <h3>{detail.data.title}</h3>
              <div className="bank-md-response">
                <p>{detail.data.response}</p>
              </div>
              <Link className="hint bank-md-more" href={`/bank/${detail.data.id}`}>ادامه و نمای صفحه کامل ↗</Link>
              <div className="bank-md-pane-actions">
                <Link className="btn secondary" href={`/bank/${detail.data.id}`}>دریافت PDF</Link>
                <button type="button" className="btn secondary" onClick={() => void copyLink(detail.data!.id)}>کپی لینک</button>
              </div>
              <p className="hint">مفید بود؟ · مفید <FaNum value={detail.data.helpful} /> · غیرمفید <FaNum value={detail.data.unhelpful} /></p>
              <Link
                className="bank-md-cta-out"
                href={`/inquiries/new${q ? `?q=${encodeURIComponent(q)}` : ""}`}
              >
                پاسخ خود را نیافتید؟ ثبت استعلام جدید ←
              </Link>
            </>
          )}
        </aside>
      </div>
    </div>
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
