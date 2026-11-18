"use client";

import { useState } from "react";
import { toFaDigits } from "@lims/shared";

type Slice = { label: string; value: number; color?: string };
type Point = { label: string; value: number };
type LinePoint = { x: string; y: number };

/** LIMS institutional palette — teal lead, gold rare, muted support. */
const PALETTE = ["#0F3D3E", "#165253", "#B48A3E", "#8d2436", "#3d6b6c", "#146b45", "#8a5a12", "#5d6b7c"];

export type Chart = { type: string; slices?: Slice[]; points?: Point[]; series?: { name: string; points: LinePoint[] }[]; value?: number; label?: string; axes?: Point[] };

export function ChartView({ chart }: { chart: Chart | null }) {
  if (!chart) return null;
  if (chart.type === "pie" && chart.slices) return <Pie slices={chart.slices} />;
  if (chart.type === "bar" && chart.points?.length) return <Bars points={chart.points} />;
  if (chart.type === "pareto" && chart.points?.length) return <Pareto points={chart.points} />;
  if (chart.type === "line" && chart.series?.[0]?.points.length) return <Lines series={chart.series} />;
  if (chart.type === "gauge") return <Gauge value={chart.value ?? 0} label={chart.label ?? ""} />;
  if (chart.type === "radar" && chart.axes?.length) return <ProvinceRates axes={chart.axes} />;
  return <p className="chart-empty">داده‌ای برای نمایش در این نمودار وجود ندارد.</p>;
}

function sliceColor(item: Slice, index: number) {
  return item.color || PALETTE[index % PALETTE.length];
}

