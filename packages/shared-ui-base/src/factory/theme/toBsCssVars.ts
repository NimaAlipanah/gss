import type { SharedThemeMode, SharedThemeSpec } from './themeSpec';
import { toBridgeBaseTheme } from './toBridgeBaseTheme';

/** برای `rgba(var(--bs-primary-rgb), …)` و focus ring دکمه‌ها. */
function colorToRgbTriplet(color: string): string | undefined {
  const c = color.trim();
  const rgba = c.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgba) {
    return `${Math.round(Number(rgba[1]))}, ${Math.round(Number(rgba[2]))}, ${Math.round(Number(rgba[3]))}`;
  }
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) {
      h = h
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    const n = parseInt(h, 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  return undefined;
}

/**
 * نگاشت `SharedThemeSpec` به متغیرهای CSS بومی Bootstrap 5 — برای اعمال روی `<html>`
 * در کنار `data-bs-theme="light|dark"`. `--bs-primary`، `--bs-body-*`، `--bs-list-group-active-*`
 * و … از پالت اسپک می‌آیند؛ دکمهٔ `.btn-primary` در CSS بوت‌استرپ متغیرهای `--bs-btn-*` جداگانه دارد
 * و در `shared-ui-bootstrap5` با `bsSpecThemeBridge.css` بعد از bootstrap به همین پالت وصل می‌شود.
 *
 * `tokens.bs` در انتها deep merge می‌شود تا کاربر بتواند هر متغیر دلخواه (`--bs-link-color`،
 * `--bs-border-radius-lg` و …) را override کند.
 */
export interface ToBsCssVarsOptions {
  mode: SharedThemeMode;
}

export function toBsCssVars(
  spec: SharedThemeSpec | undefined,
  options: ToBsCssVarsOptions,
): Record<string, string> {
  const bridge = toBridgeBaseTheme(spec, { mode: options.mode });
  const palette = bridge.palette;
  const primaryContrast = palette.primary.contrastText ?? '#ffffff';
  const primaryDark = palette.primary.dark ?? palette.primary.main;
  const primaryRgb = colorToRgbTriplet(palette.primary.main) ?? '2, 132, 199';

  const out: Record<string, string> = {
    '--bs-primary': palette.primary.main,
    '--bs-primary-rgb': primaryRgb,
    /** متن/آیکن روی پس‌زمینهٔ primary — برای پل دکمه و list-group فعال */
    '--bs-ui-primary-contrast': primaryContrast,
    '--bs-ui-primary-dark': primaryDark,
    /** پیش‌فرض BS برای active list-group هنوز آبی ثابت است؛ از پالت اسپک بگیرد */
    '--bs-list-group-active-color': primaryContrast,
    '--bs-list-group-active-bg': palette.primary.main,
    '--bs-list-group-active-border-color': palette.primary.main,
    '--bs-secondary': palette.secondary.main,
    '--bs-success': palette.success.main,
    '--bs-warning': palette.warning.main,
    '--bs-danger': palette.error.main,
    '--bs-info': palette.info.main,
    '--bs-body-bg': palette.background.default,
    '--bs-body-color': palette.text.primary,
    '--bs-secondary-color': palette.text.secondary,
    '--bs-tertiary-bg': palette.background.paper,
    '--bs-border-color': palette.divider,
    '--bs-border-radius': `${bridge.shape.borderRadius}px`,
    '--bs-border-radius-sm': `${Math.max(2, Math.round(bridge.shape.borderRadius * 0.5))}px`,
    '--bs-border-radius-lg': `${bridge.shape.borderRadius * 1.5}px`,
    '--bs-font-sans-serif': bridge.typography.fontFamily,
    /** zIndexها هم‌خوان با خروجی bridge؛ data-bs-theme روی روابط آن‌ها اثر نمی‌گذارد ولی
     *  مصرف‌کنندگانی که modalها را inline override می‌کنند می‌توانند مرجع را اینجا بگیرند. */
    '--bs-modal-zindex': String(bridge.zIndex.modal),
    '--bs-tooltip-zindex': String(bridge.zIndex.tooltip),
    '--ui-field-margin-y': `${bridge.resolved.layout.fieldMarginY}px`,
    '--ui-field-gap': `${bridge.resolved.layout.fieldInnerGap}px`,
    '--ui-button-radius': `${bridge.resolved.layout.buttonRadius}px`,
    '--ui-button-font-weight': String(bridge.resolved.layout.buttonFontWeight),
    '--ui-button-px': `${bridge.resolved.layout.buttonPaddingX}px`,
    '--ui-button-py': `${bridge.resolved.layout.buttonPaddingY}px`,
    '--ui-stack-fallback-gap': `${bridge.resolved.layout.stackFallbackGapPx}px`,
    '--ui-fullwidth-button-my': `${bridge.resolved.layout.fullWidthButtonStackMarginYPx}px`,
  };

  const userBs = spec?.tokens?.bs;
  if (userBs && typeof userBs === 'object') {
    for (const [k, v] of Object.entries(userBs)) {
      out[k] = String(v);
    }
  }
  return out;
}
