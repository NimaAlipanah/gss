/**
 * استخراج branch IAM از نوتیشن (قبل از @).
 */
export function extractIamRoleSpec(roleNotation: string | null | undefined): string {
  const r = String(roleNotation ?? '').trim();
  if (!r) return '';
  const at = r.indexOf('@');
  return at >= 0 ? r.slice(0, at).trim() : r;
}
