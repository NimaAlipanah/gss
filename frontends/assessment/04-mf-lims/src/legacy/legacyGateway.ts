/**
 * پروتوتایپ همچنان `/api/...` صدا می‌زند.
 * این پل همان مسیر را به پیشوند Gateway می‌برد، بدون تغییر صفحه‌ها.
 *
 * استثناها (پیشوند نمی‌گیرند):
 * - `/api/v1/sso/...` — سرویس SSO روی Gateway است، نه legal-inquiry.
 * - `/api/v1/...` — مسیرهای از پیش کامل‌شده دوباره پیشوند نمی‌گیرند.
 *
 * Cookie session (`_lsr`): برای مسیرهای `/api/...` همیشه `credentials: "include"`
 * تا سشن Gateway بدون Bearer جعلی به سرویس برسد (جایگزین forkهای RED در middleware).
 */
const GATEWAY_PREFIX = "/api/v1/legal-inquiry";

export function toGatewayPath(path: string): string {
  if (!path.startsWith("/api/") && path !== "/api") return path;
  if (path.startsWith("/api/v1/")) return path;
  return `${GATEWAY_PREFIX}${path.slice(4)}`;
}

/** برای تست و استفاده‌ی داخلی — کوکی سشن روی مسیرهای API. */
export function withApiCredentials(path: string, init?: RequestInit): RequestInit | undefined {
  if (!path.startsWith("/api/") && path !== "/api") return init;
  if (init?.credentials) return init;
  return { ...init, credentials: "include" };
}

export function installLegacyGateway(): void {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string") {
      const path = toGatewayPath(input);
      return original(path, withApiCredentials(path, init));
    }
    if (input instanceof URL) {
      const path = toGatewayPath(input.pathname + input.search);
      const url = path.startsWith("http") ? path : `${input.origin}${path}`;
      return original(url, withApiCredentials(path, init));
    }
    return original(input, init);
  };
}
