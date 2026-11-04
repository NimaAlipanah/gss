/**
 * پیکربندی فراخوانی وب‌سرویس‌های سیدا از همان دامنهٔ پیش‌ثبت‌نام (لوکال/پروداکشن).
 * متغیرهای env همان PREREG_MEDU_* برای یکپارچگی با dev:stack است.
 */
function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type MeduSidaConfig = {
  baseUrl: string;
  requestTimeoutMs: number;
};

export type SidaCapacityMode = 'live' | 'mock';

/** mock = بدون فراخوانی سیدا؛ از نمونهٔ capacityList سیدا (برای dev:stack) */
export function getSidaCapacityMode(): SidaCapacityMode {
  const raw = str(
    process.env.INTERNSHIP_SIDA_CAPACITY_MODE || process.env.PREREG_MEDU_SERVICES_MODE,
  ).toLowerCase();
  return raw === 'live' ? 'live' : 'mock';
}

export function schoolCapacityDevFallbackEnabled(): boolean {
  const flag = str(process.env.INTERNSHIP_SCHOOL_CAPACITY_DEV_FALLBACK).toLowerCase();
  if (flag === '0' || flag === 'false' || flag === 'no') return false;
  if (flag === '1' || flag === 'true' || flag === 'yes') return true;
  return str(process.env.NODE_ENV).toLowerCase() !== 'production';
}

export function getMeduSidaConfig(): MeduSidaConfig {
  const baseUrl =
    str(process.env.INTERNSHIP_SIDA_SERVICES_BASE_URL) ||
    str(process.env.PREREG_MEDU_SERVICES_BASE_URL) ||
    'https://preregistration.test.medu.ir';
  return {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    requestTimeoutMs: parseInt(process.env.PREREG_MEDU_REQUEST_TIMEOUT_MS || '45000', 10) || 45000,
  };
}

/** مسیر سیدا از nginx: /services/sida/api/... — اتصال مستقیم به upstream: /api/... */
export function resolveSidaUpstreamPath(path: string, baseUrl?: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (!meduDirectUpstreamEnabled(baseUrl ?? getMeduSidaConfig().baseUrl)) {
    return p;
  }
  if (p.startsWith('/services/sida/')) {
    return p.slice('/services/sida'.length) || '/';
  }
  return resolveMeduUpstreamPath(path, baseUrl);
}

/** اتصال مستقیم به upstream (مثلاً http://192.168.100.30:5800) بدون پیشوند nginx `/services`. */
export function meduDirectUpstreamEnabled(baseUrl?: string): boolean {
  const flag = str(process.env.PREREG_MEDU_DIRECT_UPSTREAM).toLowerCase();
  if (flag === '1' || flag === 'true' || flag === 'yes') return true;
  if (flag === '0' || flag === 'false' || flag === 'no') return false;

  const u = (
    baseUrl ??
    (str(process.env.INTERNSHIP_SIDA_SERVICES_BASE_URL) ||
      str(process.env.PREREG_MEDU_SERVICES_BASE_URL))
  ).replace(/\/+$/, '');
  if (!u) return false;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== 'http:') return false;
    if (parsed.hostname.endsWith('medu.ir')) return false;
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.hostname)) return true;
    return Boolean(parsed.port);
  } catch {
    return /^https?:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?/.test(u);
  }
}

export function resolveMeduUpstreamPath(path: string, baseUrl?: string): string {
  if (!meduDirectUpstreamEnabled(baseUrl)) {
    return path.startsWith('/') ? path : `/${path}`;
  }
  const p = path.startsWith('/') ? path : `/${path}`;
  if (p === '/services') return '/';
  if (p.startsWith('/services/')) return p.slice('/services'.length) || '/';
  return p;
}
