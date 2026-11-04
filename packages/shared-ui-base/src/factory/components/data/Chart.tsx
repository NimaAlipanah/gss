import type { ReactNode } from 'react';
import type {
  BaseBarChartProps,
  BaseLineChartProps,
  BasePieChartProps,
  BaseBarSeriesType,
  BaseLineSeriesType,
} from '../../../types';
import type { ChartProps, BaseBoxProps, BasePaperProps, BaseTypographyProps, BaseTheme } from '../../../types';


export function ChartFactory({
  BaseBox, 
  BasePaper, 
  BaseTypography,
  BaseBarChart,
  BaseLineChart,
  BasePieChart,
  useTheme,
}: {
  BaseBox: React.ComponentType<BaseBoxProps>;
  BasePaper: React.ComponentType<BasePaperProps>;
  BaseTypography: React.ComponentType<BaseTypographyProps>;
  BaseBarChart: React.ComponentType<BaseBarChartProps>;
  BaseLineChart: React.ComponentType<BaseLineChartProps>;
  BasePieChart: React.ComponentType<BasePieChartProps>;
  useTheme: () => BaseTheme;
}) {

  function themeChartColorFallbacks(theme: BaseTheme): string[] {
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

  function resolveChartColor(theme: BaseTheme, explicit: string | undefined, index: number): string {
    const trimmed = explicit?.trim();
    if (trimmed) return trimmed;
    const fallbacks = themeChartColorFallbacks(theme);
    return fallbacks[index % fallbacks.length]!;
  }

  const DEFAULT_HEIGHT = 320;

  return function Chart({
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
      <BasePaper variant="outlined" className={className} sx={{ p: 2 }}>
        {title ? (
          <BaseTypography variant="subtitle1" sx={{ mb: 1.5, fontWeight: 700 }}>
            {title}
          </BaseTypography>
        ) : null}
        <BaseBox sx={{ width: '100%', minHeight: height }}>{child}</BaseBox>
      </BasePaper>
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
        <BasePieChart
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
      const barSeries: BaseBarSeriesType[] = series.map((s, idx) => ({
        type: 'bar',
        id: s.id ?? `series-${idx}`,
        label: s.label,
        data: s.data,
        color: resolveChartColor(theme, s.color, idx),
        stack: s.stack,
      }));
      return wrapped(
        <BaseBarChart
          height={height}
          xAxis={[{ scaleType: 'band', data: xAxisLabels ?? [] }]}
          series={barSeries}
          slotProps={{ legend: { hidden: !showLegend } }}
        />,
      );
    }

    const lineSeries: BaseLineSeriesType[] = series.map((s, idx) => ({
      type: 'line',
      id: s.id ?? `series-${idx}`,
      label: s.label,
      data: s.data,
      color: resolveChartColor(theme, s.color, idx),
      area: type === 'area',
    }));
    return wrapped(
      <BaseLineChart
        height={height}
        xAxis={[{ scaleType: 'point', data: xAxisLabels ?? [] }]}
        series={lineSeries}
        slotProps={{ legend: { hidden: !showLegend } }}
      />,
    );
  }


}
