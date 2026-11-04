import type { CSSProperties } from 'react';
import {
  isDirectionalCss,
  type ComponentStyleOverride,
  type DirectionalCss,
  type SharedThemeDirection,
  type SharedThemeMode,
  type SharedThemeSpec,
} from './themeSpec';
import { pickResolvedPaletteForMui } from './internal/pickResolvedPaletteForMui';

/**
 * نگاشت کلیدهای کامپوننت کیت-agnostic به کلیدهای MUI (`Button` → `MuiButton`).
 * فقط نگاشت‌های شناخته‌شده انجام می‌شود تا اسامی غیرMUI (مثل سفارشی پروژه) دست‌نخورده بمانند.
 */
const MUI_COMPONENT_KEY_MAP: Record<string, string> = {
  CssBaseline: 'MuiCssBaseline',
  Button: 'MuiButton',
  IconButton: 'MuiIconButton',
  Tab: 'MuiTab',
  Tabs: 'MuiTabs',
  Paper: 'MuiPaper',
  Card: 'MuiCard',
  InputBase: 'MuiInputBase',
  InputLabel: 'MuiInputLabel',
  OutlinedInput: 'MuiOutlinedInput',
  FilledInput: 'MuiFilledInput',
  StandardInput: 'MuiInput',
  FormHelperText: 'MuiFormHelperText',
  FormControl: 'MuiFormControl',
  FormControlLabel: 'MuiFormControlLabel',
  Select: 'MuiSelect',
  Autocomplete: 'MuiAutocomplete',
  InputAdornment: 'MuiInputAdornment',
  TextField: 'MuiTextField',
  Checkbox: 'MuiCheckbox',
  Radio: 'MuiRadio',
  Switch: 'MuiSwitch',
  Slider: 'MuiSlider',
  Rating: 'MuiRating',
  Dialog: 'MuiDialog',
  DialogTitle: 'MuiDialogTitle',
  DialogContent: 'MuiDialogContent',
  Modal: 'MuiModal',
  Drawer: 'MuiDrawer',
  Popover: 'MuiPopover',
  Popper: 'MuiPopper',
  Menu: 'MuiMenu',
  MenuItem: 'MuiMenuItem',
  Tooltip: 'MuiTooltip',
  Snackbar: 'MuiSnackbar',
  Alert: 'MuiAlert',
  Backdrop: 'MuiBackdrop',
  Skeleton: 'MuiSkeleton',
  LinearProgress: 'MuiLinearProgress',
  CircularProgress: 'MuiCircularProgress',
  Typography: 'MuiTypography',
  Link: 'MuiLink',
  Divider: 'MuiDivider',
  List: 'MuiList',
  ListItem: 'MuiListItem',
  ListItemText: 'MuiListItemText',
  ListItemButton: 'MuiListItemButton',
  ListItemIcon: 'MuiListItemIcon',
  Chip: 'MuiChip',
  Avatar: 'MuiAvatar',
  Badge: 'MuiBadge',
  Accordion: 'MuiAccordion',
  AccordionSummary: 'MuiAccordionSummary',
  AccordionDetails: 'MuiAccordionDetails',
  AppBar: 'MuiAppBar',
  Toolbar: 'MuiToolbar',
  Stepper: 'MuiStepper',
  Step: 'MuiStep',
  Pagination: 'MuiPagination',
  Breadcrumbs: 'MuiBreadcrumbs',
};

/**
 * یک slotValue جهت‌دار را به تابعی برمی‌گرداند که در MUI با `({ theme })` فراخوانی می‌شود.
 * اگر slot ساده‌ٔ `CSSProperties` باشد، همان شیء برگردانده می‌شود.
 */
function muiSlotValue(slot: ComponentStyleOverride): unknown {
  if (slot == null) return undefined;
  if (!isDirectionalCss(slot)) return slot;
  const { base = {}, ltr, rtl } = slot as DirectionalCss;
  return ({ theme }: { theme: { direction?: SharedThemeDirection } }) => {
    const dirValue = theme?.direction === 'rtl' ? rtl : ltr;
    return { ...(base as CSSProperties), ...((dirValue ?? {}) as CSSProperties) };
  };
}

/** ادغام عمیق سادهٔ JSON برای ضمیمه‌سازی tokens.mui به ThemeOptions. */
function deepMerge<T extends Record<string, unknown>>(base: T, patch: unknown): T {
  if (patch == null || typeof patch !== 'object' || Array.isArray(patch)) return base;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch as Record<string, unknown>)) {
    const pv = (patch as Record<string, unknown>)[key];
    if (pv === undefined) continue;
    const cur = out[key];
    if (cur != null && typeof cur === 'object' && !Array.isArray(cur) &&
        pv != null && typeof pv === 'object' && !Array.isArray(pv)) {
      out[key] = deepMerge(cur as Record<string, unknown>, pv);
    } else {
      out[key] = pv;
    }
  }
  return out as T;
}

export interface ToMuiThemeOptionsOptions {
  mode: SharedThemeMode;
  direction?: SharedThemeDirection;
}

/**
 * تبدیل `SharedThemeSpec` به `ThemeOptions` سازگار با `createTheme` از `@mui/material/styles`.
 * — palette به‌ازای mode انتخاب می‌شود.
 * — slotهای directional به تابع `({ theme }) => …` تبدیل می‌شوند تا MUI runtime جهت
 *   فعال را اعمال کند (شبیه پیاده‌سازی فعلی mui6 `theme.ts`).
 * — کلیدهای کامپوننت با prefix `Mui` تبدیل می‌شوند (`Button` → `MuiButton`).
 * — `tokens.mui` در انتها deep merge می‌شود تا اسکپ هچ کاربر اعمال گردد.
 *
 * خروجی **plain object** است و از `@mui/material` ایمپورت runtime ندارد؛ مصرف‌کنندهٔ mui6 آن
 * را به `createTheme()` می‌دهد.
 */
export function toMuiThemeOptions(
  spec: SharedThemeSpec | undefined,
  options: ToMuiThemeOptionsOptions,
): Record<string, unknown> {
  const mode = options.mode;
  const direction = options.direction ?? spec?.direction ?? 'ltr';

  const palette = pickResolvedPaletteForMui(spec, mode);
  const components: Record<string, unknown> = {};
  if (spec?.components) {
    for (const [name, comp] of Object.entries(spec.components)) {
      if (!comp) continue;
      const muiKey = MUI_COMPONENT_KEY_MAP[name] ?? name;
      const styleOverrides: Record<string, unknown> = {};
      if (comp.styleOverrides) {
        for (const [slot, val] of Object.entries(comp.styleOverrides)) {
          const resolved = muiSlotValue(val);
          if (resolved !== undefined) styleOverrides[slot] = resolved;
        }
      }
      const componentEntry: Record<string, unknown> = {};
      if (Object.keys(styleOverrides).length > 0) componentEntry.styleOverrides = styleOverrides;
      if (comp.defaultProps) componentEntry.defaultProps = comp.defaultProps;
      if (Object.keys(componentEntry).length > 0) components[muiKey] = componentEntry;
    }
  }

  const baseOptions: Record<string, unknown> = {
    direction,
    palette: { mode, ...palette },
    typography: spec?.typography ?? {},
    shape: { borderRadius: spec?.shape?.borderRadius ?? 8 },
    spacing: spec?.spacing ?? 8,
    components,
  };

  return deepMerge(baseOptions, spec?.tokens?.mui);
}
