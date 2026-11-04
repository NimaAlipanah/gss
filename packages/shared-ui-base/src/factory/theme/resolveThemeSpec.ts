import type { CSSProperties } from 'react';
import {
  isDirectionalCss,
  type ComponentSpec,
  type ComponentStyleOverride,
  type DirectionalCss,
  type SharedPaletteColor,
  type SharedPaletteScope,
  type SharedThemeDirection,
  type SharedThemeMode,
  type SharedThemeSpec,
  type SharedTypographySpec,
  type SharedZIndexSpec,
  type SharedLayoutSpec,
} from './themeSpec';

export interface ResolveOptions {
  mode: SharedThemeMode;
  direction?: SharedThemeDirection;
}

/** پالت پایهٔ Tailwind/MUI-style مشترک — مرجعِ تمام مپرها وقتی کاربر فقط بخشی را override کرده. */
const FALLBACK_PALETTES: { light: Required<SharedPaletteScope>; dark: Required<SharedPaletteScope> } = {
  light: {
    primary: { main: '#0284c7', dark: '#0369a1', light: '#38bdf8', contrastText: '#ffffff' },
    secondary: { main: '#64748b', dark: '#475569', light: '#cbd5e1', contrastText: '#ffffff' },
    success: { main: '#16a34a', dark: '#15803d', light: '#4ade80', contrastText: '#ffffff' },
    warning: { main: '#d97706', dark: '#b45309', light: '#f59e0b', contrastText: '#ffffff' },
    error: { main: '#dc2626', dark: '#b91c1c', light: '#f87171', contrastText: '#ffffff' },
    info: { main: '#0284c7', dark: '#0369a1', light: '#38bdf8', contrastText: '#ffffff' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: {
      primary: 'rgba(0,0,0,0.87)',
      secondary: 'rgba(0,0,0,0.6)',
      disabled: 'rgba(0,0,0,0.38)',
    },
    divider: 'rgba(0,0,0,0.08)',
    action: {
      hover: 'rgba(0,0,0,0.04)',
      selected: 'rgba(2,132,199,0.12)',
      disabled: 'rgba(0,0,0,0.26)',
      disabledBackground: 'rgba(0,0,0,0.06)',
    },
  },
  dark: {
    primary: { main: '#0ea5e9', dark: '#0284c7', light: '#7dd3fc', contrastText: '#0f172a' },
    secondary: { main: '#94a3b8', dark: '#64748b', light: '#cbd5e1', contrastText: '#0f172a' },
    success: { main: '#22c55e', dark: '#16a34a', light: '#4ade80', contrastText: '#0f172a' },
    warning: { main: '#f59e0b', dark: '#d97706', light: '#fbbf24', contrastText: '#0f172a' },
    error: { main: '#ef4444', dark: '#dc2626', light: '#f87171', contrastText: '#ffffff' },
    info: { main: '#38bdf8', dark: '#0ea5e9', light: '#7dd3fc', contrastText: '#0f172a' },
    background: { default: '#0f172a', paper: '#1e293b' },
    text: { primary: '#f1f5f9', secondary: '#94a3b8', disabled: '#5e6e86' },
    divider: 'rgba(255,255,255,0.08)',
    action: {
      hover: 'rgba(255,255,255,0.06)',
      selected: 'rgba(14,165,233,0.16)',
      disabled: 'rgba(255,255,255,0.3)',
      disabledBackground: 'rgba(255,255,255,0.06)',
    },
  },
};

/** فونت پایه؛ در صورت ارائهٔ کاربر در `typography.fontFamily` override می‌شود. */
export const SHARED_DEFAULT_FONT_FAMILY = '"Vazirmatn", "Roboto", sans-serif';

const FALLBACK_TYPOGRAPHY: Required<Pick<SharedTypographySpec,
  'fontFamily' | 'htmlFontSize' | 'fontWeightLight' | 'fontWeightRegular' | 'fontWeightMedium' | 'fontWeightBold'
>> & SharedTypographySpec = {
  fontFamily: SHARED_DEFAULT_FONT_FAMILY,
  htmlFontSize: 16,
  fontWeightLight: 300,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 700,
  h1: { fontSize: '6rem', fontWeight: 300, lineHeight: 1.167, letterSpacing: '-0.01562em' },
  h2: { fontSize: '3.75rem', fontWeight: 300, lineHeight: 1.2, letterSpacing: '-0.00833em' },
  h3: { fontSize: '3rem', fontWeight: 400, lineHeight: 1.167 },
  h4: { fontSize: '2rem', fontWeight: 700 },
  h5: { fontSize: '1.5rem', fontWeight: 700 },
  h6: { fontSize: '1.25rem', fontWeight: 600 },
  subtitle1: { fontSize: '1rem', fontWeight: 400, lineHeight: 1.75 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.57 },
  body1: { fontSize: '1rem', fontWeight: 400 },
  body2: { fontSize: '0.875rem', fontWeight: 400 },
  button: { fontSize: '0.875rem', fontWeight: 500, textTransform: 'uppercase' },
  caption: { fontSize: '0.75rem', fontWeight: 400 },
  overline: { fontSize: '0.75rem', fontWeight: 400, lineHeight: 2.66, textTransform: 'uppercase' },
};

const FALLBACK_ZINDEX: Required<SharedZIndexSpec> = {
  modal: 1300,
  snackbar: 1400,
  tooltip: 1500,
  drawer: 1200,
  popover: 14000,
};

const FALLBACK_LAYOUT: Required<SharedLayoutSpec> = {
  fieldMarginY: 6,
  fieldInnerGap: 4,
  buttonRadius: 6,
  buttonFontWeight: 600,
  buttonPaddingX: 16,
  buttonPaddingY: 6,
  stackFallbackGapPx: 16,
  fullWidthButtonStackMarginYPx: 0,
};

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return x != null && typeof x === 'object' && !Array.isArray(x);
}

