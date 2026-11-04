import type { SpecLayoutLeaf, SpecLayoutLeafAlign, SpecLayoutNode, SpecRouteLayout } from './specRuntimeTypes';
import { isSpecLayoutComponentLeaf } from './specRuntimeTypes';

/** یالد با خروجیٔ روت (<Outlet />) */
export type SkinOutletLeaf = {
  id: string;
  children: '<outlet>';
  align?: SpecLayoutLeafAlign;
  grow?: boolean;
};

export type SkinLayoutLeaf = SpecLayoutLeaf | SkinOutletLeaf;

export type SkinLayoutNode =
  | SkinLayoutLeaf
  | {
      id?: string;
      kind: 'stack';
      direction?: 'vertical' | 'horizontal';
      gap?: string | number;
      children: SkinLayoutNode[];
    }
  | {
      id?: string;
      kind: 'split';
      ratio?: number[];
      gap?: string | number;
      children: SkinLayoutNode[];
    }
  | Extract<SpecRouteLayout, { kind: 'grid' }>;

/** ریشهٔ چیدمان پوسته — فقط `stack` یا `grid` */
export type SkinRootLayout =
  | {
      kind: 'stack';
      id?: string;
      direction?: 'vertical' | 'horizontal';
      gap?: string | number;
      children: SkinLayoutNode[];
    }
  | Extract<SpecRouteLayout, { kind: 'grid' }>;

/** کنترل‌های داخلی شِل (دکمهٔ سایدبار، تم، منوی کاربر) — پیش‌فرض `main_header` */
export type ShellChromePlacement = 'main_header' | 'sidebar_footer';

/**
 * نام آیکن‌های Material برای کنترل‌های ثابت شِل (همان قرارداد `Icon` در اسپک پرزنتیشن:
 * snake_case یا PascalCase؛ مثلاً `menu_open`، `dark_mode`).
 */
export type ShellChromeIconsSpec = {
  /** وقتی نوار کناری باز است (پیش‌فرض `menu_open`) */
  sidebarOpen?: string;
  /** وقتی بسته است (پیش‌فرض `menu`) */
  sidebarClosed?: string;
  /** وقتی اپ در حالت روشن است — دکمهٔ رفتن به تاریک (پیش‌فرض `dark_mode`) */
  themeLight?: string;
  /** وقتی اپ تاریک است — دکمهٔ رفتن به روشن (پیش‌فرض `light_mode`) */
  themeDark?: string;
  /** دکمهٔ منوی کاربر وقتی وارد است (پیش‌فرض `person`) */
  userMenu?: string;
};

export type ShellChromeSpec = {
  /** دکمهٔ باز/بستن نوار کناری */
  sidebarToggle?: ShellChromePlacement;
  /** دکمهٔ تم روشن/تاریک */
  themeToggle?: ShellChromePlacement;
  /** منوی کاربر (SSO) */
  userMenu?: ShellChromePlacement;
  /**
   * عرض ستون سایدبار به پیکسل وقتی باز است (چیدمان شِل + لیست ناوبری IAM).
   * اگر نباشد یا نامعتبر باشد، رانتایم از مقدار پیش‌فرض استفاده می‌کند.
   */
  sidebarWidth?: number;
  /** آیکن‌های اختیاری برای دکمه‌های شِل (سایدبار، تم، کاربر) */
  chromeIcons?: ShellChromeIconsSpec;
};

/** رنگ یک نقطهٔ پالت MUI (`primary`، `error`، …) — هم‌راستا با `src/theme.ts`. */
export type SkinThemePaletteColor = {
  main: string;
  dark?: string;
  light?: string;
  contrastText?: string;
};

/** برش `palette.light` / `palette.dark` در تم اپ. */
export type SkinThemePaletteModeSlice = {
  primary?: SkinThemePaletteColor;
  secondary?: SkinThemePaletteColor;
  success?: SkinThemePaletteColor;
  warning?: SkinThemePaletteColor;
  error?: SkinThemePaletteColor;
  info?: SkinThemePaletteColor;
  background?: { default?: string; paper?: string };
  text?: { primary?: string; secondary?: string; disabled?: string };
  divider?: string;
};

export type SkinThemeTypographyVariant = {
  fontSize?: string;
  fontWeight?: number | string;
};

/** بخش تم در `*.frontend-skin.json` — ساختار نزدیک `createTheme` / `theme.ts` (بدون `components`). */
export type FrontendSkinThemeSpec = {
  direction?: 'rtl' | 'ltr';
  palette?: {
    mode?: 'light' | 'dark';
    light?: SkinThemePaletteModeSlice;
    dark?: SkinThemePaletteModeSlice;
  };
  typography?: {
    fontFamily?: string;
    h4?: SkinThemeTypographyVariant;
    h5?: SkinThemeTypographyVariant;
    h6?: SkinThemeTypographyVariant;
    body1?: SkinThemeTypographyVariant;
    body2?: SkinThemeTypographyVariant;
    caption?: SkinThemeTypographyVariant;
  };
  shape?: { borderRadius?: number };
  /** توکن‌های چیدمان فرم/دکمه در تم (مثل `theme.layout` در `theme.ts`) — نه `layout` ریشهٔ اسکین. */
  layout?: {
    fieldMarginY?: number;
    fieldInnerGap?: number;
    buttonRadius?: number;
    buttonFontWeight?: number;
    buttonPaddingX?: number;
    buttonPaddingY?: number;
    stackFallbackGapPx?: number;
    fullWidthButtonStackMarginYPx?: number;
  };
};

/** اسپک پوستهٔ اپ (`*.frontend-skin.json`) — چیدمان شِل + تم + اسپک‌های پرزنتیشن برای اسلات‌ها */
export type FrontendSkinSpec = {
  layout: SkinRootLayout;
  theme?: FrontendSkinThemeSpec;
  /**
   * نگاشت `id` اسلات (مثل `frontend_sidebar_header`) → کلید فایل پرزنتیشن.
   * اسلات مجازی **`shell_user_menu`**: بدنهٔ منوی کاربر (SSO)؛ بدون گره در `layout`، فقط با کلید در این آبجکت.
   */
  slotPresentations?: Record<string, string>;
  /**
   * جای کنترل‌های ثابت شِل: هدر اصلی یا فوتر سایدبار.
   * اسلات `frontend_sidebar_footer` برای محتوای پرزنتیشن اضافه (اختیاری) است.
   */
  settings?: ShellChromeSpec;
};

export function isOutletLeaf(node: SkinLayoutNode): node is SkinOutletLeaf {
  return (
    typeof node === 'object' &&
    node !== null &&
    'children' in node &&
    (node as SkinOutletLeaf).children === '<outlet>' &&
    typeof (node as SkinOutletLeaf).id === 'string'
  );
}

/** برگ کامپوننت در چیدمان اسکین (نه `<outlet>`). */
export function isSkinSpecLayoutComponentLeaf(node: SkinLayoutNode): node is SpecLayoutLeaf {
  if (isOutletLeaf(node)) return false;
  return isSpecLayoutComponentLeaf(node as SpecLayoutNode);
}

export function isFrontendSkinSpec(value: unknown): value is FrontendSkinSpec {
  if (!value || typeof value !== 'object') return false;
  const o = value as Record<string, unknown>;
  const layout = o.layout;
  if (!layout || typeof layout !== 'object') return false;
  const l = layout as Record<string, unknown>;
  const kind = l.kind;
  if (kind === 'stack') return Array.isArray(l.children);
  if (kind === 'grid') return Array.isArray(l.areas);
  return false;
}
