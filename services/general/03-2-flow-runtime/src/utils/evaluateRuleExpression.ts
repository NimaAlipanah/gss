/**
 * ارزیابی امن expression یک شرط قانون روی داده‌ی context.
 * متغیرها از کلیدهای top-level آبجکت data به‌صورت آرگومان تزریق می‌شوند
 * تا expressionهایی مثل "(desktop_count + laptop_count) >= 10" کار کنند.
 */

const FORBIDDEN_PATTERNS = /\b(return|function|require|process|global|eval|__proto__|constructor)\b/;

export function evaluateRuleExpression(
  expression: string,
  data: Record<string, unknown>
): boolean {
  const trimmed = (expression || '').trim();
  if (!trimmed) return false;
  if (FORBIDDEN_PATTERNS.test(trimmed)) return false;

  const keys = Object.keys(data);
  try {
    const fn = new Function(...keys, `return !!(${trimmed})`);
    return fn(...keys.map((k) => data[k]));
  } catch {
    return false;
  }
}
