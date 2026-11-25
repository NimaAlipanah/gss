"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoCentroid, geoMercator, geoPath } from "d3-geo";
import { toFaDigits } from "@lims/shared";
import { api } from "@/lib/api";
import { ErrorBox, Loading } from "@/components/ui";
import {
  canonicalGeoName,
  compactProvinceKey,
  provinceFaFromGadmName,
  stripLeadingOstan,
} from "./iranMapGadm";
import iranProvincesGadm from "@/src/assets/maps/iran-provinces-gadm41.json";

type GeoFeature = {
  type: "Feature";
  properties: { NAME_1?: string };
  geometry: object;
};

type GeoCollection = {
  type: "FeatureCollection";
  features: GeoFeature[];
};

const GEO = iranProvincesGadm as GeoCollection;
/** پالت سایت: teal-soft → teal-2 → navy */
const HEAT = ["#F0FDF4", "#BBD9D4", "#5BA89C", "#0F766E", "#103B3A"];
const BORDER = "#0F766E";
const WIDTH = 800;
const HEIGHT = 520;
const BASE_CENTER: [number, number] = [54.2, 32.4];
const BASE_SCALE = 1450;
const FOCUS_SCALE = 2600;
const ANIM_MS = 320;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

export type ProvinceMapStats = {
  province: string;
  total: number;
  submitted: number;
  inReview: number;
  pendingApproval: number;
  returned: number;
  published: number;
  rejected: number;
  expired: number;
  atRisk: number;
  publicationRate: number;
};

type MapPayload = {
  year: number;
  national: ProvinceMapStats;
  provinces: ProvinceMapStats[];
};

function matchProvince(nameFa: string, rows: ProvinceMapStats[]): ProvinceMapStats | undefined {
  const canon = canonicalGeoName(nameFa);
  const compact = compactProvinceKey(nameFa);
  const short = stripLeadingOstan(nameFa);
  return rows.find((row) => {
    const n = canonicalGeoName(row.province);
    const s = stripLeadingOstan(row.province);
    return n === canon || s === short || compactProvinceKey(row.province) === compact;
  });
}

function emptyStats(nameFa: string): ProvinceMapStats {
  return {
    province: nameFa,
    total: 0,
    submitted: 0,
    inReview: 0,
    pendingApproval: 0,
    returned: 0,
    published: 0,
    rejected: 0,
    expired: 0,
    atRisk: 0,
    publicationRate: 0,
  };
}

function bucket(value: number, max: number): number {
  if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  const t = value / max;
  if (t <= 0.25) return 1;
  if (t <= 0.5) return 2;
  if (t <= 0.75) return 3;
  return 4;
}

function findFeature(nameFa: string): GeoFeature | undefined {
  const canon = canonicalGeoName(nameFa);
  return GEO.features.find((f) => canonicalGeoName(provinceFaFromGadmName(String(f.properties?.NAME_1 ?? ""))) === canon);
}

