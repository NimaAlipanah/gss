export const env = {
  APP_NAME: "legal-inquiry",
  APP_BASENAME: "/legal-inquiry",
  API_SSO: "/api/v1/sso",
  /** مقصد لاگین — در dev به‌صورت پیش‌فرض پنجرهٔ خدمات (Shell)؛ قابل override با VITE_SHELL_ORIGIN */
  SHELL_ORIGIN:
    import.meta.env.VITE_SHELL_ORIGIN ||
    (import.meta.env.DEV ? "http://localhost:5173" : window.location.origin),
  /** ورود/سوییچ آزمایشی فقط در DEV — نقش از سرور با username، نه از body کلاینت. */
  MOCK_LOGIN_ENABLED: import.meta.env.DEV,
};

/** مسیر بازگشت پس از لاگین — همیشه origin جاری تا کوکی همان‌origin بماند (بدون loop). */
export function currentReturnUrl(): string {
  if (typeof window === "undefined") return "/legal-inquiry/";
  return `${window.location.origin}/legal-inquiry/`;
}

/** آدرس کامل صفحهٔ ورود SSO با returnUrl پویا. */
export function loginHref(): string {
  const base = typeof window !== "undefined" && /^https?:\/\//.test(env.SHELL_ORIGIN)
    ? env.SHELL_ORIGIN
    : window.location.origin;
  const url = new URL("/login", base);
  url.searchParams.set("returnUrl", currentReturnUrl());
  return url.href;
}
