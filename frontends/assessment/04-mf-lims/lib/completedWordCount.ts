/** تعداد کلمه‌های تمام‌شده؛ کلمهٔ ناتمام آخر شمرده نمی‌شود. */
export function completedWordCount(text: string): number {
  const parts = text.trim().split(/[\s\u200c]+/).filter(Boolean);
  if (parts.length === 0) return 0;
  if (/[\s\u200c،؛.!؟:]$/.test(text)) return parts.length;
  return parts.length - 1;
}
