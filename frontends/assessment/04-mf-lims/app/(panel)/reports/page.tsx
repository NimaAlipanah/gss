"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { currentJalaliYear, toEnDigits, toFaDigits } from "@lims/shared";
import { useAuth } from "@/components/auth";
import { ChartView } from "@/components/charts";
import { Icon, type IconName } from "@/components/icon";
import { DashSkeleton } from "@/components/reports/DashSkeleton";
import { IranProvinceMap } from "@/components/reports/IranProvinceMap";
import { KpiTile } from "@/components/reports/KpiTile";
import { RankBars } from "@/components/reports/RankBars";
import { SlaRadial } from "@/components/reports/SlaRadial";
import { TrendLineChart } from "@/components/reports/TrendLineChart";
import { Empty, ErrorBox } from "@/components/ui";
import {
  avgDaysFromG5,
  slaPercent,
  trendDeltaFromPoints,
  trendSparkValues,
  useReportsDash,
} from "@/lib/useReportsDash";

type CatalogItem = { code: string; title: string; blurb: string };
type CatalogGroup = { key: string; title: string; blurb: string; icon: IconName; items: CatalogItem[] };

const CATALOG: CatalogGroup[] = [
  {
    key: "flow",
    title: "پایش جریان و انحرافات پرونده",
    blurb: "چرخه عمر، رد، بازگشت و بایگانی",
    icon: "folder",
    items: [
      { code: "G1", title: "توزیع وضعیت استعلام‌ها", blurb: "سهم هر وضعیت در کارتابل" },
      { code: "G2", title: "استعلام‌های ردشده", blurb: "علل و زمان رد" },
      { code: "G3", title: "منقضی و بایگانی", blurb: "پرونده‌های بسته‌شده خارج از مسیر" },
      { code: "G4", title: "استعلام‌های بازگشتی", blurb: "تعداد و علت بازگشت" },
    ],
  },
  {
    key: "sla",
    title: "پایش زمان‌بندی و مهلت‌های قانونی",
    blurb: "SLA، زمان پاسخ و ریسک نقض",
    icon: "pulse",
    items: [
      { code: "SLA", title: "پایبندی به مهلت", blurb: "درصد پایبندی به مهلت کل" },
      { code: "G5", title: "تحلیل زمان پاسخ‌گویی", blurb: "روز و ساعت کارشناس/مدیرکل" },
      { code: "G5B", title: "در معرض نقض مهلت", blurb: "هشدار زرد و قرمز" },
    ],
  },
  {
    key: "perf",
    title: "تحلیل عملکرد و مقایسه‌های کلان",
    blurb: "کارشناس، استان، روند و بانک دانش",
    icon: "chart",
    items: [
      { code: "EXPERTS", title: "عملکرد کارشناسان", blurb: "حجم رسیدگی به تفکیک فرد" },
      { code: "PROVINCES", title: "مقایسه استان‌ها", blurb: "نرخ انتشار استانی" },
      { code: "PARETO", title: "تحلیل پارتو علل رد", blurb: "رتبه‌بندی علت‌ها" },
      { code: "TREND", title: "روند زمانی ثبت", blurb: "ثبت ماهانه استعلام‌ها" },
      { code: "G6", title: "اثربخشی بانک پرسش‌ها", blurb: "انتشار و استفاده از بانک" },
    ],
  },
];

