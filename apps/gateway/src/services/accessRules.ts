import { sequelize } from '../config/database';
import { QueryTypes } from 'sequelize';
import { matchPathPattern } from '../config/pathPatterns';
import {
  parseRoleNotation,
  userRolesMatchAllowedRolesWithRequestPath,
} from '../lib/roleNotation';
import {
  isParentPreRegBaseEntityPath,
  parentStudentMayAccessBaseEntity,
  userHasRolesStudent,
} from '../lib/parentPreRegGatewayRoles';

export {
  isParentPreRegBaseEntityPath,
  parentStudentMayAccessBaseEntity,
  userHasRolesStudent,
};

export interface ApiAccessRuleRow {
  path_prefix: string;
  method: string;
  allowed_roles: string[] | unknown;
  is_public: boolean;
}

/**
 * قانون دسترسی برای مسیر و متد را از دیتابیس برمی‌گرداند.
 * طولانی‌ترین path_prefix که با مسیر درخواست مطابقت داشته باشد انتخاب می‌شود.
 * path_prefix می‌تواند شامل متغیر باشد (مثلاً /api/v1/base-entity/persons/:personId).
 * اگر قانونی یافت نشود null برمی‌گرداند (پیش‌فرض: انکار).
 */
export async function getRuleForPath(
  fullPath: string,
  method: string
): Promise<{ path_prefix: string; method: string; allowed_roles: string[]; is_public: boolean } | null> {
  const methodUpper = method.toUpperCase();
  const rows = await sequelize.query<ApiAccessRuleRow>(
    `SELECT path_prefix, method, allowed_roles, is_public
     FROM api_access_rules
     WHERE (method = '*' OR method = :method)
     ORDER BY LENGTH(path_prefix) DESC`,
    {
      replacements: { method: methodUpper },
      type: QueryTypes.SELECT,
    }
  );
  const list = Array.isArray(rows) ? rows : [rows as ApiAccessRuleRow];
  const pathNorm = fullPath.startsWith('/') ? fullPath : `/${fullPath}`;
  for (const row of list) {
    const prefix = row.path_prefix;
    const hasParam = prefix.includes(':');
    const matches = hasParam
      ? matchPathPattern(pathNorm, prefix)
      : pathNorm === prefix ||
        (pathNorm.startsWith(prefix) && (pathNorm.length === prefix.length || pathNorm[prefix.length] === '/'));
    if (matches) {
      const allowed_roles = Array.isArray(row.allowed_roles)
        ? row.allowed_roles
        : typeof row.allowed_roles === 'string'
          ? (JSON.parse(row.allowed_roles) as string[])
          : [];
      return {
        path_prefix: row.path_prefix,
        method: row.method,
        allowed_roles,
        is_public: Boolean(row.is_public),
      };
    }
  }
  return null;
}

/**
 * بررسی دسترسی کاربر به قانون بر اساس نقش‌ها (از session، بدون JWT).
 * پشتیبانی از role@organPath و wildcard مسیر. اگر requestOrganPath (مثلاً از header X-Organ-Path)
 * ارسال شود، مسیر درخواست باید زیرمجموعهٔ مسیر نقش کاربر باشد.
 */
export function userHasAccessToRule(
  userRoles: string[],
  allowedRoles: string[],
  isPublic: boolean,
  requestOrganPath?: string | null
): boolean {
  if (isPublic) return true;
  return userRolesMatchAllowedRolesWithRequestPath(userRoles, allowedRoles, requestOrganPath ?? null);
}

function roleSpecFromNotation(entry: string): string {
  const parsed = parseRoleNotation(entry);
  if (parsed?.roleSpec) return parsed.roleSpec;
  return String(entry || '').split('@')[0]?.trim() ?? '';
}

/** والد/سرپرست در SSO معمولاً فقط roles.student دارد (بدون مسیر سازمان). */
export function userHasParentStudentRole(userRoles: string[]): boolean {
  return userHasRolesStudent(userRoles);
}
