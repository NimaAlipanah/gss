import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Box } from '@mui/material';

export const HQ_ANALYTICS_BAR_PX_PER_ROW = 56;
export const HQ_ANALYTICS_BAR_CHART_MIN_WIDTH = 560;
export const HQ_ANALYTICS_BAR_X_AXIS_HEIGHT = 128;

export const HQ_ANALYTICS_BAR_CHART_MARGIN = {
  top: 28,
  right: 16,
  left: 8,
  bottom: HQ_ANALYTICS_BAR_X_AXIS_HEIGHT,
};

export type HqAnalyticsBarChartCategoryTickProps = {
  x?: number;
  y?: number;
  payload?: { value?: string };
  fill?: string;
};

export function HqAnalyticsBarChartCategoryTick({
  x = 0,
  y = 0,
  payload,
  fill = '#64748b',
}: HqAnalyticsBarChartCategoryTickProps) {
  const label = String(payload?.value ?? '').trim();
  if (!label) return null;
  const estHalfHeight = Math.max(22, (label.length * 5.4) / 2);
  const centerY = y + estHalfHeight + 10;
  return (
    <text
      x={x}
      y={centerY}
      textAnchor="middle"
      fill={fill}
      fontSize={9}
      fontFamily="inherit"
      transform={`rotate(-90, ${x}, ${centerY})`}
    >
      {label}
    </text>
  );
}

export function hqAnalyticsBarChartScrollMinWidth(rowCount: number): number {
  return Math.max(HQ_ANALYTICS_BAR_CHART_MIN_WIDTH, rowCount * HQ_ANALYTICS_BAR_PX_PER_ROW);
}

function hqAnalyticsBarChartScrollSx(rowCount: number) {
  const scrollMin = hqAnalyticsBarChartScrollMinWidth(rowCount);
  return {
    outer: {
      dir: 'ltr' as const,
      width: '100%',
      height: 460,
      overflowX: { xs: 'auto', md: 'visible' } as const,
    },
    inner: {
      height: '100%',
      width: { xs: 'auto', md: '100%' },
      minWidth: { xs: scrollMin, md: 'unset' },
    },
    scrollMin,
  };
}

function resetHqAnalyticsBarChartScrollStart(el: HTMLElement | null) {
  if (!el) return;
  el.scrollLeft = 0;
}

export function HqAnalyticsBarChartScroller({ rowCount, children }: { rowCount: number; children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollSx = useMemo(() => hqAnalyticsBarChartScrollSx(rowCount), [rowCount]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    resetHqAnalyticsBarChartScrollStart(el);
    const raf = requestAnimationFrame(() => resetHqAnalyticsBarChartScrollStart(el));
    return () => cancelAnimationFrame(raf);
  }, [rowCount]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => resetHqAnalyticsBarChartScrollStart(el), 120);
    return () => window.clearTimeout(timer);
  }, [rowCount]);

  return (
    <Box
      ref={scrollRef}
      data-hq-analytics-bar-rows={rowCount}
      sx={{ ...scrollSx.outer, unicodeBidi: 'isolate' }}
    >
      <Box sx={scrollSx.inner}>{children}</Box>
    </Box>
  );
}

export function expandHqAnalyticsBarChartsForExport(root: HTMLElement): () => void {
  const restores: Array<() => void> = [];

  root.querySelectorAll<HTMLElement>('[data-hq-analytics-bar-rows]').forEach((outer) => {
    const rowCount = Number(outer.dataset.hqAnalyticsBarRows);
    const inner = outer.firstElementChild as HTMLElement | null;
    if (!inner || !Number.isFinite(rowCount) || rowCount <= 0) return;

    const fullW = hqAnalyticsBarChartScrollMinWidth(rowCount);
    const prevOuter = { overflow: outer.style.overflow, overflowX: outer.style.overflowX };
    const prevInner = { minWidth: inner.style.minWidth, width: inner.style.width };

    outer.style.overflow = 'visible';
    outer.style.overflowX = 'visible';
    inner.style.minWidth = `${fullW}px`;
    inner.style.width = `${fullW}px`;

    restores.push(() => {
      outer.style.overflow = prevOuter.overflow;
      outer.style.overflowX = prevOuter.overflowX;
      inner.style.minWidth = prevInner.minWidth;
      inner.style.width = prevInner.width;
    });
  });

  const prevRootMinWidth = root.style.minWidth;
  const prevRootWidth = root.style.width;
  root.style.minWidth = '1200px';
  root.style.width = 'max-content';

  restores.push(() => {
    root.style.minWidth = prevRootMinWidth;
    root.style.width = prevRootWidth;
  });

  return () => {
    restores.reverse();
    restores.forEach((restore) => restore());
  };
}

export function waitForChartLayout(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}
