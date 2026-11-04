/**
 * Gate حذف کلاس عملیاتی — پیش‌نویس (hard delete) یا کلاس تکمیل‌شده (soft delete → status=deleted).
 */
import {
  OPERATIONAL_CLASS_STATUS_ACTIVE,
  OPERATIONAL_CLASS_STATUS_DELETED,
  OPERATIONAL_CLASS_STATUS_DRAFT,
  isOperationalClassVisibleInLists,
} from './operationalClassStatus.js';

export type OperationalClassDeleteRow = {
  status: string | null | undefined;
  classification_complete: boolean | null | undefined;
  created_by: string | null | undefined;
};

export type OperationalClassDeleteGate =
  | { ok: true; mode: 'hard_draft' | 'soft_completed' }
  | { ok: false; status: 403 | 409; message: string };

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function isOperationalClassDraftRow(row: OperationalClassDeleteRow): boolean {
  if (row.classification_complete === true) return false;
  return str(row.status).toLowerCase() === OPERATIONAL_CLASS_STATUS_DRAFT;
}

export function isOperationalClassSoftDeletableRow(row: OperationalClassDeleteRow): boolean {
  if (!isOperationalClassVisibleInLists(row.status)) return false;
  if (row.classification_complete !== true) return false;
  return str(row.status).toLowerCase() === OPERATIONAL_CLASS_STATUS_ACTIVE;
}

export function assertOperationalClassDeletable(
  row: OperationalClassDeleteRow,
  actorUserId: string,
  options?: { allowSchoolStaff?: boolean },
): OperationalClassDeleteGate {
  const actor = str(actorUserId);
  if (!actor) {
    return { ok: false, status: 403, message: 'اجازهٔ حذف این کلاس را ندارید' };
  }

  if (str(row.status).toLowerCase() === OPERATIONAL_CLASS_STATUS_DELETED) {
    return { ok: false, status: 409, message: 'این کلاس قبلاً حذف شده است' };
  }

  if (isOperationalClassDraftRow(row)) {
    if (str(row.created_by) !== actor && !options?.allowSchoolStaff) {
      return { ok: false, status: 403, message: 'فقط ایجادکنندهٔ پیش‌نویس می‌تواند آن را حذف کند' };
    }
    return { ok: true, mode: 'hard_draft' };
  }

  if (isOperationalClassSoftDeletableRow(row)) {
    return { ok: true, mode: 'soft_completed' };
  }

  return { ok: false, status: 409, message: 'این کلاس در وضعیت فعلی قابل حذف نیست' };
}

/** @deprecated از assertOperationalClassDeletable استفاده کنید */
export function assertOperationalClassDraftDeletable(
  row: OperationalClassDeleteRow,
  actorUserId: string,
  options?: { allowSchoolStaff?: boolean },
): OperationalClassDeleteGate {
  return assertOperationalClassDeletable(row, actorUserId, options);
}
