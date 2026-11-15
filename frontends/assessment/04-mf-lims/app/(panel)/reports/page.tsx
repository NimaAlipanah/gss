"use client";
import Link from "next/link";
import { Icon } from "@/components/icon";

const REPORTS = [
  ["G1", "توزیع وضعیت"],
  ["G2", "ردشده‌ها"],
  ["G3", "منقضی و بایگانی"],
  ["G4", "بازگشتی‌ها"],
  ["G5", "زمان پاسخ‌گویی"],
  ["G5B", "در معرض نقض مهلت"],
  ["G6", "بانک پرسش‌ها"],
  ["EXPERTS", "عملکرد کارشناسان"],
  ["SLA", "پایبندی به مهلت"],
  ["PARETO", "تحلیل علل رد"],
  ["TREND", "روند ثبت"],
  ["PROVINCES", "مقایسه استان‌ها"],
];

export default function ReportsHome() {
  return (
    <>
      <div className="page-head"><div><h2>گزارش‌ها</h2><p>گزارش‌های وضعیت، عملکرد و زمان رسیدگی</p></div></div>
      <div className="grid kpis">
        {REPORTS.map(([code, title]) => (
          <Link key={code} href={`/reports/${code}`} className="card report-card">
            <span className="report-icon"><Icon name="chart" /></span>
            <h3>{title}</h3>
            <small dir="ltr">{code}</small>
          </Link>
        ))}
      </div>
    </>
  );
}
