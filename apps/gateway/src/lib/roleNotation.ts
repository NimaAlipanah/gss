/**
 * توابع تطبیق نقش و مسیر سازمان برای قوانین دسترسی API.
 * مطابق پروپوزال: نقش به صورت role_spec@organ_path و الگوهای wildcard برای مسیر.
 */

export interface ParsedRole {
  roleSpec: string;
  organPath: string | null;
  tag: string | null;
}

/**
 * استخراج بخش‌های مسیر سازمان (هر بخش: [A-Z]+[0-9a-z]+)
 * مثال: getPathV2Parts("IR2O2O3O3PO1") → ["IR2", "O2", "O3", "O3", "PO1"]
 */
export function getPathV2Parts(path: string): string[] {
  if (!path || typeof path !== 'string') return [];
  const trimmed = path.trim();
  if (!trimmed) return [];
  return trimmed.match(/[A-Z]+[0-9a-z]+/g) || [];
}

/**
 * تجزیهٔ رشتهٔ نقش به roleSpec، organPath و tag.
 * فرمت: role_spec@organ_path یا role_spec@organ_path#tag یا نقش ساده بدون @
 */
export function parseRoleNotation(entry: string): ParsedRole | null {
  if (!entry || typeof entry !== 'string') return null;
  const s = entry.trim();
  if (!s) return null;
  const hashIdx = s.indexOf('#');
  const withoutTag = hashIdx === -1 ? s : s.slice(0, hashIdx).trim();
  const tag = hashIdx >= 0 ? (s.slice(hashIdx + 1).trim() || null) : null;
  const atIdx = withoutTag.indexOf('@');
  if (atIdx === -1) {
    return { roleSpec: withoutTag, organPath: null, tag };
  }
  const roleSpec = withoutTag.slice(0, atIdx).trim();
  const organPath = withoutTag.slice(atIdx + 1).trim() || null;
  return { roleSpec, organPath, tag };
}

/**
 * تطبیق مسیر سازمان کاربر با الگوی مسیر قانون.
 * الگوها:
 * - مسیر دقیق: IR2O2O3O3PO1
 * - همهٔ زیرمجموعه‌ها: IR2O2O3*
 * - سطح مشخص: IR2O2O(5)
 */
export function organPathMatches(
  userPath: string | null,
  rulePath: string | null
): boolean {
  if (rulePath == null || rulePath === '') return true;
  if (userPath == null || userPath === '') return false;

  const userParts = getPathV2Parts(userPath);
  const ruleTrimmed = rulePath.trim();

  // الگوی سطح: IR2O2O(3) — حداقل n بخش و n بخش اول مطابق prefix
  const levelMatch = ruleTrimmed.match(/^(.+?)\((\d+)\)$/);
  if (levelMatch) {
    const prefix = levelMatch[1].trim();
    const level = parseInt(levelMatch[2], 10);
    if (Number.isNaN(level) || level < 0) return false;
    const prefixParts = getPathV2Parts(prefix);
    if (userParts.length < level) return false;
    for (let i = 0; i < prefixParts.length && i < level; i++) {
      if (userParts[i] !== prefixParts[i]) return false;
    }
    return true;
  }

  // الگوی * در انتها — پیشوند بر اساس بخش‌ها
  if (ruleTrimmed.endsWith('*')) {
    const prefix = ruleTrimmed.slice(0, -1).trim();
    const ruleParts = getPathV2Parts(prefix);
    if (ruleParts.length === 0) return true;
    if (userParts.length < ruleParts.length) return false;
    for (let i = 0; i < ruleParts.length; i++) {
      if (userParts[i] !== ruleParts[i]) return false;
    }
    return true;
  }

  // مسیر دقیق
  const ruleParts = getPathV2Parts(ruleTrimmed);
  if (userParts.length !== ruleParts.length) return false;
  return userParts.every((p, i) => p === ruleParts[i]);
}

/**
 * بررسی می‌کند آیا مسیر درخواست زیرمجموعه یا برابر مسیر نقش است (بر اساس بخش‌ها).
 * نقش‌ها از session کاربر می‌آیند؛ مسیر درخواست از header (مثلاً X-Organ-Path).
 * اگر یکی از مسیرها خالی باشد محدودیتی اعمال نمی‌شود (true).
 */
export function isRequestOrganPathUnderRolePath(
  requestOrganPath: string | null | undefined,
  roleOrganPath: string | null | undefined
): boolean {
  if (roleOrganPath == null || roleOrganPath === '') return true;
  if (requestOrganPath == null || requestOrganPath === '') return true;
  const roleParts = getPathV2Parts(roleOrganPath);
  const requestParts = getPathV2Parts(requestOrganPath);
  if (roleParts.length === 0) return true;
  if (requestParts.length < roleParts.length) return false;
  for (let i = 0; i < roleParts.length; i++) {
    if (requestParts[i] !== roleParts[i]) return false;
  }
  return true;
}

/**
 * بررسی می‌کند آیا یکی از نقش‌های کاربر با یکی از نقش‌های مجاز قانون تطبیق دارد.
 * - نقش ساده در قانون (بدون @): کاربر باید همان نقش را داشته باشد (با هر مسیر یا بدون مسیر).
 * - نقش با مسیر در قانون: تطبیق roleSpec + organPath با الگوهای wildcard.
 */
export function userRolesMatchAllowedRoles(
  userRoles: string[],
  allowedRoles: string[]
): boolean {
  return userRolesMatchAllowedRolesWithRequestPath(userRoles, allowedRoles, null);
}

/**
 * همان userRolesMatchAllowedRoles با امکان محدودیت بر اساس مسیر سازمان درخواست.
 * نقش‌های کاربر از session هستند (بدون JWT). اگر requestOrganPath ارسال شود (مثلاً از header
 * X-Organ-Path)، مسیر درخواست باید زیرمجموعهٔ مسیر نقش کاربری باشد که با قانون تطبیق کرده.
 */
export function userRolesMatchAllowedRolesWithRequestPath(
  userRoles: string[],
  allowedRoles: string[],
  requestOrganPath: string | null | undefined
): boolean {
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return false;
  if (!Array.isArray(userRoles)) return false;

  const checkRequestPath = requestOrganPath != null && requestOrganPath.trim() !== '';

  for (const allowed of allowedRoles) {
    const ruleParsed = parseRoleNotation(allowed);
    if (!ruleParsed) continue;

    for (const userRole of userRoles) {
      const userParsed = parseRoleNotation(userRole);
      if (!userParsed) continue;

      if (userParsed.roleSpec !== ruleParsed.roleSpec) continue;
      if (!organPathMatches(userParsed.organPath, ruleParsed.organPath)) continue;
      if (checkRequestPath && !isRequestOrganPathUnderRolePath(requestOrganPath, userParsed.organPath)) continue;

      return true;
    }
  }
  return false;
}
