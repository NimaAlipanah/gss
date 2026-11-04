export const MY_MEDU_PUBLIC_URL = 'https://my.medu.ir';

export type PublicExternalSsoProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

export type PublicAuthConfig = {
  passwordLoginEnabled: boolean;
  passwordLoginDisabledMessageFa: string;
  externalProviders: PublicExternalSsoProvider[];
};

export function resolveReturnToPath(returnUrl: string, fallback = '/'): string {
  const raw = String(returnUrl ?? '').trim() || fallback;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    return `${u.pathname}${u.search}${u.hash}` || fallback;
  } catch {
    return fallback;
  }
}

export function externalSsoStartUrl(provider: PublicExternalSsoProvider, returnUrl: string, fallback = '/'): string {
  const returnTo = resolveReturnToPath(returnUrl, fallback);
  const q = new URLSearchParams({ returnTo });
  return `${provider.startPath}?${q.toString()}`;
}

export function pickMyMeduProvider(providers: PublicExternalSsoProvider[]): PublicExternalSsoProvider | null {
  return providers.find((p) => p.id === 'my-medu') ?? providers[0] ?? null;
}

/** UI فرم موبایل+رمز فقط در development — در production هرگز نمایش داده نمی‌شود. */
export function shouldShowPasswordLoginUi(passwordLoginEnabled?: boolean): boolean {
  if (import.meta.env.PROD) return false;
  return passwordLoginEnabled !== false;
}

export function defaultAuthConfigFallback(): PublicAuthConfig {
  return {
    passwordLoginEnabled: !import.meta.env.PROD,
    passwordLoginDisabledMessageFa: 'برای ورود به سامانه از my.medu.ir اقدام نمایید.',
    externalProviders: [],
  };
}
