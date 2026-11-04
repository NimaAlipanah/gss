/**
 * ورودی spec برای اتصال سرویس: تک آبجکت یا آرایه → همیشه آرایه (canonical داخلی).
 */
export function normalizeServiceRefs<T extends Record<string, unknown>>(
  input: T | T[] | null | undefined,
): T[] {
  if (input == null) return [];
  const raw = Array.isArray(input) ? input : [input];
  return raw.filter((x): x is T => x != null && typeof x === 'object' && !Array.isArray(x)) as T[];
}
