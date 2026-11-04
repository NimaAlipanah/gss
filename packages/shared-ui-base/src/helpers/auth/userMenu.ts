
/** برچسب کوتاه برای نوتیشن نقش IAM (شاخهٔ آخر قبل از @). */
export function formatRoleLabel(roleNotation: string): string {
    const r = String(roleNotation || '');
    const at = r.indexOf('@');
    const branch = at === -1 ? r : r.slice(0, at);
    const parts = branch.split('.');
    const leaf = parts[parts.length - 1] || branch;
    return leaf.trim() || r;
  }
  