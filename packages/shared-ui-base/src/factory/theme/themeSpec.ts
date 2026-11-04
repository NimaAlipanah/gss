import type { CSSProperties } from 'react';

/**
 * فرمت مشترک «اسپک تم» برای کیت‌های UI (mui6, tailwind4, ant6, bootstrap5).
 *
 * طراحی این اسپک عمداً «MUI-shaped» است (palette / typography / shape / components / direction)
 * چون ۴ کیت مقصد همگی یا با MUI سازگار هستند یا قراردادشان روی همان شکل سوار شده.
 * با این حال چند بهبود نسبت به الگوی پیشنهادی کاربر اعمال شده:
 *
 * - `palette.mode` حذف شده؛ تصمیم mode مسئولیتِ runtime است (`getTheme(mode, spec)` یا
 *   `<ThemeProvider mode>`). فقط `defaultMode?` به‌عنوان hint اولیه مانده.
 * - `palette.light` و `palette.dark` همچنان جداگانه‌اند تا کاربر بتواند هر mode را مستقل تعریف کند.
 *   اگر فقط یکی تعریف شده باشد (`light`)، در `dark` هم همان استفاده می‌شود.
 * - برای style override هر کامپوننت، علاوه بر `CSSProperties` ساده، شکل
 *   `DirectionalCss = { base?, ltr?, rtl? }` پشتیبانی می‌شود تا کاربر بتواند فقط برای
 *   یک جهت سبک ارائه دهد (مثل پچ‌های RTL در `Button.startIcon` یا `Tab.iconWrapper`).
 * - `components.<Name>.defaultProps?` اضافه شده برای پروپ‌های پیش‌فرض (MUI-friendly).
 * - `zIndex` و `spacing` صریحاً جزو اسپک‌اند تا کیت‌ها به‌جای مقادیر hardcoded از همان اسپک
 *   مصرف کنند.
 * - `tokens.{mui,tw,ant,bs}` به‌عنوان escape hatch برای overrideهای اختصاصی کیت (مثلاً
 *   `algorithm` در AntD یا `--bs-link-color` در BS).
 *
 * **مهم:** این اسپک باید JSON-friendly بماند تا در runtime spec قابل سریال‌سازی باشد —
 * بنابراین مقادیر تابعی نمی‌گیرد (مپرها در صورت نیاز خودشان به تابع تبدیل می‌کنند، مثل
 * `styleOverrides` در MUI که مپرِ `mui` با تشخیص شکل directional آن را به تابع `({ theme })`
 * می‌بندد).
 */
export type SharedThemeMode = 'light' | 'dark';
export type SharedThemeDirection = 'ltr' | 'rtl';

/** یک رنگ پالت با ساختار MUI: main + variants. */
export interface SharedPaletteColor {
  main: string;
  light?: string;
  dark?: string;
  contrastText?: string;
}

/** پالت برای یک mode کامل. */
export interface SharedPaletteScope {
  primary?: SharedPaletteColor;
  secondary?: SharedPaletteColor;
  success?: SharedPaletteColor;
  warning?: SharedPaletteColor;
  error?: SharedPaletteColor;
  info?: SharedPaletteColor;
  background?: { default?: string; paper?: string };
  text?: { primary?: string; secondary?: string; disabled?: string };
  divider?: string;
  action?: {
    hover?: string;
    selected?: string;
    disabled?: string;
    disabledBackground?: string;
  };
}

/**
 * استایل وابسته به جهت برای slotهای کامپوننت — `base` همیشه اعمال می‌شود؛ `ltr`/`rtl`
 * بسته به `direction` فعال resolve می‌شود.
 */
export interface DirectionalCss {
  base?: CSSProperties & Record<string, unknown>;
  ltr?: CSSProperties & Record<string, unknown>;
  rtl?: CSSProperties & Record<string, unknown>;
}

export type ComponentStyleOverride =
  | (CSSProperties & Record<string, unknown>)
  | DirectionalCss;

/** یک کامپوننت در اسپک: styleOverrides به ازای slotهای آن کامپوننت. */
export interface ComponentSpec {
  styleOverrides?: Record<string, ComponentStyleOverride>;
  defaultProps?: Record<string, unknown>;
}

/** تایپوگرافی شبیه `Theme.typography` در MUI. */
export interface SharedTypographySpec {
  fontFamily?: string;
  htmlFontSize?: number;
  fontWeightLight?: number | string;
  fontWeightRegular?: number | string;
  fontWeightMedium?: number | string;
  fontWeightBold?: number | string;
  h1?: CSSProperties;
  h2?: CSSProperties;
  h3?: CSSProperties;
  h4?: CSSProperties;
  h5?: CSSProperties;
  h6?: CSSProperties;
  subtitle1?: CSSProperties;
  subtitle2?: CSSProperties;
  body1?: CSSProperties;
  body2?: CSSProperties;
  button?: CSSProperties;
  caption?: CSSProperties;
  overline?: CSSProperties;
}

/** zIndex قابل override برای overlayهای پل (Modal/Snackbar/Tooltip/Drawer/Popover). */
export interface SharedZIndexSpec {
  modal?: number;
  snackbar?: number;
  tooltip?: number;
  drawer?: number;
  popover?: number;
}

