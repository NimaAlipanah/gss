"use client";

import { useId, useState } from "react";
import { toFaDigits } from "@lims/shared";
import type { Chart } from "@/components/charts";

type LinePoint = { x: string; y: number };

/** Single-series TREND line — no invented second series. */
export function TrendLineChart({ chart }: { chart: Chart }) {
  const series = chart.series?.[0];
  const pts: LinePoint[] = series?.points ?? [];
  const [active, setActive] = useState<number | null>(null);
  const gradId = useId().replace(/:/g, "");

  if (!pts.length) {
    return <p className="chart-empty">داده‌ای برای نمایش در این نمودار وجود ندارد.</p>;
  }

  const max = Math.max(1, ...pts.map((p) => p.y));
  const vbW = 560;
  const vbH = 248;
  const padL = 36;
  const padR = 16;
  const padT = 20;
  const padB = 38;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const step = pts.length > 1 ? plotW / (pts.length - 1) : 0;
  const positions = pts.map((p, i) => ({
    x: pts.length === 1 ? padL + plotW / 2 : padL + i * step,
    y: padT + plotH - (p.y / max) * plotH,
    point: p,
  }));
  const linePath = positions.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L${positions.at(-1)!.x} ${padT + plotH} L${positions[0].x} ${padT + plotH} Z`;
  const current = active == null ? undefined : positions[active];
  const name = series?.name || "ثبت";

  return (
    <div className="rd-trend">
      <p className="rd-trend-live" aria-live="polite">
        {current ? (
          <>
            <bdi>{current.point.x}</bdi>
            {" · "}
            <strong className="tabular">{toFaDigits(current.point.y)}</strong>
            {" "}
            {name}
          </>
        ) : (
          <span className="hint">روی نقطهٔ نمودار بروید</span>
        )}
      </p>
      <svg className="rd-trend-svg" viewBox={`0 0 ${vbW} ${vbH}`} role="group" aria-label="روند ثبت استعلام‌ها">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F3D3E" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0F3D3E" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * t;
          return <line key={t} x1={padL} x2={vbW - padR} y1={y} y2={y} className="rd-trend-grid" />;
        })}
        {positions.length > 1 ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}
        <path d={linePath} className="rd-trend-line" fill="none" />
        {positions.map((pos, index) => {
          const showLabel = index === 0 || index === pts.length - 1 || pts.length <= 8;
          return (
            <g
              key={pos.point.x}
              className={`rd-trend-pt${active === index ? " active" : ""}`}
              tabIndex={0}
              role="button"
              aria-label={`${pos.point.x}، ${toFaDigits(pos.point.y)} ${name}`}
              onPointerEnter={() => setActive(index)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActive(index);
                }
              }}
            >
              <circle cx={pos.x} cy={pos.y} r="16" fill="transparent" />
              <circle className="rd-trend-dot" cx={pos.x} cy={pos.y} r={active === index ? 6 : 4} />
              {showLabel ? (
                <text x={pos.x} y={vbH - 10} textAnchor="middle" className="rd-trend-xlabel">
                  {pos.point.x}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
