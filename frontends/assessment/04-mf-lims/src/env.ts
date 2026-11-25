export const env = {
  APP_NAME: "legal-inquiry",
  APP_BASENAME: "/legal-inquiry",
  API_SSO: "/api/v1/sso",
  /** هم‌مسیر کارورزی / Shell — پاک کردن کوکی `_lsr`. */
  AUTH_LOGOUT_URL: "/api/v1/sso/logout",
  /** مقصد لاگین — در dev به‌صورت پیش‌فرض پنجرهٔ خدمات (Shell)؛ قابل override با VITE_SHELL_ORIGIN */
  SHELL_ORIGIN:
    import.meta.env.VITE_SHELL_ORIGIN ||
    (import.meta.env.DEV ? "http://localhost:5173" : window.location.origin),
  /** ورود/سوییچ آزمایشی فقط در DEV — خاموش با VITE_MOCK_LOGIN=0. Prod همیشه false. */
  MOCK_LOGIN_ENABLED: import.meta.env.DEV && import.meta.env.VITE_MOCK_LOGIN !== "0",
  /**
   * Seed استاتیک FAQ فقط با پرچم صریح — هرگز پیش‌فرض استک یکپارچه.
   * روی 401/شبکه بدون این پرچم، UI خطا می‌دهد (نه محتوای جعلی published).
   */
  FAQ_DEMO_SEED: import.meta.env.DEV && import.meta.env.VITE_FAQ_DEMO_SEED === "1",
};

/** مسیر بازگشت پس از لاگین — مستقیم پنل؛ صفحهٔ انتخاب نقش فقط با URL صریح `/legal-inquiry/`. */
export function currentReturnUrl(): string {
  if (typeof window === "undefined") return "/legal-inquiry/dashboard";
  return `${window.location.origin}/legal-inquiry/dashboard`;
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
