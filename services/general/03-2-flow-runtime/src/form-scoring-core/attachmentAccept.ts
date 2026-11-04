/**
 * تطبیق فایل با رشتهٔ `accept` شبیه HTML (پسوند با نقطه، mime کامل، یا mime با /*).
 */

export function matchesAttachmentAccept(
  mimeType: string,
  fileName: string,
  accept: string,
): boolean {
  const rules = accept
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (rules.length === 0) return true;

  const mime = (mimeType || '').toLowerCase().trim();
  const dot = fileName.lastIndexOf('.');
  const ext = dot >= 0 ? fileName.slice(dot + 1).toLowerCase().trim() : '';

  for (const r of rules) {
    const token = r.toLowerCase();
    if (token === '*/*') return true;
    if (token.startsWith('.')) {
      if (ext === token.slice(1)) return true;
      continue;
    }
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -2);
      if (mime.startsWith(`${prefix}/`)) return true;
      continue;
    }
    if (mime === token) return true;
  }
  return false;
}
