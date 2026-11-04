import type { SharedPaletteScope, SharedThemeMode, SharedThemeSpec } from '../themeSpec';

/**
 * انتخاب پالت برای MUI: فقط فیلدهای تعریف‌شدهٔ کاربر برگردانده می‌شود — اگر کاربر چیزی نداده،
 * `createTheme` MUI خودش پالت پیش‌فرض را تولید می‌کند (نمی‌خواهیم پالت‌های تولیدی fallback ما
 * در tw/ant/bs، ظاهر MUI خام را تغییر دهد). به این ترتیب:
 *   - اگر کاربر `palette.light.primary.main` داده باشد، MUI همان را می‌گیرد و خودش variants را
 *     محاسبه می‌کند.
 *   - اگر کاربر هیچ‌چیز نداده باشد، MUI روی پیش‌فرض خودش (#1976d2 و …) باقی می‌ماند.
 */
export function pickResolvedPaletteForMui(
  spec: SharedThemeSpec | undefined,
  mode: SharedThemeMode,
): SharedPaletteScope {
  const scope = spec?.palette?.[mode];
  if (!scope) return {};
  return scope;
}
