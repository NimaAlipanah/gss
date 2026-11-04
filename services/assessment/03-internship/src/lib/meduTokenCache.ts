import { getMeduSidaConfig } from '../integrations/meduSida/config.js';
import { resolveMeduUpstreamPath } from '../integrations/meduUpstream.js';
import {
  getRedisClient,
  isRedisConfigured,
  meduTokenLockRedisKey,
  meduTokenRedisKey,
} from './redis.js';

type TokenState = {
  token: string;
  expiresAtMs: number;
};

const LOCK_TTL_SEC = 45;
const LOCK_WAIT_MS = 100;
const LOCK_WAIT_MAX_ATTEMPTS = 300;

let memoryCached: TokenState | null = null;
let memoryInflight: Promise<string> | null = null;

function env(primary: string, fallback?: string): string {
  const v = String(process.env[primary] ?? '').trim();
  if (v) return v;
  return fallback ? String(process.env[fallback] ?? '').trim() : '';
}

function messengerConfig(): { baseUrl: string; username: string; password: string; tokenRefreshSkewMs: number; requestTimeoutMs: number } {
  const baseUrl = (
    env('INTERNSHIP_BALE_MESSENGER_BASE_URL', 'PREREG_BALE_MESSENGER_BASE_URL') ||
    env('INTERNSHIP_MEDU_SERVICES_BASE_URL', 'PREREG_MEDU_SERVICES_BASE_URL') ||
    getMeduSidaConfig().baseUrl
  ).replace(/\/+$/, '');
  const username = env('INTERNSHIP_BALE_MESSENGER_USERNAME', 'PREREG_BALE_MESSENGER_USERNAME') ||
    env('PREREG_MEDU_SERVICES_USERNAME');
  const password = env('INTERNSHIP_BALE_MESSENGER_PASSWORD', 'PREREG_BALE_MESSENGER_PASSWORD') ||
    env('PREREG_MEDU_SERVICES_PASSWORD');
  const tokenRefreshSkewMs =
    parseInt(env('PREREG_MEDU_TOKEN_REFRESH_SKEW_MS') || '60000', 10) || 60000;
  const requestTimeoutMs =
    parseInt(env('INTERNSHIP_BALE_MESSENGER_TIMEOUT_MS', 'PREREG_BALE_MESSENGER_TIMEOUT_MS') || '15000', 10) ||
    15000;
  return { baseUrl, username, password, tokenRefreshSkewMs, requestTimeoutMs };
}

function parseExpirationMs(raw: unknown): number {
  const s = String(raw ?? '').trim();
  if (!s) return Date.now() + 23 * 60 * 60 * 1000;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : Date.now() + 23 * 60 * 60 * 1000;
}

function isTokenValid(state: TokenState | null | undefined, skewMs: number, now = Date.now()): boolean {
  return Boolean(state?.token && state.expiresAtMs - skewMs > now);
}

function ttlSeconds(expiresAtMs: number, skewMs: number): number {
  const sec = Math.floor((expiresAtMs - skewMs - Date.now()) / 1000);
  return Math.max(60, sec);
}

function parseTokenState(raw: string | null): TokenState | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as { token?: unknown; expiresAtMs?: unknown };
    const token = String(j.token ?? '').trim();
    const expiresAtMs = Number(j.expiresAtMs);
    if (!token || !Number.isFinite(expiresAtMs)) return null;
    return { token, expiresAtMs };
  } catch {
    return null;
  }
}

function extractToken(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  if (!raw || typeof raw !== 'object') return '';
  const obj = raw as Record<string, unknown>;
  for (const key of ['Token', 'token', 'access_token', 'accessToken', 'data']) {
    const v = obj[key];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (v && typeof v === 'object') {
      const nested = extractToken(v);
      if (nested) return nested;
    }
  }
  return '';
}

async function readRedisToken(cfg: ReturnType<typeof messengerConfig>): Promise<TokenState | null> {
  const raw = await getRedisClient().get(meduTokenRedisKey(cfg.baseUrl, cfg.username));
  return parseTokenState(raw);
}

async function writeRedisToken(cfg: ReturnType<typeof messengerConfig>, state: TokenState): Promise<void> {
  const key = meduTokenRedisKey(cfg.baseUrl, cfg.username);
  const ttl = ttlSeconds(state.expiresAtMs, cfg.tokenRefreshSkewMs);
  await getRedisClient().set(key, JSON.stringify(state), 'EX', ttl);
}

