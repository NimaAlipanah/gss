import type { AdvanceSearchFieldSpec, AdvanceSearchFieldType, AdvanceSearchBarSpec } from "../../../types";

/** کلید ارسال به API / state (برای دو فیلد با یک accessorKey متفاوت است) */
export function advanceSearchFieldFilterKey(
  f: Pick<AdvanceSearchFieldSpec, 'accessorKey' | 'operator'>,
): string {
  const op = f.operator;
  if (op && op !== 'eq') {
    return `${f.accessorKey}__${op}`;
  }
  return f.accessorKey;
}

export function inferAdvanceSearchFieldType(
  accessorKey: string,
  explicit?: AdvanceSearchFieldType,
): AdvanceSearchFieldType {
  if (explicit) return explicit;
  if (/_at$/i.test(accessorKey)) return 'datetime';
  if (/date|_on$/i.test(accessorKey)) return 'date';
  return 'text';
}

export function emptyValues(fields: AdvanceSearchFieldSpec[]): Record<string, string> {
  const o: Record<string, string> = {};
  for (const f of fields) o[advanceSearchFieldFilterKey(f)] = '';
  return o;
}

export function parseRowDateIso(cell: unknown): string | null {
  if (cell == null) return null;
  const s = String(cell).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

/** فیلتر سمت کلاینت روی یک ردیف (با همان تایپ‌های اسپک و operator) */
export function rowMatchesAdvanceSearch(
  row: Record<string, unknown>,
  filters: Record<string, string>,
  fields: AdvanceSearchFieldSpec[],
): boolean {
  for (const f of fields) {
    const stateKey = advanceSearchFieldFilterKey(f);
    const raw = filters[stateKey]?.trim();
    if (!raw) continue;
    const t = inferAdvanceSearchFieldType(f.accessorKey, f.type);
    const op = f.operator ?? 'eq';
    const cell = row[f.accessorKey];
    if (t === 'number') {
      const want = Number(raw.replace(/,/g, ''));
      if (Number.isNaN(want)) return false;
      const got = Number(cell);
      if (Number.isNaN(got)) return false;
      if (op === 'gte' && got < want) return false;
      if (op === 'lte' && got > want) return false;
      if (op === 'gt' && got <= want) return false;
      if (op === 'lt' && got >= want) return false;
      if (op === 'eq' && got !== want) return false;
    } else if (t === 'date' || t === 'datetime') {
      const bound = raw.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(bound)) return false;
      const rowD = parseRowDateIso(cell);
      if (rowD == null) return false;
      if (op === 'gte' && rowD < bound) return false;
      if (op === 'lte' && rowD > bound) return false;
      if (op === 'gt' && rowD <= bound) return false;
      if (op === 'lt' && rowD >= bound) return false;
      if (op === 'eq' && rowD !== bound) return false;
    } else if (t === 'select') {
      if (String(cell ?? '') !== raw) return false;
    } else {
      const hay = String(cell ?? '').toLowerCase();
      if (!hay.includes(raw.toLowerCase())) return false;
    }
  }
  return true;
}

/** یک رشته: اگر در هر یک از accessorKeyهای داده‌شده باشد (substring، بدون حساسیت به حروف) */
export function rowMatchesComplexSearch(
  row: Record<string, unknown>,
  query: string,
  fieldSpecs: Pick<AdvanceSearchFieldSpec, 'accessorKey'>[],
): boolean {
  const q = query.trim();
  if (!q) return true;
  const low = q.toLowerCase();
  return fieldSpecs.some((f) => String(row[f.accessorKey] ?? '').toLowerCase().includes(low));
}

export function hasAppliedSearch(
  spec: AdvanceSearchBarSpec,
  appliedValues: Record<string, string> | undefined,
  appliedComplexQuery: string | undefined,
): boolean {
  if (spec.type === 'complex_search') {
    return Boolean(appliedComplexQuery?.trim());
  }
  if (appliedValues) {
    return Object.values(appliedValues).some((v) => String(v ?? '').trim() !== '');
  }
  return false;
}