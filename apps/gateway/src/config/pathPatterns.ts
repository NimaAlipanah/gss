/**
 * تبدیل مسیر واقعی به الگوی متغیر (مثلاً /api/v1/base-entity/persons/xxx → /api/v1/base-entity/persons/:personId)
 * الگوها از دیتابیس SSO (جدول gateway_path_patterns) بارگذاری و در gateway کش می‌شوند.
 */

import { getPathPatternConfigs } from '../services/pathPatternsCache';

export interface PathPatternConfig {
  prefix: string;
  paramName: string;
}

/**
 * مسیر واقعی را به الگو با متغیر تبدیل می‌کند (از کش الگوها استفاده می‌کند).
 * مثال: /api/v1/base-entity/persons/sda:1qs98ajb5s.865 → /api/v1/base-entity/persons/:personId
 */
export function pathToPattern(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  const configs = getPathPatternConfigs();
  for (const { prefix, paramName } of configs) {
    if (!p.startsWith(prefix)) continue;
    const after = p.slice(prefix.length);
    const firstSlash = after.indexOf('/');
    const firstSegment = firstSlash === -1 ? after : after.slice(0, firstSlash);
    const rest = firstSlash === -1 ? '' : after.slice(firstSlash);
    if (firstSegment.length === 0) continue;
    return `${prefix}:${paramName}${rest}`;
  }
  return p;
}

/**
 * بررسی می‌کند آیا مسیر درخواست با الگوی rule (که می‌تواند شامل :param باشد) مطابقت دارد.
 */
export function matchPathPattern(requestPath: string, pattern: string): boolean {
  const reqSegs = (requestPath.startsWith('/') ? requestPath : `/${requestPath}`).split('/');
  const patSegs = (pattern.startsWith('/') ? pattern : `/${pattern}`).split('/');
  if (reqSegs.length !== patSegs.length) return false;
  for (let i = 0; i < reqSegs.length; i++) {
    const p = patSegs[i];
    const r = reqSegs[i];
    if (p.startsWith(':')) continue;
    if (p !== r) return false;
  }
  return true;
}
