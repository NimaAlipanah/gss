import type { SxProps, Theme } from '@mui/material/styles';
import { alpha } from '@mui/material/styles';

function workflowHeaderMix(theme: Theme) {
  const p = theme.palette.primary.main;
  const dark = theme.palette.mode === 'dark';
  return {
    bg: alpha(p, dark ? 0.2 : 0.065),
    bgHover: alpha(p, dark ? 0.28 : 0.095),
    fg: dark ? theme.palette.primary.light : alpha(theme.palette.primary.dark, 0.92),
    border: alpha(p, dark ? 0.28 : 0.14),
  };
}

export function hqWorkflowRtlDataTableSx(theme: Theme): SxProps<Theme> {
  const m = workflowHeaderMix(theme);
  return {
    '& .MuiTableCell-body': {
      textAlign: 'right',
      verticalAlign: 'middle',
    },
    '& .MuiTableCell-head': {
      py: 1.125,
      px: 1.5,
      fontWeight: 700,
      fontSize: '0.75rem',
      lineHeight: 1.35,
      letterSpacing: '0.02em',
      textTransform: 'none',
      textAlign: 'right',
      bgcolor: m.bg,
      color: m.fg,
      borderBottom: `1px solid ${m.border}`,
    },
  };
}

export function hqWorkflowCardTopInsetBarSx(theme: Theme, _inset = 0): SxProps<Theme> {
  const m = workflowHeaderMix(theme);
  return {
    borderBottom: `1px solid ${m.border}`,
    bgcolor: m.bg,
  };
}

export function hqWorkflowSectionHeaderRowSx(theme: Theme, opts?: { roundTop?: boolean }): SxProps<Theme> {
  const m = workflowHeaderMix(theme);
  const br = Number(theme.shape.borderRadius) * 2;
  return {
    px: 2,
    py: 1.25,
    bgcolor: m.bg,
    color: m.fg,
    borderBottom: `1px solid ${m.border}`,
    ...(opts?.roundTop ? { borderTopLeftRadius: br, borderTopRightRadius: br } : {}),
  };
}

export function hqWorkflowHeaderOutlinedFieldSx(theme: Theme): SxProps<Theme> {
  const m = workflowHeaderMix(theme);
  return {
    '& .MuiOutlinedInput-root': { color: m.fg },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: alpha(m.fg, 0.38) },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: alpha(m.fg, 0.58) },
    '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': {
      borderColor: alpha(m.fg, 0.85),
      borderWidth: '1px',
    },
    '& .MuiInputLabel-root': { color: alpha(m.fg, 0.82) },
    '& .MuiInputLabel-root.Mui-focused': { color: m.fg },
    '& .MuiSvgIcon-root': { color: alpha(m.fg, 0.9) },
  };
}

const EXCEL_EXPORT_COLOR = '#107C41';

export function hqAnalyticsExcelIconButtonSx() {
  return {
    border: '1px solid',
    borderColor: alpha(EXCEL_EXPORT_COLOR, 0.45),
    borderRadius: 1.5,
    color: EXCEL_EXPORT_COLOR,
    bgcolor: alpha(EXCEL_EXPORT_COLOR, 0.08),
    '&:hover': {
      bgcolor: alpha(EXCEL_EXPORT_COLOR, 0.14),
      borderColor: alpha(EXCEL_EXPORT_COLOR, 0.65),
    },
  };
}

export function hqAnalyticsOutlinedActionIconButtonSx(theme: Theme) {
  return {
    border: '1px solid',
    borderColor: alpha(theme.palette.primary.main, 0.35),
    borderRadius: 1.5,
    color: theme.palette.primary.main,
    bgcolor: alpha(theme.palette.primary.main, 0.04),
    '&:hover': {
      bgcolor: alpha(theme.palette.primary.main, 0.1),
      borderColor: alpha(theme.palette.primary.main, 0.5),
    },
  };
}

export function hqWorkflowPrimaryTabsSx(theme: Theme): SxProps<Theme> {
  const m = workflowHeaderMix(theme);
  return {
    minHeight: 44,
    '& .MuiTabs-indicator': {
      height: 3,
      borderRadius: '3px 3px 0 0',
      bgcolor: theme.palette.primary.main,
    },
    '& .MuiTab-root': {
      fontWeight: 800,
      textTransform: 'none',
      minHeight: 44,
      color: alpha(m.fg, 0.72),
      '&.Mui-selected': { color: m.fg, fontWeight: 800 },
    },
  };
}

export function monitoringTableContainerSx(): SxProps<Theme> {
  return {
    borderRadius: 2,
    border: '1px solid',
    borderColor: 'divider',
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
    width: '100%',
    maxWidth: '100%',
    direction: 'rtl',
  };
}

function monitoringRtlTableBodySx(): SxProps<Theme> {
  return {
    '& .MuiTableCell-body': {
      textAlign: 'right',
      verticalAlign: 'middle',
      py: 1,
      px: 1.25,
      fontSize: '0.8125rem',
      lineHeight: 1.35,
    },
  };
}

/** جدول توکار (دیالوگ جزئیات / زیربخش) — همان هدر و بدنهٔ رصد مجوز */
export function monitoringEmbeddedTableSx(theme: Theme): SxProps<Theme> {
  return {
    ...(hqWorkflowRtlDataTableSx(theme) as object),
    ...monitoringRtlTableBodySx(),
  };
}

export function hqMonitoringCasesTableSx(theme: Theme): SxProps<Theme> {
  return {
    ...(monitoringEmbeddedTableSx(theme) as object),
    minWidth: 1100,
  };
}

export const monitoringCasesTableColSx = {
  title: { minWidth: 160, maxWidth: 220 },
  code: { minWidth: 88, direction: 'ltr' as const, textAlign: 'right' as const, fontFeatureSettings: '"tnum"' },
  schoolName: { minWidth: 120, maxWidth: 180 },
  territory: { minWidth: 96, maxWidth: 140 },
  period: { minWidth: 100, maxWidth: 140 },
  stage: { minWidth: 120, maxWidth: 160 },
  tracking: { minWidth: 100, direction: 'ltr' as const, textAlign: 'right' as const },
  date: { minWidth: 120, whiteSpace: 'nowrap' as const },
};