async function fetchNewToken(cfg: ReturnType<typeof messengerConfig>): Promise<TokenState> {
  if (!cfg.baseUrl || !cfg.username || !cfg.password) {
    throw new Error('پیکربندی messenger/medu برای دریافت توکن کامل نیست');
  }

  const form = new FormData();
  form.append('username', cfg.username);
  form.append('password', cfg.password);

  const cookie = env('INTERNSHIP_BALE_MESSENGER_COOKIE', 'PREREG_BALE_MESSENGER_COOKIE');
  const headers: Record<string, string> = {};
  if (cookie) headers.Cookie = cookie;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), cfg.requestTimeoutMs);
  try {
    const res = await fetch(
      `${cfg.baseUrl}${resolveMeduUpstreamPath('/services/user/login/GetToken', cfg.baseUrl)}`,
      { method: 'POST', headers, body: form, signal: ac.signal },
    );
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Bale token request failed with HTTP ${res.status}`);
    }
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      /* plain text token */
    }
    const token = extractToken(parsed);
    if (!token) throw new Error('Bale token response did not contain a token');
    const obj = typeof parsed === 'object' && parsed ? (parsed as Record<string, unknown>) : {};
    return {
      token,
      expiresAtMs: parseExpirationMs(obj.ExpirationDate ?? obj.expirationDate),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function refreshAndStoreToken(cfg: ReturnType<typeof messengerConfig>): Promise<string> {
  const state = await fetchNewToken(cfg);
  memoryCached = state;
  if (isRedisConfigured()) {
    try {
      await writeRedisToken(cfg, state);
    } catch (e) {
      console.warn('[internship-medu-token] Redis write failed:', (e as Error).message);
    }
  }
  return state.token;
}

async function getTokenFromRedis(cfg: ReturnType<typeof messengerConfig>): Promise<string> {
  const skew = cfg.tokenRefreshSkewMs;
  const now = Date.now();
  const redis = getRedisClient();
  const lockKey = meduTokenLockRedisKey(cfg.baseUrl, cfg.username);

  const cached = await readRedisToken(cfg);
  if (isTokenValid(cached, skew, now)) {
    memoryCached = cached!;
    return cached!.token;
  }

  const acquired = await redis.set(lockKey, '1', 'EX', LOCK_TTL_SEC, 'NX');
  if (acquired === 'OK') {
    try {
      const again = await readRedisToken(cfg);
      if (isTokenValid(again, skew, now)) {
        memoryCached = again!;
        return again!.token;
      }
      return await refreshAndStoreToken(cfg);
    } finally {
      await redis.del(lockKey).catch(() => {});
    }
  }

  for (let i = 0; i < LOCK_WAIT_MAX_ATTEMPTS; i += 1) {
    await new Promise((r) => setTimeout(r, LOCK_WAIT_MS));
    const waited = await readRedisToken(cfg);
    if (isTokenValid(waited, skew)) {
      memoryCached = waited!;
      return waited!.token;
    }
  }

  throw new Error('دریافت توکن messenger از Redis (پس از انتظار برای قفل) ناموفق بود');
}

async function getTokenFromMemory(cfg: ReturnType<typeof messengerConfig>): Promise<string> {
  const skew = cfg.tokenRefreshSkewMs;
  const now = Date.now();
  if (isTokenValid(memoryCached, skew, now)) {
    return memoryCached!.token;
  }
  if (!memoryInflight) {
    memoryInflight = refreshAndStoreToken(cfg).finally(() => {
      memoryInflight = null;
    });
  }
  return memoryInflight;
}

/** توکن medu/Bale — Redis مشترک با pre-reg (همان upstream) */
export async function getMeduMessengerToken(): Promise<string> {
  const staticToken = env('INTERNSHIP_BALE_MESSENGER_TOKEN', 'PREREG_BALE_MESSENGER_TOKEN');
  if (staticToken) return staticToken;

  const cfg = messengerConfig();
  if (!cfg.baseUrl || !cfg.username || !cfg.password) return '';

  if (isRedisConfigured()) {
    return getTokenFromRedis(cfg);
  }
  return getTokenFromMemory(cfg);
}

export async function invalidateMeduMessengerToken(): Promise<void> {
  memoryCached = null;
  const cfg = messengerConfig();
  if (!isRedisConfigured() || !cfg.username) return;
  try {
    await getRedisClient().del(meduTokenRedisKey(cfg.baseUrl, cfg.username));
  } catch (e) {
    console.warn('[internship-medu-token] Redis invalidate failed:', (e as Error).message);
  }
}
