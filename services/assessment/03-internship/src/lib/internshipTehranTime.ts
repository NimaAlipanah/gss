/**
 * ستون‌های TIMESTAMP (بدون timezone) در DB internship = ساعت محلی تهران.
 * - رشتهٔ PG (`2026-07-07 21:03:06`) → parseWallInTehran
 * - Date از node-pg وقتی PG/درایور instant درست برگرداند → getTime() + utcMsToTehranOffsetIso
 *   (روی PG با timezone=Asia/Tehran و ویندوز/درایور جدید، getUTC* دیگر wall تهران نیست)
 */
export const INTERNSHIP_TEHRAN_OFFSET = '+03:30';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function wallIsoFromUtcDateParts(d: Date): string {
  return (
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`
  );
}

function normalizeWallString(raw: string): string {
  return raw
    .replace(' ', 'T')
    .replace(/\.\d{4,6}$/, (m) => m.slice(0, 4))
    .replace(/\.\d$/, (m) => `${m}00`)
    .replace(/\.\d\d$/, (m) => `${m}0`);
}

/** خروجی API برای instantهای دامنه internship — ISO با offset صریح تهران */
export function utcMsToTehranOffsetIso(ms: number): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date(ms));
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return (
    `${map.year}-${map.month}-${map.day}` +
    `T${map.hour}:${map.minute}:${map.second}` +
    INTERNSHIP_TEHRAN_OFFSET
  );
}

function parseWallInTehran(wall: string): string | null {
  const ms = Date.parse(`${normalizeWallString(wall)}${INTERNSHIP_TEHRAN_OFFSET}`);
  if (Number.isNaN(ms)) return null;
  return utcMsToTehranOffsetIso(ms);
}

function flowOrchestratorWallIsUtc(): boolean {
  const v = String(process.env.INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC ?? '').trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  // flow-runtime معمولاً TIMESTAMP بدون TZ را UTC wall می‌نویسد (نه تهران)
  return true;
}

/**
 * flow_orchestrator — TIMESTAMP بدون TZ:
 * - prod قدیمی (UTC wall): INTERNSHIP_FLOW_ORCHESTRATOR_WALL_UTC=1
 * - dev / PG Asia/Tehran: wall = ساعت تهران (مثل internship)
 */
export function normalizeFlowOrchestratorInstant(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    if (Number.isNaN(ms)) return null;
    if (flowOrchestratorWallIsUtc()) {
      return new Date(ms).toISOString();
    }
    return normalizeInternshipDateFromPg(value);
  }
  const raw = String(value).trim();
  if (!raw) return null;
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (hasExplicitZone) {
    const ms = Date.parse(raw);
    if (Number.isNaN(ms)) return null;
    return utcMsToTehranOffsetIso(ms);
  }
  if (!flowOrchestratorWallIsUtc()) {
    return resolveFlowOrchestratorWallInstant(raw);
  }
  const wall = normalizeWallString(raw.replace(' ', 'T'));
  const ms = Date.parse(`${wall}Z`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function tehranHourFromInstant(ms: number): number {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran',
    hour: 'numeric',
    hour12: false,
  });
  return Number(fmt.format(new Date(ms)));
}

function wallHourFromIso(wall: string): number | null {
  const m = /^[\d-]+T(\d{2}):/.exec(normalizeWallString(wall.replace(' ', 'T')));
  if (!m) return null;
  const h = Number.parseInt(m[1]!, 10);
  return Number.isFinite(h) ? h : null;
}

/**
 * PG flow_orchestrator روی Asia/Tehran — wall بدون TZ:
 * - معمولاً رقم دیوار تهران است → parseWallInTehran
 * - گاهی Sequelize رقم UTC را می‌نویسد (۱۸:۳۱ به‌جای ۲۲:۰۱) → parse `${wall}Z`
 * @param apiInstant ISO از flow-runtime API (اختیاری) — برای تشخیص UTC-wall
 */
export function resolveFlowOrchestratorWallInstant(
  wall: unknown,
  apiInstant?: unknown,
): string | null {
  const raw = String(wall ?? '').trim();
  if (!raw) return null;
  const w = normalizeWallString(raw.replace(' ', 'T'));
  const msAsTehran = Date.parse(`${w}${INTERNSHIP_TEHRAN_OFFSET}`);
  const msAsUtc = Date.parse(`${w}Z`);
  if (Number.isNaN(msAsTehran) || Number.isNaN(msAsUtc)) return null;

  const wallHour = wallHourFromIso(w);
  const utcWallHour = new Date(msAsUtc).getUTCHours();
  const tehranHourFromTehranParse = tehranHourFromInstant(msAsTehran);
  const tehranHourFromUtcParse = tehranHourFromInstant(msAsUtc);

  let apiMs: number | null = null;
  if (apiInstant != null && String(apiInstant).trim()) {
    const parsed = Date.parse(String(apiInstant).trim());
    apiMs = Number.isNaN(parsed) ? null : parsed;
  }

  const apiMatchesTehranWall =
    apiMs != null && Math.abs(msAsTehran - apiMs) <= 2000;

  const utcWallStoredLikely =
    wallHour != null &&
    wallHour === utcWallHour &&
    wallHour === tehranHourFromTehranParse &&
    tehranHourFromUtcParse > wallHour + 3;

  if (apiMatchesTehranWall && utcWallStoredLikely) {
    return utcMsToTehranOffsetIso(msAsUtc);
  }
  if (utcWallStoredLikely && apiMs == null) {
    return utcMsToTehranOffsetIso(msAsUtc);
  }
  return utcMsToTehranOffsetIso(msAsTehran);
}

/** Date از node-pg: اگر getUTC* = رقم دیوار تهران باشد (legacy) wall parse؛ وگرنه instant واقعی */
function normalizeInternshipDateFromPg(d: Date): string | null {
  const ms = d.getTime();
  if (Number.isNaN(ms)) return null;
  const utcHour = d.getUTCHours();
  const tehranHour = tehranHourFromInstant(ms);
  if (utcHour === tehranHour) {
    return parseWallInTehran(wallIsoFromUtcDateParts(d));
  }
  return utcMsToTehranOffsetIso(ms);
}

/** نرمال‌سازی instant برای API/UI — خروجی ISO با offset تهران (+03:30) */
export function normalizeInternshipInstant(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return normalizeInternshipDateFromPg(value);
  }
  const raw = String(value).trim();
  if (!raw) return null;
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  if (hasExplicitZone) {
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? null : utcMsToTehranOffsetIso(ms);
  }
  return parseWallInTehran(raw);
}
