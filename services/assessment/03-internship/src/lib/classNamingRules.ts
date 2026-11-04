/**
 * قوانین نام‌گذاری کلاس عملیاتی — یکتایی نام در سطح مدرسه.
 */

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** کلید مقایسهٔ نام (بدون حساسیت به فاصلهٔ اطراف و حروف بزرگ/کوچک). */
export function normalizeClassNameKey(proposedName: string): string {
  return str(proposedName).toLowerCase();
}

export function normalizePersistedClassName(proposedName: string): string {
  return str(proposedName).slice(0, 100);
}

/**
 * پیش‌نویس‌های خودکار workspace با پیشوند «پیش‌نویس» از چک یکتایی معاف‌اند
 * تا ensureWorkspace با چند دوره نشکند؛ نام واقعی کاربر همیشه چک می‌شود.
 */
export function shouldEnforceClassNameUniqueness(className: string, isDraft: boolean): boolean {
  const n = str(className);
  if (!n) return false;
  if (isDraft && n.startsWith('پیش‌نویس')) return false;
  return true;
}

export const DUPLICATE_CLASS_NAME_MESSAGE =
  'قبلاً کلاسی با این نام در این مدرسه ایجاد شده است. برای کلاس جدید نام دیگری انتخاب کنید.';

/** @deprecated سازگاری با importهای قدیمی — فقط نرمال‌سازی. */
export async function resolvePersistedClassName(input: {
  schoolOrgPath: string;
  coursePermissionId: string;
  proposedName: string;
  excludeOperationalClassId?: string;
}): Promise<string> {
  void input.schoolOrgPath;
  void input.coursePermissionId;
  void input.excludeOperationalClassId;
  return normalizePersistedClassName(input.proposedName);
}

/** @deprecated */
export async function countSiblingClassesInCourse(
  _schoolOrgPath: string,
  _coursePermissionId: string,
  _excludeOperationalClassId?: string,
): Promise<number> {
  return 0;
}

/** @deprecated */
export function assertSecondClassSuffixIfNeeded(_className: string, _siblingCount: number): void {
  // no-op
}
