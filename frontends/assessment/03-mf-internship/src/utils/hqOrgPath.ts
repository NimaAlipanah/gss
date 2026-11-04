/** تطبیق مسیر سازمانی medu: بخش‌ها با حرف O جدا می‌شوند (مثل IR2O2O8O12). */

export function orgPathKey(path: string | null | undefined): string {
  return String(path ?? '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

export function looksLikeOrgPath(path: string | null | undefined): boolean {
  return /^IR2O2/i.test(orgPathKey(path));
}

export function isOrgPathEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = orgPathKey(a);
  const y = orgPathKey(b);
  return Boolean(x) && x === y;
}

/** فرزند همان واحد است یا زیرمجموعهٔ واقعی آن (نه پیشوند تصادفی مثل IR2O2O8 و IR2O2O81). */
export function isOrgDescendant(child: string | null | undefined, parent: string | null | undefined): boolean {
  const c = orgPathKey(child);
  const p = orgPathKey(parent);
  if (!c || !p) return false;
  if (c === p) return true;
  return c.startsWith(`${p}O`);
}

export function longestOrgAncestor<T>(
  rows: T[],
  childPath: string | null | undefined,
  pathOf: (row: T) => string | null | undefined,
): T | undefined {
  const child = orgPathKey(childPath);
  if (!child) return undefined;
  const matches = rows.filter((row) => isOrgDescendant(child, pathOf(row)));
  matches.sort((a, b) => orgPathKey(pathOf(b)).length - orgPathKey(pathOf(a)).length);
  return matches[0];
}

export function faSort(a: string, b: string): number {
  return a.localeCompare(b, 'fa');
}
