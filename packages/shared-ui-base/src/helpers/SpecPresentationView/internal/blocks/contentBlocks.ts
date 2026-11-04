import type { PresentationNode } from '../../../../types';
import { substitutePresentationPlaceholders } from '../../expandPresentationTemplate';



export function formatPrimitive(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 0);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/**
 * اولویت: مقدار از `values` برای `id` نود؛ وگرنه `content`.
 * هر دو پس از ترکیب برای `{{مسیر}}` (کلید تخت یا دات‌نوتیشن) با `substitutePresentationPlaceholders` پردازش می‌شوند.
 */
export function resolveTypographyText(
  node: PresentationNode,
  raw: unknown,
  values: Record<string, unknown>,
  options?: { usePersianDigits?: boolean },
): string {
  const base =
    raw !== undefined && raw !== null ? formatPrimitive(raw) : typeof node.content === 'string' ? node.content : '';
  const substituteOptions = { usePersianDigits: options?.usePersianDigits === true };
  let current = substitutePresentationPlaceholders(base, values, substituteOptions);
  let guard = 0;
  while (typeof current === 'string' && /\{\{\s*[^}]+\s*\}\}/.test(current) && guard < 12) {
    const next = substitutePresentationPlaceholders(current, values, substituteOptions);
    if (next === current) break;
    current = next;
    guard += 1;
  }
  return typeof current === 'string' ? current : String(current ?? '');
}


export function parseFontSizeFromStyle(st: Record<string, unknown>): number {
  const raw = st.fontSize ?? st.size;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : 28;
  }
  return 28;
}

/** استاتیک: `node.name` و `node.style` (fontSize/size، color). زنده: رشته یا `{ name, size, color }` — فیلدهای زنده روی استاتیک override می‌شوند. */
export function resolveIconProps(
  node: PresentationNode,
  raw: unknown,
  values?: Record<string, unknown>,
): { name: string; fontSize: number; color?: string } | null {
  const st = node.style && typeof node.style === 'object' ? (node.style as Record<string, unknown>) : {};
  const resolvedSt = values
    ? (substitutePresentationPlaceholders(st, values, { usePersianDigits: false }) as Record<string, unknown>)
    : st;
  let staticName = typeof node.name === 'string' ? node.name.trim() : '';
  if (values && staticName.includes('{{')) {
    const substituted = substitutePresentationPlaceholders(staticName, values, { usePersianDigits: false });
    staticName = typeof substituted === 'string' ? substituted.trim() : staticName;
  }
  let fontSize = parseFontSizeFromStyle(resolvedSt);
  let color = typeof resolvedSt.color === 'string' ? resolvedSt.color : undefined;

  if (raw === undefined || raw === null) {
    return staticName ? { name: staticName, fontSize, color } : null;
  }

  if (typeof raw === 'string') {
    const n = raw.trim();
    const name = n || staticName;
    return name ? { name, fontSize, color } : null;
  }

  if (raw && typeof raw === 'object') {
    const o = raw as { name?: unknown; size?: unknown; color?: unknown };
    const liveName = o.name != null ? String(o.name).trim() : '';
    const name = liveName || staticName;
    if (!name) return null;
    if (o.size != null) fontSize = Number(o.size) || fontSize;
    if (o.color != null) color = String(o.color);
    return { name, fontSize, color };
  }

  return staticName ? { name: staticName, fontSize, color } : null;
}
