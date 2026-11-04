import type { CSSProperties } from 'react';
import {
  type SharedThemeDirection,
  type SharedThemeMode,
  type SharedThemeSpec,
  type SharedPaletteColor,
  type SharedPaletteScope,
} from './themeSpec';
import { resolveThemeSpec, type ResolvedTheme } from './resolveThemeSpec';

/**
 * شکل تم پل برای پکیج‌های غیرMUI (tailwind4/ant6/bootstrap5) — اشتراک ساختاری همگی
 * `palette + typography + shape + zIndex + spacing(factor) + direction` است.
 *
 * این شکل از قبل در `TwTheme`/`AntTheme`/`BsTheme` هم وجود داشت؛ این تابع آن را از یک
 * اسپک واحد بازتولید می‌کند تا نتیجهٔ visual بین کیت‌ها یکسان بماند.
 */
export interface SharedBridgeTheme {
  direction: SharedThemeDirection;
  palette: {
    mode: SharedThemeMode;
    primary: SharedPaletteColor;
    secondary: SharedPaletteColor;
    success: SharedPaletteColor;
    warning: SharedPaletteColor;
    error: SharedPaletteColor;
    info: SharedPaletteColor;
    background: { default: string; paper: string };
    text: { primary: string; secondary: string; disabled: string };
    divider: string;
    action: { hover: string; selected: string; disabled: string; disabledBackground: string };
  };
  typography: {
    fontFamily: string;
    htmlFontSize: number;
    fontWeightLight: number | string;
    fontWeightRegular: number | string;
    fontWeightMedium: number | string;
    fontWeightBold: number | string;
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
  };
  shape: { borderRadius: number };
  zIndex: { modal: number; snackbar: number; tooltip: number; drawer: number };
  spacing: (factor: number) => string;
  /** کپی JSON از resolved اسپک برای دسترسی shimها (طول directional flatten شده). */
  resolved: ResolvedTheme;
}

export interface ToBridgeBaseThemeOptions {
  mode: SharedThemeMode;
  direction?: SharedThemeDirection;
}

/** پل پایهٔ مشترک ابتنی بر اسپک کاربر — palette/typography/shape/zIndex/spacing/direction. */
export function toBridgeBaseTheme(
  spec: SharedThemeSpec | undefined,
  options: ToBridgeBaseThemeOptions,
): SharedBridgeTheme {
  const resolved = resolveThemeSpec(spec, options);
  const spacingUnit = resolved.spacing;

  const ensureColor = (c: Partial<SharedPaletteColor>): SharedPaletteColor => ({
    main: c.main ?? '#000000',
    light: c.light,
    dark: c.dark,
    contrastText: c.contrastText,
  });

  const palette: SharedBridgeTheme['palette'] = {
    mode: resolved.mode,
    primary: ensureColor(resolved.palette.primary),
    secondary: ensureColor(resolved.palette.secondary),
    success: ensureColor(resolved.palette.success),
    warning: ensureColor(resolved.palette.warning),
    error: ensureColor(resolved.palette.error),
    info: ensureColor(resolved.palette.info),
    background: {
      default: resolved.palette.background.default,
      paper: resolved.palette.background.paper,
    },
    text: {
      primary: resolved.palette.text.primary,
      secondary: resolved.palette.text.secondary,
      disabled: resolved.palette.text.disabled,
    },
    divider: resolved.palette.divider,
    action: {
      hover: resolved.palette.action.hover,
      selected: resolved.palette.action.selected,
      disabled: resolved.palette.action.disabled,
      disabledBackground: resolved.palette.action.disabledBackground,
    },
  };

  return {
    direction: resolved.direction,
    palette,
    typography: {
      fontFamily: resolved.typography.fontFamily,
      htmlFontSize: resolved.typography.htmlFontSize,
      fontWeightLight: resolved.typography.fontWeightLight,
      fontWeightRegular: resolved.typography.fontWeightRegular,
      fontWeightMedium: resolved.typography.fontWeightMedium,
      fontWeightBold: resolved.typography.fontWeightBold,
      h1: resolved.typography.h1,
      h2: resolved.typography.h2,
      h3: resolved.typography.h3,
      h4: resolved.typography.h4,
      h5: resolved.typography.h5,
      h6: resolved.typography.h6,
      subtitle1: resolved.typography.subtitle1,
      subtitle2: resolved.typography.subtitle2,
      body1: resolved.typography.body1,
      body2: resolved.typography.body2,
      button: resolved.typography.button,
      caption: resolved.typography.caption,
      overline: resolved.typography.overline,
    },
    shape: { borderRadius: resolved.shape.borderRadius },
    zIndex: {
      modal: resolved.zIndex.modal,
      snackbar: resolved.zIndex.snackbar,
      tooltip: resolved.zIndex.tooltip,
      drawer: resolved.zIndex.drawer,
    },
    spacing: (factor: number) => `${factor * spacingUnit}px`,
    resolved,
  };
}

/** میانبر برای جداسازی فقط `palette` از اسپک. */
export function toBridgePalette(
  spec: SharedThemeSpec | undefined,
  mode: SharedThemeMode,
): SharedPaletteScope {
  return toBridgeBaseTheme(spec, { mode }).palette;
}
