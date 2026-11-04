import { listPublicExternalSsoProviders } from './externalSsoRegistry';

export const PASSWORD_LOGIN_DISABLED_MESSAGE_FA =
  'برای ورود به سامانه از my.medu.ir اقدام نمایید.';

function parseEnvToggle(raw: unknown): boolean | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'false' || s === '0' || s === 'no') return false;
  if (s === 'true' || s === '1' || s === 'yes') return true;
  return null;
}

/** آیا POST /api/v1/sso/login (موبایل+رمز) مجاز است؟ */
export function isPasswordLoginEnabled(): boolean {
  const explicit = parseEnvToggle(process.env.SSO_PASSWORD_LOGIN_ENABLED);
  if (explicit != null) return explicit;
  // پیش‌فرض امن: production بسته، development باز
  return process.env.NODE_ENV !== 'production';
}

export type PublicAuthConfig = {
  passwordLoginEnabled: boolean;
  passwordLoginDisabledMessageFa: string;
  externalProviders: ReturnType<typeof listPublicExternalSsoProviders>;
};

export function buildPublicAuthConfig(): PublicAuthConfig {
  const passwordLoginEnabled = isPasswordLoginEnabled();
  return {
    passwordLoginEnabled,
    passwordLoginDisabledMessageFa: PASSWORD_LOGIN_DISABLED_MESSAGE_FA,
    externalProviders: listPublicExternalSsoProviders(),
  };
}
