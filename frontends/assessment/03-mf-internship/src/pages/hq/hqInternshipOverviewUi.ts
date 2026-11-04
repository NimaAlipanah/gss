import type { SxProps, Theme } from '@mui/material/styles';
import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';

export const OVERVIEW_PAGE_BG = '#F4F7FB';
export const OVERVIEW_CARD_RADIUS = 12;
export const OVERVIEW_CARD_SHADOW = '0 8px 24px rgba(15, 35, 70, 0.045)';
export const OVERVIEW_CARD_BORDER = '#E6EDF5';

export const overviewCardSx: SxProps<Theme> = {
  bgcolor: '#fff',
  borderRadius: `${OVERVIEW_CARD_RADIUS}px`,
  border: `1px solid ${OVERVIEW_CARD_BORDER}`,
  boxShadow: OVERVIEW_CARD_SHADOW,
};

export const overviewSoftTableSx: SxProps<Theme> = {
  '& .MuiTableCell-body': {
    textAlign: 'right',
    verticalAlign: 'middle',
    borderColor: '#EEF3F8',
    py: 1.15,
    px: 1.25,
    fontSize: '0.8125rem',
  },
  '& .MuiTableCell-head': {
    textAlign: 'right',
    bgcolor: '#F7FAFC',
    color: '#64748B',
    fontWeight: 700,
    fontSize: '0.75rem',
    borderBottom: '1px solid #EEF3F8',
    py: 1,
    px: 1.25,
  },
};

/** جدول جزئیات / عوامل آموزشی — هم‌سبک لیست جامع هنرجویان */
export const overviewClsfDetailTableSx: SxProps<Theme> = {
  ...overviewSoftTableSx,
  /** auto تا عنوان هدر ستون‌ها بریده نشود و قابل خواندن بماند */
  tableLayout: 'auto',
  width: '100%',
  '& .MuiTableCell-head': {
    bgcolor: '#F8FAFC',
    color: '#475569',
    fontWeight: 800,
    fontSize: '0.8rem',
    borderBottom: '1px solid #E2E8F0',
    py: 1,
    px: 1.25,
    whiteSpace: 'nowrap',
    textAlign: 'right',
    lineHeight: 1.45,
  },
  '& .MuiTableCell-body': {
    fontSize: '0.78rem',
    py: 0.65,
    px: 1.25,
    borderColor: '#F1F5F9',
    textAlign: 'right',
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
  },
  '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(odd) .MuiTableCell-body': {
    bgcolor: '#fff',
  },
  '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even) .MuiTableCell-body': {
    bgcolor: '#F8F9FA',
  },
  '& .MuiTableBody-root .MuiTableRow-root:hover .MuiTableCell-body': {
    bgcolor: '#EEF2F7',
  },
};

export const overviewSortLabelSx = (active: boolean, sortDir: 'asc' | 'desc'): SxProps<Theme> => ({
  '& .MuiTableSortLabel-icon': {
    opacity: active ? 1 : 0.35,
    color: active ? '#2563EB' : '#94A3B8',
    fontSize: 18,
    ml: 0.5,
    mr: 0,
  },
  '&.Mui-active': { color: '#2563EB', fontWeight: 800 },
  '&.Mui-active .MuiTableSortLabel-icon': {
    color: '#2563EB',
    transform: sortDir === 'asc' ? 'rotate(180deg)' : 'none',
  },
});

export const overviewFilterChipSx: SxProps<Theme> = {
  height: 28,
  borderRadius: '999px',
  fontWeight: 700,
  fontSize: '0.73rem',
  color: '#475569',
  bgcolor: '#F1F5F9',
  border: '1px solid #DBE2EA',
  '& .MuiChip-label': {
    px: 1.1,
    overflow: 'visible',
  },
  '& .MuiChip-deleteIcon': {
    fontSize: 16,
    color: '#64748B',
    margin: 0,
    marginInlineStart: '2px',
    marginInlineEnd: '6px',
  },
};

export const OVERVIEW_FILTER_SELECT_HEIGHT = 40;

export const overviewFilterSelectSx: SxProps<Theme> = {
  height: OVERVIEW_FILTER_SELECT_HEIGHT,
  '& .MuiSelect-select': {
    height: OVERVIEW_FILTER_SELECT_HEIGHT,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    py: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '& .MuiOutlinedInput-notchedOutline': {
    borderColor: '#E2E8F0',
    borderWidth: '1px !important',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: '#CBD5E1',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: '#93C5FD',
    borderWidth: '1px !important',
  },
};

export const overviewFilterMenuProps = {
  PaperProps: {
    sx: {
      maxHeight: 420,
      '& .MuiMenuItem-root': {
        whiteSpace: 'normal',
        lineHeight: 1.45,
      },
    },
  },
};

export const ACTION_BTN_SX = {
  gap: 0.75,
  '& .MuiButton-endIcon': { mr: 0.75, ml: 0 },
  '& .MuiButton-startIcon': { ml: 0.75, mr: 0 },
};

export type OverviewKpiTone = {
  value: string;
  bg: string;
  iconBg: string;
  icon: typeof GroupsOutlinedIcon;
};

export const OVERVIEW_KPI_TONES: Record<string, OverviewKpiTone> = {
  placed: {
    value: '#EC4899',
    bg: '#FDF7FA',
    iconBg: '#FBEAF2',
    icon: GroupsOutlinedIcon,
  },
  classes: {
    value: '#22C55E',
    bg: '#F6FBF8',
    iconBg: '#E8F6ED',
    icon: SchoolOutlinedIcon,
  },
  students: {
    value: '#3B82F6',
    bg: '#F7FAFF',
    iconBg: '#E8F0FE',
    icon: GroupsOutlinedIcon,
  },
  supervisors: {
    value: '#0EA5E9',
    bg: '#F0F9FF',
    iconBg: '#E0F2FE',
    icon: PersonOutlinedIcon,
  },
  educationalStaff: {
    value: '#8B5CF6',
    bg: '#F5F3FF',
    iconBg: '#EDE9FE',
    icon: GroupsOutlinedIcon,
  },
  admins: {
    value: '#14B8A6',
    bg: '#F0FDFA',
    iconBg: '#CCFBF1',
    icon: AssignmentIndOutlinedIcon,
  },
  workplaces: {
    value: '#F59E0B',
    bg: '#FFFBF5',
    iconBg: '#FFF3E0',
    icon: BusinessOutlinedIcon,
  },
  reports: {
    value: '#6366F1',
    bg: '#F5F3FF',
    iconBg: '#EDE9FE',
    icon: DescriptionOutlinedIcon,
  },
};

export const GENDER_COLORS = { female: '#F472B6', male: '#3B82F6', unknown: '#94A3B8' };
export const ORG_COLORS = { private: '#A855F7', governmental: '#22D3EE' };
export const LOCATION_SCOPE_COLORS = { inside_school: '#0EA5E9', outside_school: '#22C55E' };
export const PERIOD_TYPE_COLORS = { during_year: '#3B82F6', summer: '#F59E0B' };
export const MAJOR_BAR = '#3B82F6';
export const COMPOSITION_INNER_BG = '#F4F8FC';

/** فقط Vazirmatn در این MF بارگذاری می‌شود (main.tsx)؛ IRANSans لود نمی‌شد و به Tahoma با bold مصنوعی می‌افتاد */
export const OVERVIEW_NUMERIC_FONT = '"Vazirmatn", Tahoma, sans-serif';

export const overviewNumericSx: SxProps<Theme> = {
  fontFamily: OVERVIEW_NUMERIC_FONT,
  fontFeatureSettings: '"tnum"',
};
