/** یک GET هم‌زمان برای یک key — جلوگیری از دوبل‌فچ StrictMode remount. */
const inflight = new Map<string, Promise<unknown>>();

export function shareInflightGet<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const pending = run().finally(() => {
    if (inflight.get(key) === pending) inflight.delete(key);
  });
  inflight.set(key, pending);
  return pending;
}

export function bustInflightGet(key: string): void {
  inflight.delete(key);
}