/** ادغام عمیق سادهٔ JSON (بدون mutation). */
function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(patch)) {
    return (patch === undefined ? base : (patch as T));
  }
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch)) {
    const pv = patch[key];
    if (pv === undefined) continue;
    out[key] = isPlainObject(pv) && isPlainObject(out[key])
      ? deepMerge(out[key], pv)
      : pv;
  }
  return out as T;
}

function pickPaletteScope(spec: SharedThemeSpec | undefined, mode: SharedThemeMode): SharedPaletteScope {
  const fallback = FALLBACK_PALETTES[mode];
  const provided = spec?.palette?.[mode] ?? spec?.palette?.[mode === 'light' ? 'dark' : 'light'];
  return deepMerge(fallback, provided ?? {});
}

/** Resolve یک style override بسته به جهت — اگر directional باشد، base + ltr/rtl ادغام می‌شود. */
export function resolveStyleOverride(
  v: ComponentStyleOverride | undefined,
  direction: SharedThemeDirection,
): CSSProperties & Record<string, unknown> {
  if (v == null) return {};
  if (isDirectionalCss(v)) {
    const { base = {}, ltr, rtl } = v as DirectionalCss;
    const dir = direction === 'rtl' ? rtl : ltr;
    return deepMerge(base, dir ?? {}) as CSSProperties & Record<string, unknown>;
  }
  return v as CSSProperties & Record<string, unknown>;
}

/** پروفایل نهایی پس از resolve: همهٔ مقادیر صریح، palette به‌ازای mode، component slotها flatten. */
export interface ResolvedTheme {
  mode: SharedThemeMode;
  direction: SharedThemeDirection;
  palette: SharedPaletteScope & {
    primary: SharedPaletteColor;
    secondary: SharedPaletteColor;
    success: SharedPaletteColor;
    warning: SharedPaletteColor;
    error: SharedPaletteColor;
    info: SharedPaletteColor;
    background: { default: string; paper: string };
    text: { primary: string; secondary: string; disabled: string };
    divider: string;
    action: {
      hover: string;
      selected: string;
      disabled: string;
      disabledBackground: string;
    };
  };
  typography: Required<Pick<SharedTypographySpec, 'fontFamily' | 'htmlFontSize' | 'fontWeightLight' | 'fontWeightRegular' | 'fontWeightMedium' | 'fontWeightBold'>> & SharedTypographySpec;
  shape: { borderRadius: number };
  spacing: number;
  zIndex: Required<SharedZIndexSpec>;
  layout: Required<SharedLayoutSpec>;
  /** componentName → slot → flattened CSSProperties (اعمال‌شدهٔ direction). */
  components: Record<string, {
    styleOverrides: Record<string, CSSProperties & Record<string, unknown>>;
    defaultProps?: Record<string, unknown>;
  }>;
  tokens: NonNullable<SharedThemeSpec['tokens']>;
}

/** تبدیل اسپک به `ResolvedTheme` کامل با مقادیر پیش‌فرض پر شده و directional flatten. */
export function resolveThemeSpec(
  spec: SharedThemeSpec | undefined,
  options: ResolveOptions,
): ResolvedTheme {
  const direction = options.direction ?? spec?.direction ?? 'ltr';
  const mode = options.mode;

  const palette = pickPaletteScope(spec, mode) as ResolvedTheme['palette'];
  const typography = deepMerge(FALLBACK_TYPOGRAPHY, spec?.typography ?? {}) as ResolvedTheme['typography'];
  const shape = { borderRadius: spec?.shape?.borderRadius ?? 8 };
  const spacing = spec?.spacing ?? 8;
  const zIndex = deepMerge(FALLBACK_ZINDEX, spec?.zIndex ?? {}) as Required<SharedZIndexSpec>;
  const layout = deepMerge(FALLBACK_LAYOUT, spec?.layout ?? {}) as Required<SharedLayoutSpec>;

  const components: ResolvedTheme['components'] = {};
  if (spec?.components) {
    for (const [name, comp] of Object.entries(spec.components)) {
      if (!comp) continue;
      const slots: Record<string, CSSProperties & Record<string, unknown>> = {};
      if (comp.styleOverrides) {
        for (const [slot, value] of Object.entries(comp.styleOverrides)) {
          slots[slot] = resolveStyleOverride(value, direction);
        }
      }
      components[name] = {
        styleOverrides: slots,
        ...(comp.defaultProps ? { defaultProps: comp.defaultProps } : {}),
      };
    }
  }

  return {
    mode,
    direction,
    palette,
    typography,
    shape,
    spacing,
    zIndex,
    layout,
    components,
    tokens: spec?.tokens ?? {},
  };
}

/** خروجی نوع اسپک کاربر برای pass-through در UIهای دیگر. */
export function resolveStyleOverridesForComponent(
  spec: SharedThemeSpec | undefined,
  componentName: string,
  direction: SharedThemeDirection,
): Record<string, CSSProperties & Record<string, unknown>> {
  const c: ComponentSpec | undefined = spec?.components?.[componentName];
  if (!c?.styleOverrides) return {};
  const out: Record<string, CSSProperties & Record<string, unknown>> = {};
  for (const [slot, value] of Object.entries(c.styleOverrides)) {
    out[slot] = resolveStyleOverride(value, direction);
  }
  return out;
}
