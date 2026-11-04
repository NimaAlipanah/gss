/**
 * ویرایش کلاس تکمیل‌شده: موجودیت دامنه است نه کیس زندهٔ فلو.
 * متا (نام/مربی) تارگت را لمس نمی‌کند؛ تغییر هنرجو روی نمرهٔ نهایی تارگت را باطل می‌کند.
 */

export const CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA =
  'باطل کردن خروجی نمره ناموفق بود؛ تغییرات کلاس ذخیره نشد.';

export const CLASSIFICATION_GRADE_STALE_AFTER_ROSTER_FA =
  'فهرست هنرجویان کلاس عوض شد؛ نمرهٔ نهایی و خروجی تارگت تا تأیید مجدد معتبر نیستند.';

export const CLASSIFICATION_STAFF_STALE_AFTER_ROSTER_FA =
  'تغییر تعداد هنرجویان سقف ساعت عوامل اداری را عوض کرده است؛ تخصیص عوامل نیازمند بازبینی است.';

export const CLASSIFICATION_LIVE_EDIT_HINT_FA =
  'کلاس تکمیل‌شده را می‌توانید درجا ویرایش کنید. اگر هنرجو عوض شود و نمره نهایی باشد، خروجی تارگت تا تأیید مجدد نمره معتبر نیست.';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function uniqIds(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const id = str(raw);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function sortedStudentIdKey(ids: readonly string[]): string {
  return uniqIds(ids).slice().sort().join('\n');
}

export type ClassificationDomainDiff = {
  classNameChanged: boolean;
  supervisorChanged: boolean;
  rosterChanged: boolean;
  studentCountChanged: boolean;
  addedStudentIds: string[];
  removedStudentIds: string[];
  metaChanged: boolean;
};

export function diffCompletedClassification(input: {
  beforeClassName: string;
  afterClassName: string;
  beforeSupervisorId: string;
  afterSupervisorId: string;
  beforeStudentIds: readonly string[];
  afterStudentIds: readonly string[];
}): ClassificationDomainDiff {
  const beforeIds = uniqIds(input.beforeStudentIds);
  const afterIds = uniqIds(input.afterStudentIds);
  const beforeSet = new Set(beforeIds);
  const afterSet = new Set(afterIds);
  const addedStudentIds = afterIds.filter((id) => !beforeSet.has(id));
  const removedStudentIds = beforeIds.filter((id) => !afterSet.has(id));
  const classNameChanged = str(input.beforeClassName) !== str(input.afterClassName);
  const supervisorChanged = str(input.beforeSupervisorId) !== str(input.afterSupervisorId);
  const rosterChanged = addedStudentIds.length > 0 || removedStudentIds.length > 0;
  return {
    classNameChanged,
    supervisorChanged,
    rosterChanged,
    studentCountChanged: beforeIds.length !== afterIds.length,
    addedStudentIds,
    removedStudentIds,
    metaChanged: classNameChanged || supervisorChanged,
  };
}

export type ClassificationDownstreamPlan = {
  invalidateGradeTarget: boolean;
  pruneRemovedGrades: boolean;
  markStaffHourCapStale: boolean;
};

export function planClassificationDownstream(input: {
  rosterChanged: boolean;
  studentCountChanged: boolean;
  gradesFinalized: boolean;
  staffFinalLocked: boolean;
  staffAssignmentActive?: boolean;
}): ClassificationDownstreamPlan {
  const rosterChanged = input.rosterChanged === true;
  const gradesFinalized = input.gradesFinalized === true;
  const staffNeedsHourReview =
    input.staffFinalLocked === true || input.staffAssignmentActive === true;
  return {
    invalidateGradeTarget: rosterChanged && gradesFinalized,
    pruneRemovedGrades: rosterChanged && !gradesFinalized,
    markStaffHourCapStale: input.studentCountChanged === true && staffNeedsHourReview,
  };
}
