export type PublicExternalSsoProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

function csv(value: unknown): string[] {
  return String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeProvider(provider: unknown): string {
  return String(provider ?? '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function providerEnvPart(provider: string): string {
  return provider.toUpperCase().replace(/-/g, '_');
}

function env(provider: string, key: string): string {
  const generic = process.env[`EXTERNAL_SSO_${providerEnvPart(provider)}_${key}`];
  if (generic != null && String(generic).trim() !== '') return String(generic);

  if (provider === 'my-medu') {
    const legacy = process.env[`MY_MEDU_${key}`];
    if (legacy != null && String(legacy).trim() !== '') return String(legacy);
  }
  return '';
}

function isProviderAllowed(provider: string): boolean {
  const configured = csv(process.env.EXTERNAL_SSO_PROVIDERS);
  if (configured.length > 0) return configured.map(normalizeProvider).includes(provider);
  if (provider === 'my-medu') return true;
  return Boolean(env(provider, 'LOGIN_URL') && env(provider, 'USERINFO_URL'));
}

function providerDefaults(provider: string): { loginUrl: string; userInfoUrl: string } {
  if (provider === 'my-medu') {
    return {
      loginUrl: 'https://my1.medu.ir/api/sso/LoginSSO',
      userInfoUrl: 'https://my1.medu.ir/api/sso/UserInfo',
    };
  }
  return { loginUrl: '', userInfoUrl: '' };
}

function displayNameFor(provider: string): string {
  const fromEnv = env(provider, 'DISPLAY_NAME').trim();
  if (fromEnv) return fromEnv;
  if (provider === 'my-medu') return 'ورود با my.medu';
  return provider;
}

function isProviderConfigured(provider: string): boolean {
  if (!isProviderAllowed(provider)) return false;
  const defaults = providerDefaults(provider);
  const loginUrl = env(provider, 'LOGIN_URL').trim() || defaults.loginUrl;
  const userInfoUrl = env(provider, 'USERINFO_URL').trim() || defaults.userInfoUrl;
  return Boolean(loginUrl && userInfoUrl);
}

/** providerهای SSO بیرونی که برای UI و auth-config قابل نمایش‌اند. */
export function listPublicExternalSsoProviders(): PublicExternalSsoProvider[] {
  const configured = csv(process.env.EXTERNAL_SSO_PROVIDERS).map(normalizeProvider).filter(Boolean);
  const candidates = configured.length > 0 ? configured : ['my-medu'];

  const seen = new Set<string>();
  const out: PublicExternalSsoProvider[] = [];

  for (const provider of candidates) {
    if (!provider || seen.has(provider) || !isProviderConfigured(provider)) continue;
    seen.add(provider);
    out.push({
      id: provider,
      displayName: displayNameFor(provider),
      startPath: `/api/v1/sso/external/${encodeURIComponent(provider)}/start`,
    });
  }

  return out;
}
