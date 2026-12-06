import { MY_MEDU_PUBLIC_URL } from "@integrated-systems/shared-ui";

export const env = {
  APP_NAME: "kms",
  APP_BASENAME: "/kms",
  API_SSO: "/api/v1/sso",
  SECTIONS_FILTER_DISABLED: false,
  SHELL_ORIGIN:
    import.meta.env.VITE_SHELL_ORIGIN ||
    (import.meta.env.DEV ? "http://localhost:5173" : typeof window !== "undefined" ? window.location.origin : ""),
};

/**
 * ورود KMS → my.medu (حتی در DEV).
 * LoginRequiredPage با تشخیص my.medu.ir صفحهٔ MeduPortal را نشان می‌دهد؛
 * returnUrl برای بازگشت به /kms/ بعد از SSO نگه داشته می‌شود.
 */
export function loginHref(): string {
  const returnUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${env.APP_BASENAME}/`
      : `http://localhost:5173${env.APP_BASENAME}/`;
  const url = new URL(MY_MEDU_PUBLIC_URL);
  url.searchParams.set("returnUrl", returnUrl);
  return url.href;
}
