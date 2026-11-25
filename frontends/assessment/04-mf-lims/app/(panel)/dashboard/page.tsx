"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS, toFaDigits, toEnDigits } from "@lims/shared";
import { inquiryPath, useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { ChartView } from "@/components/charts";
import { Badge, Empty, ErrorBox, FaDate, Loading } from "@/components/ui";
import { applicantBucket, applicantStatusLabel, isNoiseTitle } from "@/lib/applicantStatus";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";
import { useFaqList } from "@/lib/use-faq";

interface Dash {
  role: string;
  kpis: null | {
    active: number;
    publicationRate: number;
    rejectionRate: number;
    expirationRate: number;
    avgDays: number;
    slaCompliance: number;
    atRisk: number;
  };
  recent?: { id: string; trackingCode: string; title: string; status: string; statusLabel: string; createdAt: string }[];
  pending: { id: string; trackingCode: string; title: string | null; province: string }[];
  atRisk: { id: string; trackingCode: string; title: string | null; statusLabel: string; remainingDays: number }[];
  workload: { label: string; value: number }[];
  inbox: { submitted: number; inReview: number; returned: number };
  mine: { total: number; open: number; faq: number; unread: number };
}

const APPLICANT_ROLES = new Set(["CULTURAL", "STUDENT", "TEACHER", "PUBLIC", "APPLICANT"]);

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function speechSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

function ApplicantDashSkeleton() {
  return (
    <div className="applicant-dash" aria-busy="true" aria-label="در حال آماده‌سازی پیشخوان">
      <div className="applicant-sk-hero sk" />
      <div className="applicant-sk-spot sk" />
      <div className="applicant-sk-chips">
        {Array.from({ length: 4 }, (_, i) => <span key={i} className="sk applicant-sk-chip" />)}
      </div>
      <div className="applicant-dash-grid">
        <div className="sk applicant-sk-panel" />
        <div className="sk applicant-sk-panel" />
      </div>
    </div>
  );
}

function ApplicantDashboard({
  userName,
  userRole,
  recent,
  faqItems,
  faqLoading,
}: {
  userName: string;
  userRole: string;
  recent: NonNullable<Dash["recent"]>;
  faqItems: { id: string; title: string; publishedAt: string; viewCount: number }[];
  faqLoading: boolean;
}) {
  const router = useRouter();
  const [spot, setSpot] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const suggest = useMemo(() => {
    const q = spot.trim().toLowerCase();
    if (q.length < 2 || /^inq-/i.test(q)) return [];
    return faqItems
      .filter((i) => !isNoiseTitle(i.title) && i.title.toLowerCase().includes(q))
      .slice(0, 5);
  }, [spot, faqItems]);

  useEffect(() => {
    setVoiceOk(speechSupported());
  }, []);

  const stopVoice = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    recRef.current = null;
    setListening(false);
  }, []);

  function startVoice() {
    if (!voiceOk || listening) {
      stopVoice();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "fa-IR";
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript?.trim();
      if (text) setSpot((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  }

  function runSpotlight(e?: React.FormEvent) {
    e?.preventDefault();
    const raw = toEnDigits(spot).trim();
    if (!raw) {
      router.push("/bank");
      return;
    }
    const tracking = raw.replace(/\s+/g, "").toUpperCase();
    const digits = tracking.replace(/\D/g, "");
    if (/^INQ-[\d-]+$/i.test(tracking) || (/^\d{6,}$/.test(digits) && digits.length >= 6)) {
      router.push(`/track?code=${encodeURIComponent(/^INQ-/i.test(tracking) ? tracking : raw)}`);
      return;
    }
    router.push(`/bank?q=${encodeURIComponent(raw)}`);
  }

  const newHref = spot.trim()
    ? `/inquiries/new?subject=${encodeURIComponent(spot.trim())}`
    : "/inquiries/new";

  const chips = useMemo(() => Object.entries(CATEGORY_LABELS).slice(0, 5), []);

  const faqPicks = useMemo(() => {
    return [...faqItems]
      .filter((i) => !isNoiseTitle(i.title))
      .sort((a, b) => {
        const byDate = new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
        if (byDate !== 0) return byDate;
        return (b.viewCount ?? 0) - (a.viewCount ?? 0);
      })
      .slice(0, 4);
  }, [faqItems]);

  const mine = useMemo(() => {
    return [...recent]
      .filter((r) => !isNoiseTitle(r.title) && !/\bundefined\b/i.test(`${r.title}${r.statusLabel}`))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [recent]);

  return (
    <div className="applicant-dash">
      <header className="applicant-dash-hero">
        <h2>سلام {userName || "کاربر"}، چه پرسشی دارید؟</h2>
        <form className="applicant-spotlight" onSubmit={runSpotlight} role="search" autoComplete="off">
          <span className="applicant-spotlight-icon" aria-hidden><Icon name="search" /></span>
          <div className="applicant-spotlight-field">
            <input
              aria-label="جستجو در قوانین، بانک پرسش‌ها یا کد رهگیری"
              placeholder="جستجو در قوانین، بانک پرسش‌ها یا کد رهگیری…"
              value={spot}
              onChange={(e) => setSpot(e.target.value)}
            />
            {suggest.length > 0 ? (
              <ul className="applicant-suggest" role="listbox" aria-label="پیشنهاد بانک">
                {suggest.map((item) => (
                  <li key={item.id}>
                    <button type="button" role="option" onClick={() => router.push(`/bank/${item.id}`)}>
                      {item.title}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {voiceOk ? (
            <button
              type="button"
              className={`btn icon-ctrl ghost${listening ? " is-listening" : ""}`}
              aria-pressed={listening}
              aria-label="پایلوت صوتی"
              title="پایلوت صوتی"
              onClick={startVoice}
            >
              <Icon name="comment" />
            </button>
          ) : null}
          <Link className="btn applicant-cta" href={newHref}>
            + ثبت استعلام جدید
          </Link>
        </form>
        <div className="applicant-chips" role="list">
          {chips.map(([code, label]) => (
            <Link
              key={code}
              role="listitem"
              className="applicant-chip"
              href={`/bank?categoryCode=${encodeURIComponent(code)}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </header>

      <div className="applicant-dash-grid">
        <section className="card applicant-panel" aria-labelledby="dash-mine">
          <div className="applicant-panel-head">
            <h3 id="dash-mine">استعلام‌های من</h3>
            <Link className="btn small ghost" href="/my/inquiries">مشاهده همه ←</Link>
          </div>
          {mine.length === 0 ? (
            <div className="applicant-empty">
              <Empty title="هنوز استعلامی ندارید" text="از بانک شروع کنید یا اولین پرونده را ثبت کنید." />
              <Link className="btn" href="/inquiries/new">+ ثبت اولین استعلام</Link>
            </div>
          ) : (
            <ul className="applicant-case-list">
              {mine.map((item) => {
                const href = inquiryPath(userRole, item.id);
                const bucket = applicantBucket(item.status);
                const label = applicantStatusLabel(item.status, item.statusLabel);
                return (
                  <li key={item.id} className="applicant-case-card">
                    <div className="applicant-case-top">
                      <Link href={href} className="applicant-case-title clamp-2">
                        {item.title || "پرونده"}
                      </Link>
                      <span className={`applicant-pill bucket-${bucket}`}>{label}</span>
                    </div>
                    <div className="applicant-case-meta">
                      <bdi className="tracking-id tabular">{item.trackingCode}</bdi>
                      <span>ثبت <FaDate value={item.createdAt} /></span>
                    </div>
                    {bucket === "answered" ? (
                      <>
                        <div className="applicant-case-actions">
                          <Link className="btn small secondary" href={href}>مشاهده پاسخ</Link>
                        </div>
                        <div className="applicant-feedback" role="group" aria-label="بازخورد پاسخ">
                          <span>آیا این پاسخ ابهام شما را برطرف کرد؟</span>
                          <button type="button" className="btn small ghost" aria-label="مفید">👍</button>
                          <button type="button" className="btn small ghost" aria-label="غیرمفید">👎</button>
                        </div>
                      </>
                    ) : null}
                    {bucket === "action" ? (
                      <div className="applicant-case-actions">
                        <Link className="btn small warn" href={href}>بارگذاری مدارک</Link>
                      </div>
                    ) : null}
                    {bucket === "open" ? (
                      <p className="hint">در حال بررسی · آخرین بروزرسانی <FaDate value={item.createdAt} /></p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="card applicant-panel" aria-labelledby="dash-faq">
          <div className="applicant-panel-head">
            <h3 id="dash-faq">پاسخ‌های مصوب منتخب</h3>
          </div>
          {faqLoading ? <div className="sk applicant-sk-lines" aria-hidden /> : null}
          {!faqLoading && faqPicks.length === 0 ? (
            <Empty title="موردی نیست" text="هنوز پاسخ مصوبی در بانک نیست." />
          ) : (
            <ul className="applicant-faq-list">
              {faqPicks.map((item) => (
                <li key={item.id}>
                  <Link href={`/bank/${item.id}`} className="applicant-faq-item">
                    <strong className="clamp-2">{item.title}</strong>
                    <span className="trust-seal">تأیید مدیرکل · <FaDate value={item.publishedAt} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="btn small ghost applicant-faq-more" href="/bank">مشاهده بانک ←</Link>
        </aside>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const dash = useApi<Dash>("/api/dashboard");
  const faq = useFaqList("/api/faq?page=1");
  const isApplicant = Boolean(user && APPLICANT_ROLES.has(user.role));

  if (!user) return null;
  if (dash.loading) return isApplicant ? <ApplicantDashSkeleton /> : <Loading />;
  if (dash.error || !dash.data) {
    return <ErrorBox message={dash.error || "پیشخوان در دسترس نیست"} onRetry={dash.reload} />;
  }
  const data = dash.data;

  if (isApplicant) {
    return (
      <ApplicantDashboard
        userName={user.fullName}
        userRole={user.role}
        recent={data.recent ?? []}
        faqItems={faq.data?.items ?? []}
        faqLoading={faq.loading}
      />
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>پیشخوان {user.fullName}</h2>
          <p>وضعیت پرونده‌ها و شاخص‌های رسیدگی</p>
        </div>
        {!data.kpis ? <Link className="btn" href="/inquiries/new"><Icon name="form" /> ثبت استعلام</Link> : null}
      </div>
      {data.kpis ? (
        <div className="grid kpis">
          <Kpi label="پرونده‌های فعال" value={data.kpis.active} trend="up" />
          <Kpi label="نرخ انتشار" value={`${toFaDigits(data.kpis.publicationRate)}٪`} trend="up" />
          <Kpi label="نرخ رد" value={`${toFaDigits(data.kpis.rejectionRate)}٪`} trend="down" />
          <Kpi label="پایبندی به مهلت" value={`${toFaDigits(data.kpis.slaCompliance)}٪`} trend={data.kpis.slaCompliance >= 70 ? "up" : "down"} />
        </div>
      ) : null}
      <div className="grid two" style={{ marginTop: 14 }}>
        <section className="card">
          <h3>{user.role === "DIRECTOR_GENERAL" ? "در انتظار تأیید" : user.role === "LEGAL_EXPERT" ? "خلاصه کارتابل" : "آخرین استعلام‌ها"}</h3>
          {user.role === "LEGAL_EXPERT" ? (
            <p>جدید {toFaDigits(data.inbox.submitted)} · در حال بررسی {toFaDigits(data.inbox.inReview)} · بازگشتی {toFaDigits(data.inbox.returned)}</p>
          ) : null}
          {(data.pending.length ? data.pending : data.recent || []).length === 0 ? (
            <Empty title="موردی در این نما نیست" text="با ثبت استعلام تازه، اینجا به‌روز می‌شود." />
          ) : (
            <div className="table-wrap"><table className="responsive">
              <thead><tr><th>کد</th><th>موضوع</th><th>وضعیت</th></tr></thead>
              <tbody>
                {(data.pending.length ? data.pending : data.recent || []).map((item) => {
                  const href = inquiryPath(user.role, item.id);
                  return (
                    <tr key={item.id} {...rowNavHandlers(href, (path) => router.push(path))}>
                      <td data-label="کد"><bdi className="tracking-id">{item.trackingCode}</bdi></td>
                      <td data-label="موضوع" className="case-subject"><Link href={href}>{item.title || "مشاهده پرونده"}</Link></td>
                      <td data-label="وضعیت">{"statusLabel" in item && (item as { status?: string }).status ? <Badge status={(item as { status: string }).status} label={(item as { statusLabel: string }).statusLabel} /> : "در انتظار تأیید"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
          <p><Link className="btn small ghost" href={user.role === "ADMIN" || user.role === "AUDITOR" ? "/reports" : user.role === "DIRECTOR_GENERAL" ? "/manager/inbox" : user.role === "LEGAL_EXPERT" ? "/expert/inbox" : "/my/inquiries"}>مشاهده فهرست کامل <Icon name="arrow" /></Link></p>
        </section>
        <section className="card">
          <h3>{data.kpis ? "توزیع بار و موارد در معرض خطر" : "راهنما"}</h3>
          {data.workload.length ? <ChartView chart={{ type: "bar", points: data.workload }} /> : null}
          {data.atRisk.slice(0, 5).map((item) => {
            const href = inquiryPath(user.role, item.id);
            return (
              <p key={item.id} {...rowNavHandlers(href, (path) => router.push(path))}>
                <Link href={href}>{item.trackingCode}</Link> · {item.statusLabel} · {toFaDigits(item.remainingDays)} روز
              </p>
            );
          })}
        </section>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  trend,
  href,
}: {
  label: string;
  value: number | string;
  trend?: "up" | "down";
  href?: string;
}) {
  const inner = (
    <>
      <div className="num tabular">{typeof value === "number" ? toFaDigits(value) : value}</div>
      <div className="lbl">{label}</div>
      {trend ? <div className={`trend ${trend}`} aria-hidden>{trend === "up" ? "▲" : "▼"}</div> : null}
    </>
  );
  if (href) {
    return (
      <Link className="card kpi" href={href} aria-label={label}>
        {inner}
      </Link>
    );
  }
  return <article className="card kpi">{inner}</article>;
}
