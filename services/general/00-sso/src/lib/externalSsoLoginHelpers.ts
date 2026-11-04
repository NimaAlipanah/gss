export type ExternalUserInfo = Record<string, unknown>;

export const DEFAULT_NATIONAL_CODE_KEYS = [
  'natcode',
  'nationalcode',
  'nationalid',
  'codemeli',
  'melicode',
  'ssn',
];

/** کلیدهای UserInfo برای ایرانی/اتباع (my.medu: data.iranian). */
export const DEFAULT_IRANIAN_FLAG_KEYS = ['iranian'];

const DONE_OK_PREFIX = 'ok:';
export const DONE_FAIL_MARKER = 'fail';
export const EXTERNAL_SSO_CODE_LOCK_TTL_SEC = 120;
export const EXTERNAL_SSO_CODE_DONE_TTL_SEC = 300;
export const EXTERNAL_SSO_CODE_WAIT_MS = 2_000;
export const EXTERNAL_SSO_CODE_POLL_MS = 50;

export const MY_MEDU_PUBLIC_LOGIN_URL = 'https://my.medu.ir/api/sso/LoginSSO';

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = String(hostname ?? '').trim().toLowerCase();
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.local')) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    return true;
  }
  return false;
}

/** LoginSSO فقط برای redirect مرورگر — هرگز IP داخلی proxy (مثل 192.168.100.10). */
export function resolveBrowserLoginUrl(
  configuredLoginUrl: string,
  browserOverride: string,
  fallbackPublicUrl: string,
): string {
  const explicit = String(browserOverride ?? '').trim();
  if (explicit) return explicit;

  const configured = String(configuredLoginUrl ?? '').trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (!isPrivateOrLoopbackHost(parsed.hostname)) return configured;
    } catch {
      return configured;
    }
  }

  return fallbackPublicUrl;
}

export function normalizeDigits(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\D/g, '');
}

function normalizeKey(key: string): string {
  return key.replace(/[_\-\s]/g, '').toLowerCase();
}

export function findValueByKey(input: unknown, allowedKeys: string[]): unknown {
  const normalized = new Set(allowedKeys.map(normalizeKey));
  const walk = (value: unknown): unknown => {
    if (!value || typeof value !== 'object') return undefined;
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = walk(item);
        if (found !== undefined) return found;
      }
      return undefined;
    }
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (normalized.has(normalizeKey(key))) return nested;
      const found = walk(nested);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return walk(input);
}

export function extractNationalCode(
  info: ExternalUserInfo,
  nationalCodeKeys: string[] = DEFAULT_NATIONAL_CODE_KEYS,
): string {
  const nationalCode = normalizeDigits(findValueByKey(info, nationalCodeKeys));
  return nationalCode.length === 10 ? nationalCode : '';
}

/**
 * پرچم ایرانی بودن از UserInfo (my.medu: `data.iranian`).
 * نبود / مقدار نامعتبر → null (lookup فقط با natcode؛ ambiguity → 409).
 */
export function extractIranianFlag(
  info: ExternalUserInfo,
  iranianKeys: string[] = DEFAULT_IRANIAN_FLAG_KEYS,
): boolean | null {
  const raw = findValueByKey(info, iranianKeys);
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw === 1) return true;
    if (raw === 0) return false;
    return null;
  }
  if (typeof raw === 'string') {
    const t = raw.trim().toLowerCase();
    if (t === 'true' || t === '1' || t === 'yes') return true;
    if (t === 'false' || t === '0' || t === 'no') return false;
  }
  return null;
}

/** فیلتر natname برای lookup شخص در لاگین خارجی. */
export type ExternalNatnameFilter =
  | { kind: 'eq'; value: 'ir' }
  | { kind: 'ne'; value: 'ir' };

/**
 * ایرانی → فقط `natname = 'ir'`؛ غیرایرانی → هر `natname` غیر از `ir`
 * (چون در داده مقادیر غیر از `frg` هم برای اتباع هست).
 */
export function natnameFilterForIranian(iranian: boolean): ExternalNatnameFilter {
  return iranian ? { kind: 'eq', value: 'ir' } : { kind: 'ne', value: 'ir' };
}

