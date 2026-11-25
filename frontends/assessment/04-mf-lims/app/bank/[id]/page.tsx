"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { APPLICANT_ROLES, COMMENT_TYPE_LABELS, toFaDigits } from "@lims/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/components/auth";
import { Shell } from "@/components/shell";
import { Icon } from "@/components/icon";
import { Emblem, ErrorBox, FaDate, Loading } from "@/components/ui";
import { useApi } from "@/lib/use-api";
import { useFaqDetail } from "@/lib/use-faq";

export default function BankDetail() {
  const params = useParams<{ id: string }>();
  const { user, ready } = useAuth();
  const detail = useFaqDetail(params.id);
  const comments = useApi<{ id: string; text: string; author: string; typeLabel: string; expertReply?: string | null }[]>(
    user ? `/api/faq/${params.id}/comments` : null,
  );
  const [text, setText] = useState("");
  const [type, setType] = useState("NORMAL");
  const [captcha, setCaptcha] = useState<{ id: string; question: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canParticipate = APPLICANT_ROLES.some((role) => role === user?.role);

  async function rate(helpful: boolean) {
    setError(null);
    setBusy(true);
    try {
      const votes = await api<{ helpfulCount: number; unhelpfulCount: number }>(`/api/faq/${params.id}/ratings`, { method: "POST", body: JSON.stringify({ helpful }) });
      setRating({ helpful: votes.helpfulCount, unhelpful: votes.unhelpfulCount });
      setMsg("ارزیابی شما ثبت شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت ارزیابی انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  const [rating, setRating] = useState<{ helpful: number; unhelpful: number } | null>(null);

  async function sendComment() {
    setError(null);
    setMsg(null);
    setBusy(true);
    try {
      if (!captcha) {
        setCaptcha(await api<{ id: string; question: string }>("/api/auth/captcha"));
        return;
      }
      await api(`/api/faq/${params.id}/comments`, { method: "POST", body: JSON.stringify({ type, text, captchaId: captcha.id, captchaAnswer: answer }) });
      setMsg("نظر شما برای بررسی کارشناس ثبت شد.");
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت نظر ناموفق بود.");
    } finally {
      if (captcha) { setCaptcha(null); setAnswer(""); }
      setBusy(false);
    }
  }

  const body = (
    <>
      <Link className="btn small ghost" href="/bank"><Icon name="book" /> بانک پرسش‌ها</Link>
      {detail.loading ? <Loading /> : null}
      {detail.error ? <ErrorBox message={detail.error} /> : null}
      {detail.authDenied && !user ? (
        <p className="hint"><Link href="/">ورود به سامانه</Link> برای مشاهدهٔ پرسش.</p>
      ) : null}
      {detail.fromFallback ? (
        <p className="hint" role="status">نمایش آزمایشی (DEMO seed) — محتوای زنده نیست.</p>
      ) : null}
      {detail.data ? (
        <article className="card faq-detail">
          <div className="row-actions" style={{ marginBottom: 8 }}>
            <span className="seal"><Icon name="shield" /> مهر تأیید حقوقی</span>
            <span className="badge s-PUBLISHED"><Icon name="book" /> منتشرشده</span>
          </div>
          <p className="hint">{detail.data.categoryName} · <FaDate value={detail.data.publishedAt} /></p>
          <h2>{detail.data.title}</h2>
          <p className="long-text">{detail.data.question}</p>
          <h3>پاسخ تأییدشده</h3>
          <p className="long-text">{detail.data.response}</p>
          {detail.data.references.length ? (
            <div className="attach-pills">{detail.data.references.map((ref) => <span className="ref-pill" key={ref}>{ref}</span>)}</div>
          ) : null}
          {canParticipate ? (
            <div className="row-actions">
              <button className="btn small secondary" disabled={busy} onClick={() => void rate(true)}>مفید بود ({toFaDigits(rating?.helpful ?? detail.data.helpful)})</button>
              <button className="btn small ghost" disabled={busy} onClick={() => void rate(false)}>مفید نبود ({toFaDigits(rating?.unhelpful ?? detail.data.unhelpful)})</button>
            </div>
          ) : null}
        </article>
      ) : null}
      {error ? <ErrorBox message={error} /> : null}
      {msg ? <div className="banner good" role="status">{msg}</div> : null}
      {detail.data && <section className="card faq-detail">
        <h3>نظرهای منتشرشده</h3>
        {comments.data?.map((item) => (
          <p key={item.id}><strong>{item.author}</strong> · {item.typeLabel}<br />{item.text}{item.expertReply ? <><br />پاسخ: {item.expertReply}</> : null}</p>
        ))}
        {canParticipate ? (
          <>
            <div className="field">
              <label htmlFor="ctype">نوع نظر</label>
              <select id="ctype" value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(COMMENT_TYPE_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="ctext">متن نظر</label><textarea id="ctext" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></div>
            {captcha ? <div className="field"><label htmlFor="cc">{captcha.question}</label><input id="cc" value={answer} onChange={(e) => setAnswer(e.target.value)} /></div> : null}
            <button className="btn" disabled={busy || !text.trim() || Boolean(captcha && !answer.trim())} onClick={() => void sendComment()}>{captcha ? "ثبت نظر" : "دریافت کد امنیتی"}</button>
          </>
        ) : !user ? <p><Link href="/">برای ثبت نظر و ارزیابی وارد شوید</Link></p> : null}
      </section>}
    </>
  );
  if (!ready) return <Loading />;
  if (user) return <Shell>{body}</Shell>;
  return <><header className="mast"><div className="brand"><Emblem /><h1>بانک پرسش‌ها</h1></div><a href="/">ورود</a></header><main className="main public-main" id="main">{body}</main></>;
}
