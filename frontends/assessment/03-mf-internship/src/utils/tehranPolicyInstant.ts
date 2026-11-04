/** قرارداد زمان سیاست‌های ستاد — UTC ISO ذخیره، نمایش/ورودی به وقت رسمی تهران */

export const POLICY_INSTANT_TIME_ZONE = 'Asia/Tehran';

export function tehranWallPartsFromIso(iso: string | undefined): {
  gy: number;
  gm: number;
  gd: number;
  hour: number;
  minute: number;
} | null {
  if (!iso?.trim()) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: POLICY_INSTANT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date(ms));
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const gy = Number(map.year);
  const gm = Number(map.month);
  const gd = Number(map.day);
  let hour = Number(map.hour);
  let minute = Number(map.minute);
  if (!Number.isFinite(gy) || !Number.isFinite(gm) || !Number.isFinite(gd)) return null;
  if (!Number.isFinite(hour)) hour = 0;
  if (!Number.isFinite(minute)) minute = 0;
  return { gy, gm, gd, hour, minute };
}

export function isoUtcFromTehranGregorianWall(
  gy: number,
  gm: number,
  gd: number,
  hour: number,
  minute: number,
): string {
  const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
  const s = `${Math.floor(gy)}-${pad(gm)}-${pad(gd)}T${pad(hour)}:${pad(minute)}:00+03:30`;
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) return '';
  return new Date(ms).toISOString();
}

export function gregorianYmdFromParts(gy: number, gm: number, gd: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${gy}-${pad(gm)}-${pad(gd)}`;
}

export function parsePolicyInstantMs(iso: string | undefined): number | null {
  if (!iso?.trim()) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

export function policyWindowRangeErrorFa(
  startAt: string | undefined,
  endAt: string | undefined,
  label: string,
): string | null {
  const hasStart = Boolean(startAt?.trim());
  const hasEnd = Boolean(endAt?.trim());
  const startMs = parsePolicyInstantMs(startAt);
  const endMs = parsePolicyInstantMs(endAt);
  if (hasStart && startMs == null) return `${label}: تاریخ شروع نامعتبر است.`;
  if (hasEnd && endMs == null) return `${label}: تاریخ پایان نامعتبر است.`;
  if (hasStart && hasEnd && startMs != null && endMs != null && endMs < startMs) {
    return `${label}: پایان نباید قبل از شروع باشد.`;
  }
  return null;
}
