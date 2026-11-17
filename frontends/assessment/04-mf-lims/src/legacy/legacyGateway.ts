/**
 * پروتوتایپ همچنان `/api/...` صدا می‌زند.
 * این پل همان مسیر را به پیشوند Gateway می‌برد، بدون تغییر صفحه‌ها.
 *
 * استثناها (پیشوند نمی‌گیرند):
 * - `/api/v1/sso/...` — سرویس SSO روی Gateway است، نه legal-inquiry.
 * - `/api/v1/...` — مسیرهای از پیش کامل‌شده دوباره پیشوند نمی‌گیرند.
 */
const GATEWAY_PREFIX = "/api/v1/legal-inquiry";

export function toGatewayPath(path: string): string {
  if (!path.startsWith("/api/") && path !== "/api") return path;
  if (path.startsWith("/api/v1/")) return path;
  return `${GATEWAY_PREFIX}${path.slice(4)}`;
}

export function installLegacyGateway(): void {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string") return original(toGatewayPath(input), init);
    return original(input, init);
  };
}
