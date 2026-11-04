/** حذف فوری ردیف از state جدول ریست — قبل از reload سرور */
export function removeRowFromHqResetList<
  TData extends {
    pagination?: { total?: number; totalPages?: number; limit?: number };
  },
>(
  prev: TData | null,
  listKey: keyof TData,
  idKey: string,
  id: string,
): TData | null {
  if (!prev) return prev;
  const rows = prev[listKey];
  if (!Array.isArray(rows)) return prev;
  const nextRows = rows.filter((row) => String((row as Record<string, unknown>)[idKey] ?? '') !== id);
  if (nextRows.length === rows.length) return prev;
  const limit = Number(prev.pagination?.limit ?? 50) || 50;
  const total = Math.max(0, Number(prev.pagination?.total ?? rows.length) - 1);
  const totalPages = limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1;
  return {
    ...prev,
    [listKey]: nextRows,
    pagination: prev.pagination
      ? {
          ...prev.pagination,
          total,
          totalPages,
        }
      : prev.pagination,
  };
}
