/**
 * قفل حذف کلاس‌بندی پس از تأیید نهایی نمرات.
 * ویرایش کلاس تکمیل‌شده دیگر با نمره نهایی قفل نمی‌شود؛ تغییر هنرجو تارگت را باطل می‌کند.
 */
import { query } from '../db/index.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import { refreshProfileProgressCounts } from './classGradeRepo.js';

export const CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA =
  'نمرات این کلاس تأیید نهایی شده است؛ ویرایش کلاس‌بندی مجاز نیست.';

export const CLASS_GRADE_FINAL_LOCK_DELETE_MESSAGE_FA =
  'نمرات این کلاس تأیید نهایی شده است؛ حذف کلاس مجاز نیست.';

export type OperationalClassGradeMutationGate =
  | { ok: true; gradesFinalized: false }
  | { ok: true; gradesFinalized: true; workflowStatus: string }
  | { ok: false; status: 409; message: string; gradesFinalized: true; workflowStatus: string };

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function isOperationalClassLockedByFinalGrades(workflowStatus: string | null | undefined): boolean {
  return isClassGradeFinalLocked(str(workflowStatus));
}

export async function loadClassGradeWorkflowStatus(
  operationalClassId: string,
): Promise<string | null> {
  const classId = str(operationalClassId);
  if (!classId) return null;
  const r = await query<{ workflow_status: string }>(
    `SELECT workflow_status
     FROM internship.class_grade_profiles
     WHERE operational_class_id = $1::uuid
     LIMIT 1`,
    [classId],
  );
  const status = str(r.rows[0]?.workflow_status);
  return status || null;
}

export async function mapGradesFinalizedByClassIds(
  operationalClassIds: string[],
): Promise<Map<string, boolean>> {
  const ids = operationalClassIds.map(str).filter(Boolean);
  const out = new Map<string, boolean>();
  for (const id of ids) out.set(id, false);
  if (!ids.length) return out;

  const r = await query<{ operational_class_id: string; workflow_status: string }>(
    `SELECT operational_class_id::text AS operational_class_id, workflow_status
     FROM internship.class_grade_profiles
     WHERE operational_class_id = ANY($1::uuid[])`,
    [ids],
  );
  for (const row of r.rows) {
    const classId = str(row.operational_class_id);
    if (!classId) continue;
    out.set(classId, isOperationalClassLockedByFinalGrades(row.workflow_status));
  }
  return out;
}

/** کلاسی که حتی یک نمرهٔ ثبت‌شده در سیدا دارد. */
export async function mapSidaExportedByClassIds(
  operationalClassIds: string[],
): Promise<Map<string, boolean>> {
  const ids = operationalClassIds.map(str).filter(Boolean);
  const out = new Map<string, boolean>();
  for (const id of ids) out.set(id, false);
  if (!ids.length) return out;

  const r = await query<{ operational_class_id: string }>(
    `SELECT DISTINCT operational_class_id::text AS operational_class_id
     FROM internship.class_student_grades
     WHERE operational_class_id = ANY($1::uuid[])
       AND sida_sent_at IS NOT NULL`,
    [ids],
  );
  for (const row of r.rows) {
    const classId = str(row.operational_class_id);
    if (classId) out.set(classId, true);
  }
  return out;
}

export async function isOperationalClassSidaExported(operationalClassId: string): Promise<boolean> {
  const classId = str(operationalClassId);
  if (!classId) return false;
  const flags = await mapSidaExportedByClassIds([classId]);
  return flags.get(classId) === true;
}

/** برای ویرایش کلاس‌بندی — دیگر منبع حقیقت save نیست؛ حذف هنوز از قفل نهایی استفاده می‌کند. */
export async function assertOperationalClassEditableForGrades(
  operationalClassId: string,
): Promise<OperationalClassGradeMutationGate> {
  const workflowStatus = await loadClassGradeWorkflowStatus(operationalClassId);
  if (!workflowStatus) {
    return { ok: true, gradesFinalized: false };
  }
  if (!isOperationalClassLockedByFinalGrades(workflowStatus)) {
    return { ok: true, gradesFinalized: false };
  }
  return {
    ok: false,
    status: 409,
    message: CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA,
    gradesFinalized: true,
    workflowStatus,
  };
}

/** برای حذف کلاس — اگر نهایی شده باشد 409. */
export async function assertOperationalClassDeletableForGrades(
  operationalClassId: string,
): Promise<OperationalClassGradeMutationGate> {
  const workflowStatus = await loadClassGradeWorkflowStatus(operationalClassId);
  if (!workflowStatus) {
    return { ok: true, gradesFinalized: false };
  }
  if (!isOperationalClassLockedByFinalGrades(workflowStatus)) {
    return { ok: true, gradesFinalized: false };
  }
  return {
    ok: false,
    status: 409,
    message: CLASS_GRADE_FINAL_LOCK_DELETE_MESSAGE_FA,
    gradesFinalized: true,
    workflowStatus,
  };
}

/**
 * قبل از تأیید نهایی: ردیف نمرهٔ هنرجویان خارج‌شده پاک می‌شود
 * تا در کلاس جدید از صفر نمره بگیرند و orphan نماند.
 */
export async function pruneRemovedStudentGrades(
  operationalClassId: string,
  keepStudentUserIds: string[],
): Promise<{ removedCount: number }> {
  const classId = str(operationalClassId);
  if (!classId) return { removedCount: 0 };

  const keep = Array.from(
    new Set(keepStudentUserIds.map(str).filter(Boolean)),
  );

  const profile = await query<{ id: string; workflow_status: string }>(
    `SELECT id, workflow_status
     FROM internship.class_grade_profiles
     WHERE operational_class_id = $1::uuid
     LIMIT 1`,
    [classId],
  );
  const row = profile.rows[0];
  if (!row) return { removedCount: 0 };
  if (isOperationalClassLockedByFinalGrades(row.workflow_status)) {
    throw new Error(CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA);
  }

  const deleted = keep.length
    ? await query(
        `DELETE FROM internship.class_student_grades
         WHERE operational_class_id = $1::uuid
           AND profile_id = $2::uuid
           AND NOT (student_user_id = ANY($3::text[]))`,
        [classId, row.id, keep],
      )
    : await query(
        `DELETE FROM internship.class_student_grades
         WHERE operational_class_id = $1::uuid
           AND profile_id = $2::uuid`,
        [classId, row.id],
      );

  await refreshProfileProgressCounts(row.id);
  return { removedCount: deleted.rowCount ?? 0 };
}
