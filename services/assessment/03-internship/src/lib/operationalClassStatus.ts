/** وضعیت‌های کلاس عملیاتی — ردیف حذف‌شده/بایگانی در فهرست مدرسه دیده نمی‌شود. */

export const OPERATIONAL_CLASS_STATUS_ACTIVE = 'active';
export const OPERATIONAL_CLASS_STATUS_DRAFT = 'draft';
export const OPERATIONAL_CLASS_STATUS_ARCHIVED = 'archived';
export const OPERATIONAL_CLASS_STATUS_DELETED = 'deleted';

export const OPERATIONAL_CLASS_HIDDEN_STATUSES = [
  OPERATIONAL_CLASS_STATUS_ARCHIVED,
  OPERATIONAL_CLASS_STATUS_DELETED,
] as const;

function str(v: unknown): string {
  return String(v ?? '').trim().toLowerCase();
}

export function isOperationalClassVisibleInLists(status: unknown): boolean {
  const s = str(status);
  return s !== OPERATIONAL_CLASS_STATUS_ARCHIVED && s !== OPERATIONAL_CLASS_STATUS_DELETED;
}

/** برای SQL بدون alias */
export const SQL_OPERATIONAL_CLASS_LIST_VISIBLE = `status NOT IN ('archived', 'deleted')`;

/** برای SQL با alias جدول operational_classes */
export function sqlOperationalClassListVisible(alias = 'oc'): string {
  return `${alias}.status NOT IN ('archived', 'deleted')`;
}