export default function ReportsHome() {
  const { user } = useAuth();
  const showProvinceMap = user?.role === "DIRECTOR_GENERAL";
  const [year, setYear] = useState(String(currentJalaliYear()));
  const yearQuery = useMemo(() => {
    const next = toEnDigits(year).trim();
    return /^\d{4}$/.test(next) ? next : String(currentJalaliYear());
  }, [year]);
  const dash = useReportsDash(yearQuery);

  const total = dash.data?.G1?.summary.count ?? null;
  const sla = slaPercent(dash.data?.SLA ?? null);
  const avgDays = avgDaysFromG5(dash.data?.G5?.rows);
  const atRisk = dash.data?.G5B?.summary.count ?? null;
  const spark = useMemo(() => trendSparkValues(dash.data?.TREND ?? null), [dash.data?.TREND]);
  const delta = useMemo(() => trendDeltaFromPoints(dash.data?.TREND ?? null), [dash.data?.TREND]);
  const experts = useMemo(() => {
    const points = dash.data?.EXPERTS?.chart?.points ?? [];
    return points.map((p) => ({ label: p.label, value: p.value }));
  }, [dash.data?.EXPERTS]);
  const faqCount = dash.data?.G6?.summary.count ?? null;
  const detail = (code: string) => `/reports/${code}?year=${encodeURIComponent(yearQuery)}`;

  return (
    <div className="rd-page">
      <header className="rd-hero">
        <div className="rd-hero-copy">
          <p className="rd-hero-kicker">سامانه استعلامات حقوقی · نمای اجرایی</p>
          <h2>گزارش‌ها و تحلیل عملکرد</h2>
          <p>پایش حجم پرونده، پایبندی به مهلت، سرعت پاسخ و ریسک نقض — بر اساس دادهٔ رسمی سال انتخابی</p>
        </div>
        <div className="rd-toolbar">
          <label className="rd-year">
            <span>سال شمسی</span>
            <input
              inputMode="numeric"
              value={toFaDigits(year)}
              onChange={(e) => setYear(e.target.value)}
              aria-label="سال شمسی"
            />
          </label>
          <p className="rd-toolbar-hint hint">خروجی Excel/CSV و چاپ در صفحهٔ هر گزارش</p>
        </div>
      </header>

      {dash.loading && !dash.data ? <DashSkeleton /> : null}
      {dash.error && !dash.data ? <ErrorBox message={dash.error} onRetry={dash.reload} /> : null}
      {dash.authDenied && dash.data ? (
        <ErrorBox message={dash.error || "برخی گزارش‌ها برای نقش شما مجاز نیست."} onRetry={dash.reload} />
      ) : null}

      {showProvinceMap ? <IranProvinceMap year={yearQuery} /> : null}

      {dash.data ? (
        <>
          <p className="rd-tier-label">شاخص‌های کلیدی عملکرد</p>
          <section className="rd-kpis" aria-label="شاخص‌های کلیدی">
            <KpiTile
              index="۰۱"
              label="کل استعلام‌های ثبت‌شده"
              value={total}
              href={detail("G1")}
              linkLabel="جزئیات G1"
              sparkline={spark}
              delta={delta}
            />
            <SlaRadial index="۰۲" value={sla} href={detail("SLA")} />
            <KpiTile
              index="۰۳"
              label="میانگین زمان پاسخ‌گویی"
              value={avgDays}
              unit="روز"
              href={detail("G5")}
              linkLabel="جزئیات G5"
            />
            <KpiTile
              index="۰۴"
              label="در معرض نقض مهلت"
              value={atRisk}
              href={detail("G5B")}
              linkLabel="مشاهده پرونده‌ها"
              warn
            />
          </section>

          <p className="rd-tier-label">روند و ترکیب وضعیت</p>
          <section className="rd-row rd-row-12" aria-label="جریان و وضعیت">
            <article className="rd-card rd-card-accent rd-span-7">
              <div className="rd-card-head">
                <div>
                  <h3>روند ثبت استعلام‌ها</h3>
                  <p>سری زمانی ثبت ماهانه بر اساس گزارش TREND</p>
                </div>
                <Link className="btn small secondary" href={detail("TREND")}>جدول تفصیلی</Link>
              </div>
              {dash.denials.TREND ? (
                <Empty title="دسترسی مجاز نیست" text={dash.denials.TREND} />
              ) : dash.data.TREND?.chart?.type === "line" && dash.data.TREND.chart.series?.[0]?.points?.length ? (
                <TrendLineChart chart={dash.data.TREND.chart} />
              ) : (
                <Empty title="روند در دسترس نیست" text="برای این سال دادهٔ TREND یافت نشد." />
              )}
            </article>
            <article className="rd-card rd-span-5">
              <div className="rd-card-head">
                <div>
                  <h3>توزیع وضعیت استعلام‌ها</h3>
                  <p>سهم وضعیت‌های رسمی سامانه (G1)</p>
                </div>
                <Link className="btn small secondary" href={detail("G1")}>جدول تفصیلی</Link>
              </div>
              {dash.denials.G1 ? (
                <Empty title="دسترسی مجاز نیست" text={dash.denials.G1} />
              ) : dash.data.G1?.chart ? (
                <ChartView chart={dash.data.G1.chart} />
              ) : (
                <Empty title="توزیع در دسترس نیست" text="گزارش G1 برای این سال بارگذاری نشد." />
              )}
            </article>
          </section>

          <p className="rd-tier-label">علل رد و بار کارشناسان</p>
          <section className="rd-row rd-row-12" aria-label="علل و عملکرد">
            <article className="rd-card rd-span-6">
              <div className="rd-card-head">
                <div>
                  <h3>تحلیل پارتو علل رد</h3>
                  <p>رتبه‌بندی علت‌های رد از گزارش PARETO</p>
                </div>
                <Link className="btn small secondary" href={detail("PARETO")}>جدول تفصیلی</Link>
              </div>
              {dash.denials.PARETO ? (
                <Empty title="دسترسی مجاز نیست" text={dash.denials.PARETO} />
              ) : dash.data.PARETO?.chart ? (
                <ChartView chart={dash.data.PARETO.chart} />
              ) : (
                <Empty title="پارتو در دسترس نیست" text="گزارش PARETO برای این سال بارگذاری نشد." />
              )}
            </article>
            <article className="rd-card rd-span-6">
              <div className="rd-card-head">
                <div>
                  <h3>عملکرد کارشناسان</h3>
                  <p>حجم رسیدگی به تفکیک کارشناس (EXPERTS)</p>
                </div>
                <div className="rd-card-actions">
                  <Link className="btn small secondary" href={detail("EXPERTS")}>کارشناسان</Link>
                  <Link className="btn small secondary" href={detail("G6")}>بانک</Link>
                </div>
              </div>
              <div className="rd-expert-block">
                {faqCount != null ? (
                  <div className="rd-g6-badge" title="تعداد موارد منتشرشده در بانک پرسش‌ها">
                    <span>بانک دانش (G6)</span>
                    <strong className="tabular">{toFaDigits(faqCount)}</strong>
                  </div>
                ) : null}
                {dash.denials.EXPERTS ? (
                  <Empty title="دسترسی مجاز نیست" text={dash.denials.EXPERTS} />
                ) : experts.length ? (
                  <RankBars items={experts} />
                ) : (
                  <Empty title="عملکرد کارشناس نیست" text="گزارش EXPERTS برای این سال خالی است." />
                )}
              </div>
            </article>
          </section>

          <section className="rd-catalog" aria-label="گزارش‌های تفصیلی">
            <div className="rd-catalog-head">
              <p className="rd-tier-label">کاتالوگ گزارش‌ها</p>
              <h3>گزارش‌های تفصیلی و خروجی جدولی</h3>
              <p>دسترسی به همه گزارش‌های تخصصی؛ فیلتر کامل و خروجی در صفحهٔ هر گزارش</p>
            </div>
            <div className="rd-catalog-grid">
              {CATALOG.map((group) => (
                <div key={group.key} className="rd-catalog-col">
                  <div className="rd-catalog-col-head">
                    <span className="rd-catalog-icon" aria-hidden><Icon name={group.icon} /></span>
                    <div>
                      <h4>{group.title}</h4>
                      <p>{group.blurb}</p>
                    </div>
                  </div>
                  <ul className="rd-catalog-list">
                    {group.items.map((item) => (
                      <li key={item.code}>
                        <Link href={detail(item.code)} className="rd-catalog-item">
                          <span className="rd-catalog-code" dir="ltr">{item.code}</span>
                          <span className="rd-catalog-title">{item.title}</span>
                          <span className="rd-catalog-blurb">{item.blurb}</span>
                          <Icon name="arrow" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
