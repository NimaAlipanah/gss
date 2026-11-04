/** بخش قبل از `@` در نوتیشن IAM — برای تطبیق با `allowed_roles` اسپک که اغلب بدون مسیر سازمان است. */
export function roleBranchNotation(notation: string): string {
  const s = String(notation ?? '').trim();
  if (!s) return '';
  const at = s.indexOf('@');
  return at >= 0 ? s.slice(0, at).trim() : s;
}

/**
 * اگر `anyOfRoles` خالی/undefined باشد، محدودیتی نیست.
 * تطبیق: نوتیشن کامل یا همان branch قبل از `@` (مثلاً `roles.student@IR2O2…` با `roles.student`).
 */
export function matchAnyOfRoles(userRoles: string[] | undefined, anyOfRoles: string[] | undefined): boolean {
  if (!anyOfRoles?.length) return true;
  if (!userRoles?.length) return false;
  const userBranches = new Set(
    userRoles.map((r) => roleBranchNotation(r)).filter((b) => b.length > 0),
  );
  return anyOfRoles.some((allowed) => {
    const branch = roleBranchNotation(String(allowed ?? ''));
    return branch.length > 0 && userBranches.has(branch);
  });
}
