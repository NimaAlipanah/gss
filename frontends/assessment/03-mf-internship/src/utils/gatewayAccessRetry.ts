/** پیام 403 گیت‌وی وقتی نقش session با قانون api_access_rules جور نیست */
export function isGatewayAccessDeniedMessage(message: unknown): boolean {
  const m = String(message ?? '').trim();
  return (
    m.includes('شما دسترسی به این مسیر را ندارید') ||
    m.includes('دسترسی به این مسیر مجاز نیست')
  );
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_DELAY_MS = 350;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * پس از 403 دسترسی گیت‌وی (اغلب race cold-start): سشن را از SSO تازه می‌کند و تا ۳ بار تکرار می‌کند.
 */
export async function withGatewayAccessRetry<T>(
  operation: () => Promise<T>,
  refreshSession: () => Promise<void>,
  options?: { maxAttempts?: number; retryDelayMs?: number },
): Promise<T> {
  const maxAttempts = Math.max(1, options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const retryDelayMs = options?.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      if (!isGatewayAccessDeniedMessage(err instanceof Error ? err.message : err)) {
        throw err;
      }
      if (attempt >= maxAttempts) break;
      await refreshSession();
      await sleepMs(retryDelayMs);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr ?? 'access denied'));
}