function Pie({ slices }: { slices: Slice[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hovered ?? focused ?? selected;
  const slice = active === null ? undefined : slices[active];
  const total = slices.reduce((sum, item) => sum + item.value, 0);
  let angle = -90;
  const gap = 2.2;
  const cx = 90;
  const cy = 90;
  const r = 68;
  const baseW = 22;
  const activeW = 28;

  return (
    <div className="chart-pie">
      <div className="donut" role="img" aria-label={slice ? `${slice.label}: ${toFaDigits(slice.value)}` : `کل استعلام‌ها: ${toFaDigits(total)}`}>
        <svg className="chart" viewBox="0 0 180 180" aria-hidden="true">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e8eef0" strokeWidth={baseW} />
          {slices.map((item, index) => {
            if (item.value <= 0 || !total) return null;
            const sweep = (item.value / total) * 360;
            const start = angle;
            angle += sweep;
            const drawn = sweep >= 360 ? 360 : Math.max(0.6, sweep - gap);
            const rest = 360 - drawn;
            const isOn = active === index;
            return (
              <circle
                key={item.label}
                cx={cx}
                cy={cy}
                r={r}
                pathLength="360"
                fill="none"
                stroke={sliceColor(item, index)}
                strokeWidth={isOn ? activeW : baseW}
                strokeLinecap="butt"
                strokeDasharray={sweep >= 360 ? undefined : `${drawn} ${rest}`}
                transform={`rotate(${start} ${cx} ${cy})`}
                className={`donut-segment${active !== null && !isOn ? " dim" : ""}${isOn ? " on" : ""}`}
                onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(index); }}
                onPointerLeave={() => setHovered(null)}
                onClick={() => setSelected(selected === index ? null : index)}
              />
            );
          })}
        </svg>
        <div className="donut-value">
          <strong className="tabular">{toFaDigits(slice?.value ?? total)}</strong>
          <span>{slice?.label ?? "کل استعلام‌ها"}</span>
          {slice ? (
            <small>{toFaDigits(total ? Math.round((slice.value / total) * 100) : 0)}٪ از کل</small>
          ) : (
            <small>مجموع وضعیت‌ها</small>
          )}
        </div>
      </div>
      <ul className="chart-legend" aria-label="وضعیت و تعداد استعلام‌ها">
        {slices.map((item, index) => {
          const pct = total ? Math.round((item.value / total) * 100) : 0;
          const color = sliceColor(item, index);
          return (
            <li key={item.label}>
              <button
                type="button"
                className={active === index ? "active" : undefined}
                aria-pressed={selected === index}
                onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(index); }}
                onPointerLeave={() => setHovered(null)}
                onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setFocused(index); }}
                onBlur={() => setFocused(null)}
                onClick={() => setSelected(selected === index ? null : index)}
              >
                <i className="chart-swatch" aria-hidden="true" style={{ background: color }} />
                <span className="chart-legend-label">{item.label}</span>
                <span className="chart-legend-meta">
                  <strong className="tabular">{toFaDigits(item.value)}</strong>
                  <em className="tabular">{toFaDigits(pct)}٪</em>
                </span>
                <span className="chart-legend-bar" aria-hidden>
                  <i style={{ width: `${pct}%`, background: color }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Bars({ points }: { points: Point[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <ul className="chart-bars" aria-label="نمودار میله‌ای">
      {points.map((point) => (
        <li key={point.label} className="chart-bar" tabIndex={0}>
          <div className="chart-bar-label"><span>{point.label}</span><strong>{toFaDigits(point.value)}</strong></div>
          <progress aria-label={point.label} max={max} value={point.value} />
        </li>
      ))}
    </ul>
  );
}

function Pareto({ points }: { points: Point[] }) {
  const sorted = [...points].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, point) => sum + point.value, 0) || 1;
  const max = Math.max(1, ...sorted.map((point) => point.value));
  let cumulative = 0;
  return (
    <ul className="chart-bars" aria-label="تحلیل پارتو">
      {sorted.map((point) => {
        cumulative += point.value;
        return (
          <li key={point.label} className="chart-bar" tabIndex={0}>
            <div className="chart-bar-label"><span>{point.label}</span><strong>{toFaDigits(point.value)}</strong></div>
            <progress aria-label={point.label} value={point.value} max={max} />
            <small className="hint">سهم تجمعی {toFaDigits(Math.round(cumulative / total * 100))}٪</small>
          </li>
        );
      })}
    </ul>
  );
}

function Lines({ series }: { series: { name: string; points: LinePoint[] }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const pts = series[0]?.points ?? [];
  const max = Math.max(1, ...pts.map((point) => point.y));
  const step = pts.length > 1 ? 448 / (pts.length - 1) : 0;
  const positions = pts.map((point, index) => [pts.length === 1 ? 260 : 36 + index * step, 142 - (point.y / max) * 104]);
  const path = positions.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  const current = active === null ? undefined : pts[active];
  return (
    <div className="trend-chart">
      <p className="trend-value" aria-live="polite">
        {current ? <><bdi>{current.x}</bdi> · <strong>{toFaDigits(current.y.toLocaleString("en-US", { useGrouping: false }))}</strong> {series[0]?.name}</> : series[0]?.name}
      </p>
      <svg className="chart" viewBox="0 0 520 172" role="group" aria-label="نمودار روند">
        {[38, 90, 142].map((y) => <line key={y} x1="26" x2="494" y1={y} y2={y} stroke="#dce5ea" />)}
        {positions.length > 1 && <path d={`${path} L${positions.at(-1)![0]} 142 H${positions[0][0]} Z`} fill="#e7f2ef" />}
        <path d={path} fill="none" stroke="#155953" strokeWidth="2.5" />
        {pts.map((point, index) => {
          const [x, y] = positions[index];
          return (
            <g key={point.x} className={`trend-point ${active === index ? "active" : ""}`}
              tabIndex={0} role="button" aria-label={`${point.x}، ${toFaDigits(point.y)} ${series[0]?.name}`}
              onPointerEnter={() => setActive(index)} onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(index)} onBlur={() => setActive(null)}
              onClick={() => setActive(index)} onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") { event.preventDefault(); setActive(index); }
              }}>
              <circle cx={x} cy={y} r="18" fill="transparent" />
              <circle className="trend-dot" cx={x} cy={y} r={active === index ? 8 : 5} />
              {(index === 0 || index === pts.length - 1 || pts.length <= 6) && (
                <text x={x} y="165" textAnchor="middle" fontSize="14" fill="#536676">{point.x}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Gauge({ value, label }: { value: number; label: string }) {
  const angle = Math.PI * (1 - Math.min(100, Math.max(0, value)) / 100);
  const x = 100 + Math.cos(angle) * 70;
  const y = 100 - Math.sin(angle) * 70;
  return (
    <svg className="chart" viewBox="0 0 200 130" width="220" role="img" aria-label={label}>
      <path d="M30 100 A70 70 0 0 1 170 100" fill="none" stroke="#e2e8f0" strokeWidth="14" />
      <path d={`M30 100 A70 70 0 0 1 ${x} ${y}`} fill="none" stroke="#0c5c58" strokeWidth="14" />
      <text x="100" y="96" textAnchor="middle" fontSize="28" fill="#0c2340">
        {toFaDigits(value)}٪
      </text>
      <text x="100" y="118" textAnchor="middle" fontSize="11" fill="#5d6b7c">
        {label}
      </text>
    </svg>
  );
}

function ProvinceRates({ axes }: { axes: Point[] }) {
  return (
    <ul className="chart-bars" aria-label="نرخ انتشار به تفکیک استان">
      {axes.map((axis) => (
        <li key={axis.label} className="chart-bar" tabIndex={0}>
          <div className="chart-bar-label"><span>{axis.label}</span><strong>{toFaDigits(axis.value)}٪</strong></div>
          <progress aria-label={axis.label} max={100} value={axis.value} />
        </li>
      ))}
    </ul>
  );
}
