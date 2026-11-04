import type { SharedThemeMode, SharedThemeSpec } from './themeSpec';
import { toBridgeBaseTheme } from './toBridgeBaseTheme';

/**
 * نگاشت `SharedThemeSpec` به متغیرهای CSS برای Tailwind ۴ روی `:root`/`html.dark`.
 * shimهای tailwind4 از `--ui-*` می‌خوانند یا تنظیمات `tailwind.config` را به آن‌ها bind
 * می‌کند؛ اعمال این متغیرها روی `<html>` کافی‌ست.
 *
 * `tokens.tw` در انتها deep merge می‌شود.
 */
export interface ToTwCssVarsOptions {
  mode: SharedThemeMode;
}

export function toTwCssVars(
  spec: SharedThemeSpec | undefined,
  options: ToTwCssVarsOptions,
): Record<string, string> {
  const bridge = toBridgeBaseTheme(spec, { mode: options.mode });
  const palette = bridge.palette;

  const out: Record<string, string> = {
    '--ui-primary': palette.primary.main,
    '--ui-primary-dark': palette.primary.dark ?? palette.primary.main,
    '--ui-primary-light': palette.primary.light ?? palette.primary.main,
    '--ui-secondary': palette.secondary.main,
    '--ui-success': palette.success.main,
    '--ui-warning': palette.warning.main,
    '--ui-error': palette.error.main,
    '--ui-info': palette.info.main,
    '--ui-bg': palette.background.default,
    '--ui-paper': palette.background.paper,
    '--ui-text': palette.text.primary,
    '--ui-text-secondary': palette.text.secondary,
    '--ui-text-disabled': palette.text.disabled,
    '--ui-divider': palette.divider,
    '--ui-radius': `${bridge.shape.borderRadius}px`,
    '--ui-font-family': bridge.typography.fontFamily,
    '--ui-z-modal': String(bridge.zIndex.modal),
    '--ui-z-tooltip': String(bridge.zIndex.tooltip),
    '--ui-z-snackbar': String(bridge.zIndex.snackbar),
    '--ui-z-drawer': String(bridge.zIndex.drawer),
    '--ui-field-margin-y': `${bridge.resolved.layout.fieldMarginY}px`,
    '--ui-field-gap': `${bridge.resolved.layout.fieldInnerGap}px`,
    '--ui-button-radius': `${bridge.resolved.layout.buttonRadius}px`,
    '--ui-button-font-weight': String(bridge.resolved.layout.buttonFontWeight),
    '--ui-button-px': `${bridge.resolved.layout.buttonPaddingX}px`,
    '--ui-button-py': `${bridge.resolved.layout.buttonPaddingY}px`,
    '--ui-stack-fallback-gap': `${bridge.resolved.layout.stackFallbackGapPx}px`,
    '--ui-fullwidth-button-my': `${bridge.resolved.layout.fullWidthButtonStackMarginYPx}px`,
  };

  const userTw = spec?.tokens?.tw;
  if (userTw && typeof userTw === 'object') {
    for (const [k, v] of Object.entries(userTw)) {
      out[k] = String(v);
    }
  }
  return out;
}
