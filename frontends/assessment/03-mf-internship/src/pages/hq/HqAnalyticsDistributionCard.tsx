import { useMemo } from 'react';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { OVERVIEW_NUMERIC_FONT } from './hqInternshipOverviewUi';

export type AnalyticsDistributionSegment = {
  name: string;
  value: number;
  fill: string;
  /** اگر true باشد، در headline سطل غالب دیده نمی‌شود (مثلاً «نامشخص»). */
  isUnknown?: boolean;
};

const numericSx = {
  fontFamily: OVERVIEW_NUMERIC_FONT,
  fontFeatureSettings: '"tnum"',
} as const;

export function HqAnalyticsDistributionCard({
  title,
  subtitle,
  data,
  valueUnit = 'مورد',
  onSegmentClick,
}: {
  title: string;
  subtitle?: string;
  data: AnalyticsDistributionSegment[];
  valueUnit?: string;
  onSegmentClick?: (segment: AnalyticsDistributionSegment) => void;
}) {
  const theme = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0);
  const ranked = useMemo(
    () =>
      [...data].sort((a, b) => {
        if (!!a.isUnknown !== !!b.isUnknown) return a.isUnknown ? 1 : -1;
        return b.value - a.value;
      }),
    [data],
  );
  const dominant = ranked.find((d) => !d.isUnknown && d.value > 0) ?? null;
  const dominantPct = total > 0 && dominant ? (100 * dominant.value) / total : 0;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
        <Typography variant="subtitle2" fontWeight={800}>
          {title}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={numericSx}>
          جمع: {total.toLocaleString('fa-IR')}
        </Typography>
      </Stack>
      {subtitle ? (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, mb: 1.25, display: 'block', lineHeight: 1.45 }}>
          {subtitle}
        </Typography>
      ) : (
        <Box sx={{ mt: 0.5, mb: 1 }} />
      )}
      {total === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
          داده‌ای در این بازه نیست.
        </Typography>
      ) : (
        <>
          {dominant ? (
            <Stack direction="row" alignItems="baseline" gap={1.25} sx={{ mb: 1.5 }}>
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  bgcolor: dominant.fill,
                  flexShrink: 0,
                  alignSelf: 'center',
                  boxShadow: `0 0 0 3px ${alpha(dominant.fill, 0.16)}`,
                }}
              />
              <Typography variant="h4" fontWeight={900} sx={{ ...numericSx, lineHeight: 1 }}>
                {dominantPct.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 0, lineHeight: 1.3 }}>
                {dominant.name}
              </Typography>
              <Typography variant="caption" color="text.disabled" sx={{ ml: 'auto', ...numericSx }}>
                {dominant.value.toLocaleString('fa-IR')} {valueUnit}
              </Typography>
            </Stack>
          ) : null}

          <Stack
            direction="row"
            sx={{
              width: '100%',
              height: 14,
              borderRadius: 1,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
              mb: 1.5,
              bgcolor: alpha(theme.palette.divider, 0.12),
            }}
          >
            {ranked.map((d) => {
              const w = total > 0 ? (100 * d.value) / total : 0;
              if (w <= 0) return null;
              return (
                <Box
                  key={d.name}
                  title={`${d.name}: ${d.value.toLocaleString('fa-IR')} (${w.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪)`}
                  sx={{
                    width: `${w}%`,
                    bgcolor: d.fill,
                    opacity: d.isUnknown ? 0.65 : 1,
                    transition: 'background-color 0.2s, opacity 0.2s',
                  }}
                />
              );
            })}
          </Stack>

          <Stack gap={0.55} sx={{ mt: 'auto' }}>
            {ranked.map((d) => {
              const p = total > 0 ? (100 * d.value) / total : 0;
              return (
                <Stack
                  key={d.name}
                  direction="row"
                  alignItems="center"
                  gap={1}
                  onClick={onSegmentClick && !d.isUnknown ? () => onSegmentClick(d) : undefined}
                  sx={
                    onSegmentClick && !d.isUnknown
                      ? { cursor: 'pointer', borderRadius: 1, px: 0.5, '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.06) } }
                      : undefined
                  }
                >
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      bgcolor: d.fill,
                      flexShrink: 0,
                      opacity: d.isUnknown ? 0.55 : 1,
                      border: d.isUnknown ? `1px dashed ${alpha(theme.palette.text.disabled, 0.6)}` : 'none',
                    }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      color: d.isUnknown ? 'text.secondary' : 'text.primary',
                      fontWeight: d === dominant ? 700 : 500,
                    }}
                  >
                    {d.name}
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ ...numericSx, textAlign: 'left', minWidth: 44 }}>
                    {d.value.toLocaleString('fa-IR')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ minWidth: 52, textAlign: 'left', ...numericSx }}>
                    {p.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}٪
                  </Typography>
                </Stack>
              );
            })}
          </Stack>
        </>
      )}
    </Paper>
  );
}
