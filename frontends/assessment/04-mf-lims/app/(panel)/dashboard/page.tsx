"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toFaDigits } from "@lims/shared";
import { inquiryPath, useAuth } from "@/components/auth";
import { Icon } from "@/components/icon";
import { ChartView } from "@/components/charts";
import { Badge, Empty, ErrorBox, Loading } from "@/components/ui";
import { rowNavHandlers } from "@/lib/rowNav";
import { useApi } from "@/lib/use-api";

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

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const dash = useApi<Dash>("/api/dashboard");
  if (dash.loading) return <Loading />;
  if (dash.error || !dash.data || !user) return <ErrorBox message={dash.error || "داشبورد در دسترس نیست"} onRetry={dash.reload} />;
  const data = dash.data;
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
      ) : (
        <div className="grid kpis">
          <Kpi label="استعلام‌های من" value={data.mine.total} trend="up" href="/my/inquiries" />
          <Kpi label="در جریان رسیدگی" value={data.mine.open} href="/my/inquiries" />
          <Kpi label="بانک پرسش‌ها" value={data.mine.faq} href="/bank" />
          <Kpi label="اعلان‌ها" value={data.mine.unread} href="/notifications" />
        </div>
      )}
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
          {!data.kpis ? <p>پیش از ثبت پرسش تازه، بانک پرسش‌های منتشرشده را ببینید. اگر پاسخ آنجا بود، نیازی به استعلام جدید نیست.</p> : null}
          {!data.kpis && <Link className="btn small secondary" href="/bank"><Icon name="book" /> بانک پرسش‌ها</Link>}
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
