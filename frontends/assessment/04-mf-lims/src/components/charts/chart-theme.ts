/** Shared enterprise chart palette — Precision Ops tokens (color/axis only). */
export const CHART = {
  brand: "#1E3A8A",
  brandSoft: "#93C5FD",
  brandWash: "#EFF4FF",
  teal: "#0F766E",
  tealSoft: "#5EEAD4",
  sky: "#0284C7",
  amber: "#D97706",
  rose: "#E11D48",
  slate: "#64748B",
  grid: "#E5EAF0",
  axis: "#94A3B8",
  track: "#F4F6F9",
  tooltipBg: "#0F172A",
  tooltipFg: "#F8FAFC",
} as const;

export const STATUS_CHART_COLORS = [
  "#0284C7", // S1 sky / info
  "#1E3A8A", // S2 brand
  "#D97706", // S3 amber / warn
  "#F59E0B", // S4
  "#0D9488", // S5 teal
  "#15803D", // S6 ok
  "#E11D48", // S7 rose / danger
  "#64748B", // S8 slate
] as const;

export const SERIES_COLORS = [
  CHART.brand,
  CHART.teal,
  CHART.sky,
  CHART.amber,
  CHART.rose,
  CHART.slate,
  CHART.brandSoft,
  "#0F766E",
] as const;

export const chartAxisProps = {
  tick: { fill: CHART.axis, fontSize: 11 },
  axisLine: { stroke: CHART.grid },
  tickLine: false as const,
};

export const chartGridProps = {
  stroke: CHART.grid,
  strokeDasharray: "4 8",
  vertical: false as const,
};
