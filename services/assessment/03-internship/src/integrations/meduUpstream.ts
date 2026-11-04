function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** اتصال مستقیم به upstream (مثلاً http://192.168.100.30:5800) بدون پیشوند nginx `/services`. */
export function meduDirectUpstreamEnabled(baseUrl?: string): boolean {
  const flag = str(process.env.INTERNSHIP_MEDU_DIRECT_UPSTREAM || process.env.PREREG_MEDU_DIRECT_UPSTREAM).toLowerCase();
  if (flag === '1' || flag === 'true' || flag === 'yes') return true;
  if (flag === '0' || flag === 'false' || flag === 'no') return false;

  const u = (baseUrl ?? str(process.env.INTERNSHIP_MEDU_SERVICES_BASE_URL || process.env.PREREG_MEDU_SERVICES_BASE_URL)).replace(
    /\/+$/,
    '',
  );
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

/**
 * مسیرهای کد با پیشوند `/services/...` برای URL عمومی (nginx) است.
 * اتصال مستقیم به :5800 باید همان مسیر بدون `/services` را بزند.
 */
export function resolveMeduUpstreamPath(path: string, baseUrl?: string): string {
  if (!meduDirectUpstreamEnabled(baseUrl)) {
    return path.startsWith('/') ? path : `/${path}`;
  }
  const p = path.startsWith('/') ? path : `/${path}`;
  if (p === '/services') return '/';
  if (p.startsWith('/services/')) return p.slice('/services'.length) || '/';
  return p;
}
