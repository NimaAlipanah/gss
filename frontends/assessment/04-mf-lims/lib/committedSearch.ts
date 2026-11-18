/**
 * جستجوی لیست: تایپ فقط draft است؛ Query فقط با submit/اعمال.
 * اگر مقدار اعمالی عوض نشود، reload اجباری تا Network خالی نماند.
 */
export function applyCommittedSearch(opts: {
  input: string;
  applied: string;
  setApplied: (q: string) => void;
  reload?: () => void | Promise<void>;
  setPage?: (page: number) => void;
}): void {
  const next = opts.input.trim();
  opts.setPage?.(1);
  if (next === opts.applied) void opts.reload?.();
  else opts.setApplied(next);
}
