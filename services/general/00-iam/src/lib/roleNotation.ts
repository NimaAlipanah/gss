/**
 * اعتبارسنجی و تجزیهٔ notation نقش برای قوانین دسترسی.
 * سازگار با منطق تطبیق در gateway (role_spec@organ_path و wildcard مسیر).
 */

export interface ParsedRole {
  roleSpec: string;
  organPath: string | null;
  tag: string | null;
}

export function getPathV2Parts(path: string): string[] {
  if (!path || typeof path !== 'string') return [];
  const trimmed = path.trim();
  if (!trimmed) return [];
  return trimmed.match(/[A-Z]+[0-9a-z]+/g) || [];
}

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

/** اعتبارسنجی یک مقدار allowed_role: نقش ساده یا نقش با مسیر (با wildcard * یا (n)). */
export function validateAllowedRoleEntry(entry: string): { valid: boolean; error?: string; parsed?: ParsedRole } {
  const s = (entry && typeof entry === 'string') ? entry.trim() : '';
  if (!s) {
    return { valid: false, error: 'مقدار خالی مجاز نیست.' };
  }
  const parsed = parseRoleNotation(s);
  if (!parsed) {
    return { valid: false, error: 'فرمت نامعتبر.' };
  }
  if (!parsed.roleSpec) {
    return { valid: false, error: 'بخش نقش (سمت چپ @) نمی‌تواند خالی باشد.' };
  }
  if (parsed.organPath !== null) {
    const path = parsed.organPath;
    if (path.endsWith('*')) {
      const prefix = path.slice(0, -1).trim();
      if (prefix.length === 0) {
        return { valid: false, error: 'الگوی مسیر با * نمی‌تواند خالی باشد.' };
      }
      const parts = getPathV2Parts(prefix);
      if (parts.length === 0) {
        return { valid: false, error: 'مسیر قبل از * باید حداقل یک بخش معتبر داشته باشد (مثلاً IR2O2).' };
      }
    } else {
      const levelMatch = path.match(/^(.+?)\((\d+)\)$/);
      if (levelMatch) {
        const prefix = levelMatch[1].trim();
        const level = parseInt(levelMatch[2], 10);
        if (Number.isNaN(level) || level < 0) {
          return { valid: false, error: 'عدد سطح در الگوی (n) باید عدد نامنفی باشد.' };
        }
        const parts = getPathV2Parts(prefix);
        if (parts.length === 0) {
          return { valid: false, error: 'پیشوند مسیر در الگوی (n) باید حداقل یک بخش معتبر داشته باشد.' };
        }
      } else {
        const parts = getPathV2Parts(path);
        if (path.length > 0 && parts.length === 0) {
          return { valid: false, error: 'مسیر سازمان باید از بخش‌های معتبر (مثلاً IR2, O2) تشکیل شود.' };
        }
      }
    }
  }
  return { valid: true, parsed };
}