/** مشخصهٔ where بدون وابستگی به Sequelize — برای unit test و wiring لاگین. */
export type ExternalPersonWhereSpec =
  | { natcode: string }
  | { natcode: string; natnameEq: 'ir' }
  | { natcode: string; natnameNe: 'ir' };

/**
 * `iranian === null` → فقط natcode (providerهایی مثل soha بدون پرچم).
 * وگرنه فیلتر natname برای جلوگیری از swap ایرانی/اتباع.
 */
export function personWhereSpecForExternalLogin(
  natcode: string,
  iranian: boolean | null,
): ExternalPersonWhereSpec {
  if (iranian === null) return { natcode };
  const filter = natnameFilterForIranian(iranian);
  return filter.kind === 'eq'
    ? { natcode, natnameEq: filter.value }
    : { natcode, natnameNe: filter.value };
}

export type ExternalLoginSessionAction = 'establish' | 'keep' | 'replace';

/**
 * ورود my.medu وقتی نشست از قبل وجود دارد.
 * همان شخص و بدون ورود نمایشی: نشست را عوض نکن.
 * شخص دیگر، یا ورود نمایشی فعال: نشست قبلی پاک و شخص تازه نوشته شود.
 * کدِ قبلاً مصرف‌شده این تابع را نمی‌بیند؛ قفل کد قبل از آن جواب می‌دهد.
 */
export function decideExternalLoginSessionAction(input: {
  existingUserId?: string | null;
  incomingPersonId?: string | null;
  impersonationActive?: boolean;
}): ExternalLoginSessionAction {
  const existing = String(input.existingUserId ?? '').trim();
  const incoming = String(input.incomingPersonId ?? '').trim();
  if (!existing) return 'establish';
  if (!incoming || input.impersonationActive || existing !== incoming) return 'replace';
  return 'keep';
}

export function extractUserInfoResultCode(info: ExternalUserInfo): number | null {
  const raw = findValueByKey(info, ['resultCode', 'resultcode']);
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function maskCodePrefix(code: string): string {
  const trimmed = String(code ?? '').trim();
  if (trimmed.length <= 8) return '***';
  return `${trimmed.slice(0, 8)}…`;
}

export function externalSsoCodeLockKey(provider: string, code: string): string {
  return `external-sso:lock:${provider}:${code}`;
}

export function externalSsoCodeDoneKey(provider: string, code: string): string {
  return `external-sso:done:${provider}:${code}`;
}

export function buildExternalSsoDoneOk(returnTo: string): string {
  return `${DONE_OK_PREFIX}${returnTo}`;
}

export function parseExternalSsoDoneValue(
  raw: string | null | undefined,
): { status: 'ok'; returnTo: string } | { status: 'fail' } | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (value === DONE_FAIL_MARKER) return { status: 'fail' };
  if (value.startsWith(DONE_OK_PREFIX)) {
    const returnTo = value.slice(DONE_OK_PREFIX.length).trim();
    if (returnTo.startsWith('/') && !returnTo.startsWith('//')) {
      return { status: 'ok', returnTo };
    }
  }
  return null;
}

export function externalSsoRestartUrl(origin: string, provider: string, returnTo: string): string {
  const base = `${origin.replace(/\/+$/, '')}/api/v1/sso/external/${encodeURIComponent(provider)}/start`;
  const url = new URL(base);
  url.searchParams.set('returnTo', returnTo);
  return url.toString();
}

export function truncateForLog(text: string, max = 400): string {
  const s = text.replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

export function externalSsoLogUserInfoFailuresEnabled(): boolean {
  const raw = String(process.env.EXTERNAL_SSO_LOG_USERINFO_FAILURES ?? '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes';
}

export function summarizeUserInfoFailure(info: ExternalUserInfo): {
  resultCode: number | null;
  snippet: string;
} {
  const resultCode = extractUserInfoResultCode(info);
  let snippet = '';
  try {
    snippet = truncateForLog(JSON.stringify(info));
  } catch {
    snippet = '[unserializable]';
  }
  return { resultCode, snippet };
}

export async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