/** توکن‌های چیدمان/فاصلهٔ پیش‌فرض برای هم‌ترازسازی ظاهر بین کیت‌ها. */
export interface SharedLayoutSpec {
  /** فاصلهٔ عمودی بین فیلدهای فرم/اینپوت‌ها. */
  fieldMarginY?: number;
  /** فاصلهٔ label، input و helper در wrapper فیلد. */
  fieldInnerGap?: number;
  /** گوشهٔ دکمه‌ها (px). */
  buttonRadius?: number;
  /** ضخامت فونت دکمه‌ها. */
  buttonFontWeight?: number;
  /** پدینگ افقی دکمه (px). */
  buttonPaddingX?: number;
  /** پدینگ عمودی دکمه (px). */
  buttonPaddingY?: number;
  /**
   * پیش‌فرض فاصلهٔ بین آیتم‌های `Stack` (پیکسل)، وقتی در کُد تنها مارجین کلی دارید؛
   * به‌صورت `--ui-stack-fallback-gap` روی `:root` قابل دسترس است تا UIهای سفارشی بخوانند.
   */
  stackFallbackGapPx?: number;
  /** پیش‌فرض مارجین فقط vertical بین دکمه‌های fullWidth پشت هم (پیکسل)، به‌صورت `--ui-fullwidth-button-my`. */
  fullWidthButtonStackMarginYPx?: number;
}

/** اسکپ هچ کیت‌محور — مپرها این بخش‌ها را مستقیم پاس می‌دهند. */
export interface KitSpecificTokens {
  /** ادغام شده با `MuiThemeOptions` در `toMuiThemeOptions`. */
  mui?: Record<string, unknown>;
  /** نگاشت‌شده روی `:root` (مثلاً `--ui-primary`) در `toTwCssVars`. */
  tw?: Record<string, string | number>;
  /**
   * مستقیم به `ConfigProvider.theme` AntD ادغام می‌شود (مثلاً `algorithm`,
   * `cssVar`, `hashed`, ...).
   */
  ant?: Record<string, unknown>;
  /** نگاشت‌شده روی `<html data-bs-theme>` به‌صورت inline CSS variable. */
  bs?: Record<string, string | number>;
}

/** اسپک کامل تم — ورودی همهٔ مپرها. */
export interface SharedThemeSpec {
  /** mode پیش‌فرض اگر runtime صریح ندهد. */
  defaultMode?: SharedThemeMode;
  direction?: SharedThemeDirection;
  palette?: {
    light?: SharedPaletteScope;
    dark?: SharedPaletteScope;
  };
  typography?: SharedTypographySpec;
  shape?: { borderRadius?: number };
  /** واحد پایهٔ فاصله (`spacing(2)` ⇒ `2 * spacing` پیکسل). پیش‌فرض ۸. */
  spacing?: number;
  zIndex?: SharedZIndexSpec;
  /** توکن‌های پیش‌فرض layout برای همسان‌سازی spacing/padding/margin بین کیت‌ها. */
  layout?: SharedLayoutSpec;
  /** جدول کامپوننت‌ها با کلید کیت‌agnostic (`Button`, `TextField`, ...). */
  components?: Record<string, ComponentSpec>;
  tokens?: KitSpecificTokens;
}

/** کلیدهای کامپوننت کیت-agnostic که `toMuiThemeOptions`/مپرها می‌شناسند. */
export const KNOWN_COMPONENT_KEYS = [
  'CssBaseline',
  'Button',
  'IconButton',
  'Tab',
  'Tabs',
  'Paper',
  'Card',
  'InputBase',
  'InputLabel',
  'OutlinedInput',
  'FilledInput',
  'StandardInput',
  'FormHelperText',
  'FormControl',
  'FormControlLabel',
  'Select',
  'Autocomplete',
  'InputAdornment',
  'TextField',
  'Checkbox',
  'Radio',
  'Switch',
  'Slider',
  'Rating',
  'Dialog',
  'DialogTitle',
  'DialogContent',
  'Modal',
  'Drawer',
  'Popover',
  'Popper',
  'Menu',
  'MenuItem',
  'Tooltip',
  'Snackbar',
  'Alert',
  'Backdrop',
  'Skeleton',
  'LinearProgress',
  'CircularProgress',
  'Typography',
  'Link',
  'Divider',
  'List',
  'ListItem',
  'ListItemText',
  'ListItemButton',
  'ListItemIcon',
  'Chip',
  'Avatar',
  'Badge',
  'Accordion',
  'AccordionSummary',
  'AccordionDetails',
  'AppBar',
  'Toolbar',
  'Stepper',
  'Step',
  'Pagination',
  'Breadcrumbs',
] as const;

export type KnownComponentKey = (typeof KNOWN_COMPONENT_KEYS)[number];

/** type guard برای تشخیص ساختار جهت‌دار از CSSProperties ساده. */
export function isDirectionalCss(o: unknown): o is DirectionalCss {
  if (o == null || typeof o !== 'object' || Array.isArray(o)) return false;
  const r = o as Record<string, unknown>;
  return (
    'base' in r ||
    'ltr' in r ||
    'rtl' in r
  ) && Object.keys(r).every((k) => k === 'base' || k === 'ltr' || k === 'rtl');
}
