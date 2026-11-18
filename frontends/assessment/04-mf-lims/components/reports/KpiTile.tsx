"use client";

import Link from "next/link";
import { toFaDigits } from "@lims/shared";

export type KpiDelta = { abs: number; pct: number };

type Props = {
  label: string;
  value: number | null;
  unit?: string;
  href: string;
  linkLabel: string;
  warn?: boolean;
  sparkline?: number[];
  delta?: KpiDelta | null;
};

export function KpiTile({ label, value, unit, href, linkLabel, warn, sparkline, delta }: Props) {
  const empty = value == null;
  const display = empty ? "—" : toFaDigits(value);
  const showSpark = Boolean(sparkline && sparkline.length >= 2 && !warn);
  const showDelta = Boolean(delta && Number.isFinite(delta.pct));

  return (
    <article className={`rd-kpi${warn ? " rd-kpi-warn" : ""}`}>
      <span className="rd-kpi-label">{label}</span>
      <div className="rd-kpi-main">
        <strong className="rd-kpi-value tabular">
          {display}
          {!empty && unit ? <span className="rd-kpi-unit"> {unit}</span> : null}
        </strong>
        {showDelta && delta ? (
          <span
            className={`rd-kpi-delta${delta.abs > 0 ? " up" : delta.abs < 0 ? " down" : ""}`}
            title="تغییر نسبت به نقطهٔ قبلی روند"
          >
            <span aria-hidden>{delta.abs > 0 ? "▲" : delta.abs < 0 ? "▼" : "–"}</span>
            {toFaDigits(Math.abs(Math.round(delta.pct)))}٪
          </span>
        ) : null}
      </div>
      {showSpark && sparkline ? <Sparkline values={sparkline} /> : null}
      <Link className="rd-kpi-link" href={href}>{linkLabel}</Link>
    </article>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 120;
  const h = 28;
  const max = Math.max(1, ...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  const pts = values
    .map((v, i) => {
      const x = values.length === 1 ? w / 2 : i * step;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg className="rd-kpi-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
      />
    </svg>
  );
}
