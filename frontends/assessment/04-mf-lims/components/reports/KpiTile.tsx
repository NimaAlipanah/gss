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
  index?: string;
};

export function KpiTile({ label, value, unit, href, linkLabel, warn, sparkline, delta, index }: Props) {
  const empty = value == null;
  const display = empty ? "—" : toFaDigits(value);
  const showSpark = Boolean(sparkline && sparkline.length >= 2 && !warn);
  const showDelta = Boolean(delta && Number.isFinite(delta.pct));

  return (
    <article className={`rd-kpi${warn ? " rd-kpi-warn" : ""}`}>
      <div className="rd-kpi-top">
        {index ? <span className="rd-kpi-index" aria-hidden>{index}</span> : null}
        <span className="rd-kpi-label">{label}</span>
      </div>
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
      <Link className="rd-kpi-cta" href={href}>{linkLabel}</Link>
    </article>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 140;
  const h = 36;
  const max = Math.max(1, ...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  const pts = values
    .map((v, i) => {
      const x = values.length === 1 ? w / 2 : i * step;
      const y = h - ((v - min) / span) * (h - 6) - 3;
      return `${x},${y}`;
    })
    .join(" ");
  const area = `0,${h} ${pts} ${w},${h}`;

  return (
    <svg className="rd-kpi-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polygon fill="currentColor" opacity="0.12" points={area} />
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
      />
    </svg>
  );
}
