"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toEnDigits } from "@lims/shared";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth";
import { Shell } from "@/components/shell";
import { Emblem, FaDate, Loading } from "@/components/ui";

export default function TrackPage() {
  const { user, ready } = useAuth();
  const params = useSearchParams();
  const urlCode = toEnDigits(params.get("code") || "").trim();
  const [code, setCode] = useState(urlCode);
  const [result, setResult] = useState<{ statusLabel: string; createdAt: string; deliveredAt: string | null; publishedAt: string | null; closedAt: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoKey = useRef("");

  async function lookup(raw: string) {
    const value = toEnDigits(raw).trim();
    if (!value) return;
    setError(null);
    setBusy(true);
    try {
      setResult(await api(`/api/track/${encodeURIComponent(value)}`));
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "یافت نشد");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setCode(urlCode);
    if (!urlCode || !user || autoKey.current === urlCode) return;
    autoKey.current = urlCode;
    void lookup(urlCode);
  }, [urlCode, user]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await lookup(code);
  }

  const body = user ? (
    <form className="card tracking-card" onSubmit={onSubmit}>
      <h2>پیگیری با کد رهگیری</h2>
      <div className="field">
        <label htmlFor="code">کد رهگیری</label>
        <input id="code" dir="ltr" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="INQ-1405-000101" />
      </div>
      <button className="btn" disabled={busy} type="submit">{busy ? "در حال پیگیری" : "پیگیری"}</button>
      {error ? <div className="banner bad" role="alert">{error}</div> : null}
      {result ? (
        <div className="tracking-result" role="status">
          <span className="badge">{result.statusLabel}</span>
          <p>تاریخ ثبت <FaDate value={result.createdAt} /></p>
          {result.deliveredAt ? <p>تاریخ ابلاغ <FaDate value={result.deliveredAt} /></p> : null}
          <Link className="btn small ghost" href="/my/inquiries">مشاهده استعلام‌های من</Link>
        </div>
      ) : null}
    </form>
  ) : (
    <section className="card tracking-card">
      <h2>پیگیری با کد رهگیری</h2>
      <p>پیگیری فقط برای مالک استعلام است. با همان حسابی وارد شوید که پرونده را ثبت کرده است.</p>
      <Link className="btn" href="/">ورود به سامانه</Link>
    </section>
  );
  if (!ready) return <Loading />;
  if (user) return <Shell>{body}</Shell>;
  return (
    <>
      <header className="mast">
        <div className="brand"><Emblem /><h1>پیگیری استعلام</h1></div>
        <Link className="btn small ghost" href="/">ورود</Link>
      </header>
      <main className="main public-main" id="main">{body}</main>
    </>
  );
}
