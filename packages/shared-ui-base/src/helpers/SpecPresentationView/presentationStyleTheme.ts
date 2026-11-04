import type { BasePalette } from '../../types';

/** پس‌زمینهٔ روشنِ رایج در اسپک‌های پرزنتیشن — در تم تاریک با `palette.background.paper` جایگزین می‌شود. */
function isLightBackgroundValue(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim().toLowerCase().replace(/\s/g, '');
  if (v === 'white' || v === '#fff' || v === '#ffffff') return true;
  const rgba = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\)/i);
  if (rgba) {
    const r = Number(rgba[1]);
    const g = Number(rgba[2]);
    const b = Number(rgba[3]);
    const a = rgba[4] != null ? Number(rgba[4]) : 1;
    if (a < 0.45) return false;
    if (r > 245 && g > 245 && b > 245) return true;
    return false;
  }
  const hex = expandHexColor(v);
  if (!hex) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.92;
}

function isDarkTextColor(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim().toLowerCase();
  if (v === 'black' || v === '#000' || v === '#000000') return true;
  const hex = expandHexColor(v);
  if (!hex) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.2;
}

function isLightBorderColor(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim().toLowerCase();
  if (/#e0e0e0|#eeeeee|#e5e7eb|#e2e8f0|#ddd\b/.test(v)) return true;
  const hex = expandHexColor(v);
  if (!hex) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.75 && lum < 0.96;
}

function expandHexColor(input: string): string | null {
  const s = input.trim().toLowerCase();
  if (!s.startsWith('#')) return null;
  const h = s.slice(1);
  if (h.length === 3) return `#${h.split('').map((c) => c + c).join('')}`;
  if (h.length === 6) return `#${h}`;
  if (h.length === 8) return `#${h.slice(0, 6)}`;
  return null;
}

/**
 * در تم تاریک، رنگ‌های ثابت روشنِ اسپک را با توکن‌های تم جایگزین می‌کند تا سوییچ تم روی پرزنتیشن اثر بگذارد.
 * در تم روشن، همان آبجکت (کپی) برمی‌گردد.
 */
export function adaptPresentationNodeStyle(style: Record<string, unknown>, palette: BasePalette): Record<string, unknown> {
  if (palette.mode !== 'dark') {
    return { ...style };
  }
  const out: Record<string, unknown> = { ...style };

  for (const key of ['backgroundColor', 'bgcolor', 'background'] as const) {
    if (key in out && isLightBackgroundValue(out[key])) {
      out[key] = palette.background.paper;
    }
  }

  if ('color' in out && isDarkTextColor(out.color)) {
    out.color = palette.text.primary;
  }

  if ('borderColor' in out && isLightBorderColor(out.borderColor)) {
    out.borderColor = 'divider';
  }

  if (typeof out.border === 'string') {
    const t = out.border.toLowerCase();
    if (/#e0e0e0|#eeeeee|#e5e7eb|#e2e8f0|#dddddd|#ccc\b/.test(t)) {
      out.border = 1;
      out.borderStyle = 'solid';
      out.borderColor = 'divider';
    }
  }

  const bg =
    typeof out.backgroundColor === 'string' && out.backgroundColor.trim() !== ''
      ? out.backgroundColor
      : typeof out.bgcolor === 'string' && out.bgcolor.trim() !== ''
        ? out.bgcolor
        : undefined;
  if (bg && bg !== 'transparent' && bg !== 'none') {
    out.bgcolor = bg;
  }

  return out;
}
