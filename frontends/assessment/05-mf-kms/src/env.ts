export const env = {
  APP_NAME: "kms",
  APP_BASENAME: "/kms",
  API_SSO: "/api/v1/sso",
  SECTIONS_FILTER_DISABLED: false,
  SHELL_ORIGIN:
    import.meta.env.VITE_SHELL_ORIGIN ||
    (typeof window !== "undefined" ? window.location.origin : ""),
};

/**
 * آدرس صفحهٔ ورود محلی SSO (شماره تلفن + رمز عبور) با returnUrl بازگشت به /kms/.
 */
export function loginHref(): string {
  const configured = (import.meta.env.VITE_SSO_LOGIN_URL as string | undefined)?.trim();
  if (typeof window === "undefined") {
    return `${configured || "/login/"}?returnUrl=${encodeURIComponent(`${env.APP_BASENAME}/`)}`;
  }
  const returnUrl = `${window.location.origin}${env.APP_BASENAME}/`;
  const devOrigin = `${window.location.protocol}//${window.location.hostname}:5176`;
  const baseLogin = configured || (import.meta.env.DEV ? `${devOrigin}/login/` : `${window.location.origin}/login/`);
  const url = new URL(baseLogin, window.location.origin);
  url.searchParams.set("returnUrl", returnUrl);
  return url.href;
}
