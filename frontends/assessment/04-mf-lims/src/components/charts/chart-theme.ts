/** Shared enterprise chart palette — adapts to html.dark via CSS-driven tokens. */

type ChartTokens = {
  brand: string;
  brandSoft: string;
  brandWash: string;
  teal: string;
  tealSoft: string;
  sky: string;
  amber: string;
  rose: string;
  slate: string;
  grid: string;
  axis: string;
  track: string;
  tooltipBg: string;
  tooltipFg: string;
};

const CHART_LIGHT: ChartTokens = {
  brand: "#1D4F91",
  brandSoft: "#93C5FD",
  brandWash: "#EAF1FB",
  teal: "#0F766E",
  tealSoft: "#5EEAD4",
  sky: "#2F6FED",
  amber: "#A9650A",
  rose: "#B43A3A",
  slate: "#66758A",
  grid: "#E6ECF5",
  axis: "#94A3B8",
  track: "#F3F6FB",
  tooltipBg: "#17212F",
  tooltipFg: "#F8FAFC",
};

const CHART_DARK: ChartTokens = {
  brand: "#3B82F6",
  brandSoft: "#60A5FA",
  brandWash: "rgba(59,130,246,0.18)",
  teal: "#2DD4BF",
  tealSoft: "#5EEAD4",
  sky: "#60A5FA",
  amber: "#FBBF24",
  rose: "#F87171",
  slate: "#93A4BD",
  grid: "#2A3B55",
  axis: "#93A4BD",
  track: "#1A2740",
  tooltipBg: "#162032",
  tooltipFg: "#E8EEF7",
};

export function isDarkChartTheme(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

export function chartTheme(): ChartTokens {
  return isDarkChartTheme() ? CHART_DARK : CHART_LIGHT;
}

/** Live token bag — reads current theme on each property access. */
export const CHART: ChartTokens = new Proxy({} as ChartTokens, {
  get(_target, prop: string | symbol) {
    const theme = chartTheme();
    return theme[prop as keyof ChartTokens];
  },
});

export const STATUS_CHART_COLORS = [
  "#60A5FA", // S1 info
  "#3B82F6", // S2 brand/action
  "#FBBF24", // S3 warn
  "#F59E0B", // S4
  "#2DD4BF", // S5 teal
  "#34D399", // S6 ok
  "#F87171", // S7 danger
  "#93A4BD", // S8 muted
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
  get tick() {
    return { fill: chartTheme().axis, fontSize: 11 };
  },
  get axisLine() {
    return { stroke: chartTheme().grid };
  },
  tickLine: false as const,
};

export const chartGridProps = {
  get stroke() {
    return chartTheme().grid;
  },
  strokeDasharray: "4 8",
  vertical: false as const,
};
