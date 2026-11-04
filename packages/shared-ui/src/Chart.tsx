import type { ReactNode } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { useTheme, type Theme } from '@mui/material/styles';
import {
  BarChart,
  LineChart,
  PieChart,
  type BarSeriesType,
  type LineSeriesType,
} from '@mui/x-charts';

function themeChartColorFallbacks(theme: Theme): string[] {
  return [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
    theme.palette.info.main,
    theme.palette.primary.light,
    theme.palette.secondary.light,
  ];
}

function resolveChartColor(theme: Theme, explicit: string | undefined, index: number): string {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed;
  const fallbacks = themeChartColorFallbacks(theme);
  return fallbacks[index % fallbacks.length]!;
}

export type ChartKind = 'bar' | 'line' | 'area' | 'pie';

export type ChartSeriesSpec = {
  id?: string;
  label: string;
  data: number[];
  color?: string;
  stack?: string;
};

export interface ChartProps {
  type: ChartKind;
  title?: string;
  height?: number;
  xAxisLabels?: string[];
  series: ChartSeriesSpec[];
  pieLabels?: string[];
  showLegend?: boolean;
  className?: string;
}

const DEFAULT_HEIGHT = 320;

export function Chart({
  type,
  title,
  height = DEFAULT_HEIGHT,
  xAxisLabels,
  series,
  pieLabels,
  showLegend = true,
  className,
}: ChartProps) {
  const theme = useTheme();
  const hasSeries = Array.isArray(series) && series.length > 0;
  if (!hasSeries) return null;

  const wrapped = (child: ReactNode) => (
    <Paper variant="outlined" className={className} sx={{ p: 2 }}>
      {title ? (
        <Typography variant="subtitle1" sx={{ mb: 1.5, fontWeight: 700 }}>
          {title}
        </Typography>
      ) : null}
      <Box sx={{ width: '100%', minHeight: height }}>{child}</Box>
    </Paper>
  );

  if (type === 'pie') {
    const first = series[0];
    const data = first.data.map((value, idx) => ({
      id: `${first.id ?? 'pie'}-${idx}`,
      value,
      label: pieLabels?.[idx] ?? xAxisLabels?.[idx] ?? `Item ${idx + 1}`,
      color: resolveChartColor(theme, first.color, idx),
    }));
    return wrapped(
      <PieChart
        height={height}
        series={[
          {
            data,
            innerRadius: type === 'pie' ? 0 : undefined,
          },
        ]}
        slotProps={{ legend: { hidden: !showLegend } }}
      />,
    );
  }

  if (type === 'bar') {
    const barSeries: BarSeriesType[] = series.map((s, idx) => ({
      type: 'bar',
      id: s.id ?? `series-${idx}`,
      label: s.label,
      data: s.data,
      color: resolveChartColor(theme, s.color, idx),
      stack: s.stack,
    }));
    return wrapped(
      <BarChart
        height={height}
        xAxis={[{ scaleType: 'band', data: xAxisLabels ?? [] }]}
        series={barSeries}
        slotProps={{ legend: { hidden: !showLegend } }}
      />,
    );
  }

  const lineSeries: LineSeriesType[] = series.map((s, idx) => ({
    type: 'line',
    id: s.id ?? `series-${idx}`,
    label: s.label,
    data: s.data,
    color: resolveChartColor(theme, s.color, idx),
    area: type === 'area',
  }));
  return wrapped(
    <LineChart
      height={height}
      xAxis={[{ scaleType: 'point', data: xAxisLabels ?? [] }]}
      series={lineSeries}
      slotProps={{ legend: { hidden: !showLegend } }}
    />,
  );
}
