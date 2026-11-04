import type { SharedThemeMode, SharedThemeSpec } from './themeSpec';
import { toBridgeBaseTheme } from './toBridgeBaseTheme';

/**
 * تبدیل `SharedThemeSpec` به شیء سازگار با `<ConfigProvider theme={...}>` در antd.
 * — `algorithm` به‌صورت رشته (`'default' | 'dark'`) برمی‌گردد تا shared-ui-base به runtime
 *   antd وابسته نباشد؛ مصرف‌کنندهٔ ant6 آن را به `antdThemeApi.defaultAlgorithm`/`darkAlgorithm`
 *   ترجمه می‌کند.
 * — `tokens.ant` در انتها deep merge می‌شود.
 */
export interface AntTokenThemeSpec {
  algorithm: 'default' | 'dark';
  token: Record<string, unknown>;
  /** اگر کاربر در `tokens.ant.components` داده باشد، عیناً پاس می‌شود. */
  components?: Record<string, unknown>;
}

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return x != null && typeof x === 'object' && !Array.isArray(x);
}

function deepMerge<T extends Record<string, unknown>>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return base;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(patch)) {
    const pv = patch[key];
    if (pv === undefined) continue;
    const cur = out[key];
    out[key] = isPlainObject(cur) && isPlainObject(pv) ? deepMerge(cur, pv) : pv;
  }
  return out as T;
}

export interface ToAntTokensOptions {
  mode: SharedThemeMode;
}

export function toAntTokens(
  spec: SharedThemeSpec | undefined,
  options: ToAntTokensOptions,
): AntTokenThemeSpec {
  const bridge = toBridgeBaseTheme(spec, { mode: options.mode });
  const palette = bridge.palette;
  const baseToken: Record<string, unknown> = {
    colorPrimary: palette.primary.main,
    colorSuccess: palette.success.main,
    colorWarning: palette.warning.main,
    colorError: palette.error.main,
    colorInfo: palette.info.main,
    colorBgBase: palette.background.default,
    colorBgContainer: palette.background.paper,
    colorTextBase: palette.text.primary,
    colorBorder: palette.divider,
    borderRadius: bridge.shape.borderRadius,
    fontFamily: bridge.typography.fontFamily,
    zIndexPopupBase: bridge.zIndex.tooltip,
    controlHeight: 40,
    controlHeightSM: 32,
    controlHeightLG: 48,
  };

  const userAnt = (spec?.tokens?.ant ?? {}) as Record<string, unknown>;
  const mergedToken = deepMerge(baseToken, isPlainObject(userAnt.token) ? userAnt.token : {});
  const componentsToken = isPlainObject(userAnt.components) ? userAnt.components : undefined;

  const algorithm: 'default' | 'dark' =
    (userAnt.algorithm === 'dark' || userAnt.algorithm === 'default')
      ? userAnt.algorithm as 'default' | 'dark'
      : (options.mode === 'dark' ? 'dark' : 'default');

  return {
    algorithm,
    token: mergedToken,
    components: {
      Button: {
        borderRadius: bridge.resolved.layout.buttonRadius,
        fontWeight: bridge.resolved.layout.buttonFontWeight,
        paddingInline: bridge.resolved.layout.buttonPaddingX,
      },
      ...(componentsToken ?? {}),
    },
  };
}