function FactsPanel({
  title,
  stats,
  onClear,
  scope,
}: {
  title: string;
  stats: ProvinceMapStats;
  onClear?: () => void;
  scope: "national" | "province";
}) {
  const items: Array<{ label: string; value: number; warn?: boolean }> = [
    { label: "ثبت‌شده", value: stats.submitted },
    { label: "در بررسی", value: stats.inReview },
    { label: "در انتظار تأیید", value: stats.pendingApproval },
    { label: "بازگشتی", value: stats.returned },
    { label: "منتشرشده", value: stats.published },
    { label: "ردشده", value: stats.rejected },
    { label: "منقضی", value: stats.expired },
    { label: "در معرض نقض مهلت", value: stats.atRisk, warn: true },
  ];
  return (
    <div className="lims-map-detail">
      <div className="lims-map-detail-head">
        <div>
          <p className="lims-map-detail-kicker">{scope === "national" ? "نمای ملی" : "نمای استان"}</p>
          <h4>{title}</h4>
        </div>
        {onClear ? (
          <button type="button" className="btn small secondary" onClick={onClear}>
            بازگشت به کشور
          </button>
        ) : null}
      </div>
      <div className="lims-map-hero">
        <div className="lims-map-hero-main">
          <span>کل استعلام</span>
          <strong className="tabular">{toFaDigits(stats.total)}</strong>
        </div>
        <div className="lims-map-hero-rate">
          <span>نرخ انتشار</span>
          <strong className="tabular">{toFaDigits(stats.publicationRate)}٪</strong>
        </div>
      </div>
      <div className="lims-map-stats">
        {items.map((item) => (
          <div key={item.label} className={`lims-map-stat${item.warn ? " is-warn" : ""}`}>
            <span>{item.label}</span>
            <strong className="tabular">{toFaDigits(item.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function IranProvinceMap({ year }: { year: string }) {
  const [data, setData] = useState<MapPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<{ center: [number, number]; scale: number }>({
    center: BASE_CENTER,
    scale: BASE_SCALE,
  });
  const viewRef = useRef(view);
  const animRef = useRef<number | null>(null);
  viewRef.current = view;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void api<MapPayload>(`/api/reports/province-map?year=${encodeURIComponent(year)}`)
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "بارگذاری نقشه ناموفق بود");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (animRef.current != null) cancelAnimationFrame(animRef.current);
    };
  }, [year]);

  const pathGen = useMemo(() => {
    const projection = geoMercator()
      .center(view.center)
      .scale(view.scale)
      .translate([WIDTH / 2, HEIGHT / 2]);
    return geoPath(projection);
  }, [view]);

  const maxTotal = useMemo(
    () => (data?.provinces ?? []).reduce((m, r) => Math.max(m, r.total), 0),
    [data],
  );

  function animateTo(next: { center: [number, number]; scale: number }) {
    if (animRef.current != null) cancelAnimationFrame(animRef.current);
    const from = viewRef.current;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ANIM_MS);
      const e = easeOutCubic(t);
      setView({
        center: [
          from.center[0] + (next.center[0] - from.center[0]) * e,
          from.center[1] + (next.center[1] - from.center[1]) * e,
        ],
        scale: from.scale + (next.scale - from.scale) * e,
      });
      if (t < 1) animRef.current = requestAnimationFrame(tick);
      else animRef.current = null;
    };
    animRef.current = requestAnimationFrame(tick);
  }

  function clearSelection() {
    setSelected(null);
    animateTo({ center: BASE_CENTER, scale: BASE_SCALE });
  }

  function selectProvince(nameFa: string) {
    if (selected === nameFa) {
      clearSelection();
      return;
    }
    setSelected(nameFa);
    const feature = findFeature(nameFa);
    if (!feature) {
      animateTo({ center: BASE_CENTER, scale: FOCUS_SCALE });
      return;
    }
    const [lon, lat] = geoCentroid(feature as never) as [number, number];
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      animateTo({ center: [lon, lat], scale: FOCUS_SCALE });
    } else {
      animateTo({ center: BASE_CENTER, scale: FOCUS_SCALE });
    }
  }

  if (loading && !data) return <Loading label="در حال بارگذاری نقشه استان‌ها" />;
  if (error && !data) return <ErrorBox message={error} />;
  if (!data) return null;

  const panelStats = selected
    ? matchProvince(selected, data.provinces) ?? emptyStats(selected)
    : data.national;
  const panelTitle = selected ? selected : "حقایق کلی کشور";

  return (
    <section className="lims-map" aria-label="نقشه استعلام‌های استانی">
      <div className="lims-map-head">
        <div>
          <h3>نقشهٔ استان‌ها</h3>
          <p>حجم استعلام به تفکیک استان · سال {toFaDigits(data.year)} · کلیک برای جزئیات</p>
        </div>
        <div className="lims-map-legend" aria-hidden>
          <span style={{ background: HEAT[1] }} /> کم
          <span style={{ background: HEAT[2] }} />
          <span style={{ background: HEAT[3] }} />
          <span style={{ background: HEAT[4] }} /> زیاد
        </div>
      </div>

      <div className="lims-map-layout">
        <div className="lims-map-canvas" dir="ltr">
          <div className="lims-map-zoom">
            <button
              type="button"
              aria-label="بزرگ‌نمایی"
              onClick={() => {
                const v = viewRef.current;
                animateTo({ center: v.center, scale: Math.min(4200, v.scale * 1.25) });
              }}
            >
              +
            </button>
            <button
              type="button"
              aria-label="کوچک‌نمایی"
              onClick={() => {
                const v = viewRef.current;
                animateTo({ center: v.center, scale: Math.max(900, v.scale / 1.25) });
              }}
            >
              −
            </button>
            {selected ? (
              <button type="button" aria-label="نمای کل کشور" title="نمای کل کشور" onClick={clearSelection}>
                ⌂
              </button>
            ) : null}
          </div>
          {hover && tip ? (
            <div className="lims-map-tip" style={{ left: tip.x, top: tip.y }} role="status">
              {hover}
              <em>{toFaDigits(matchProvince(hover, data.provinces)?.total ?? 0)}</em>
            </div>
          ) : null}
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="نقشه ایران">
            {GEO.features.map((feature, index) => {
              const gadm = String(feature.properties?.NAME_1 ?? "");
              const nameFa = provinceFaFromGadmName(gadm);
              const row = matchProvince(nameFa, data.provinces);
              const value = row?.total ?? 0;
              const heat = bucket(value, maxTotal);
              const isSelected = selected === nameFa;
              const active = isSelected || hover === nameFa;
              const dimmed = Boolean(selected && !isSelected);
              const d = pathGen(feature as never) || "";
              return (
                <path
                  key={`${gadm}-${index}`}
                  d={d}
                  fill={HEAT[heat]}
                  className="lims-map-province"
                  stroke={isSelected ? "#fff" : BORDER}
                  strokeWidth={isSelected ? 2.2 : active ? 1.6 : 1}
                  opacity={dimmed ? 0.45 : 1}
                  style={{ cursor: "pointer" }}
                  onMouseEnter={() => setHover(nameFa)}
                  onMouseMove={(e) => {
                    const box = (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement | null)?.getBoundingClientRect();
                    if (!box) return;
                    setTip({ x: e.clientX - box.left + 12, y: e.clientY - box.top + 12 });
                  }}
                  onMouseLeave={() => {
                    setHover((h) => (h === nameFa ? null : h));
                    setTip(null);
                  }}
                  onClick={() => selectProvince(nameFa)}
                  aria-label={nameFa}
                />
              );
            })}
            {GEO.features.map((feature, index) => {
              const gadm = String(feature.properties?.NAME_1 ?? "");
              const nameFa = provinceFaFromGadmName(gadm);
              const row = matchProvince(nameFa, data.provinces);
              const heat = bucket(row?.total ?? 0, maxTotal);
              const [cx, cy] = pathGen.centroid(feature as never);
              if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
              const bounds = pathGen.bounds(feature as never);
              const w = bounds[1][0] - bounds[0][0];
              const h = bounds[1][1] - bounds[0][1];
              if (w < 18 || h < 14) return null;
              const lightOnDark = heat >= 3;
              const isSelected = selected === nameFa;
              const fontSize = Math.min(13, Math.max(8, Math.min(w, h) * 0.22));
              return (
                <text
                  key={`label-${gadm}-${index}`}
                  className="lims-map-label"
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontSize}
                  fill={lightOnDark ? "#fff" : "#103B3A"}
                  opacity={selected && !isSelected ? 0.35 : 1}
                  style={{ pointerEvents: "none", fontWeight: isSelected ? 800 : 700 }}
                >
                  {stripLeadingOstan(nameFa)}
                </text>
              );
            })}
          </svg>
        </div>

        <aside className="lims-map-side">
          <FactsPanel
            key={selected ?? "national"}
            title={panelTitle}
            stats={panelStats}
            scope={selected ? "province" : "national"}
            onClear={selected ? clearSelection : undefined}
          />
        </aside>
      </div>
      {error ? (
        <p className="hint" role="status">
          {error}
        </p>
      ) : null}
    </section>
  );
}
