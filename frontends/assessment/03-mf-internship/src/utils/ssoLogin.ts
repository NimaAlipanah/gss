import { INTERNSHIP_DASHBOARD_PATH, MY_MEDU_SSO_START_PATH } from '../api/config';

type ExternalProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

export function resolveReturnToPath(returnUrl: string, fallback = INTERNSHIP_DASHBOARD_PATH): string {
  const raw = String(returnUrl ?? '').trim() || fallback;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    return `${u.pathname}${u.search}${u.hash}` || fallback;
  } catch {
    return fallback;
  }
}

export function externalStartUrl(provider: ExternalProvider, returnUrl: string): string {
  const returnTo = resolveReturnToPath(returnUrl);
  const q = new URLSearchParams({ returnTo });
  return `${provider.startPath}?${q.toString()}`;
}

/** لینک مستقیم برای دکمه «کارورزی» در my.medu.ir (my.medu هنگام redirect پارامتر token/code را اضافه می‌کند) */
export function myMeduInternshipEntryUrl(origin?: string): string {
  const base = String(origin ?? (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');
  const q = new URLSearchParams({ returnTo: INTERNSHIP_DASHBOARD_PATH });
  return `${base}${MY_MEDU_SSO_START_PATH}?${q.toString()}`;
}
