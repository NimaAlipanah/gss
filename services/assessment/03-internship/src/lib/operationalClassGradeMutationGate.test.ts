import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLASS_GRADE_FINAL_LOCK_DELETE_MESSAGE_FA,
  CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA,
  isOperationalClassLockedByFinalGrades,
} from './operationalClassGradeMutationGate.js';

test('isOperationalClassLockedByFinalGrades — فقط manager_approved', () => {
  assert.equal(isOperationalClassLockedByFinalGrades('manager_approved'), true);
  assert.equal(isOperationalClassLockedByFinalGrades(' pending_manager_review '), false);
  assert.equal(isOperationalClassLockedByFinalGrades('supervisor_submitted'), false);
  assert.equal(isOperationalClassLockedByFinalGrades('returned_to_supervisor'), false);
  assert.equal(isOperationalClassLockedByFinalGrades('not_started'), false);
  assert.equal(isOperationalClassLockedByFinalGrades(''), false);
  assert.equal(isOperationalClassLockedByFinalGrades(null), false);
});

test('پیام‌های قفل نهایی — فارسی و غیرخالی', () => {
  assert.match(CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA, /تأیید نهایی/);
  assert.match(CLASS_GRADE_FINAL_LOCK_DELETE_MESSAGE_FA, /تأیید نهایی/);
  assert.match(CLASS_GRADE_FINAL_LOCK_EDIT_MESSAGE_FA, /ویرایش/);
  assert.match(CLASS_GRADE_FINAL_LOCK_DELETE_MESSAGE_FA, /حذف/);
});

test('wiring: save کلاس کامل drive فلو را صدا نمی‌زند؛ حذف از سیاست کلاس‌بندی می‌آید', async () => {
  const { readFileSync } = await import('node:fs');
  const { dirname, join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = dirname(fileURLToPath(import.meta.url));
  const repoSrc = readFileSync(join(dir, 'operationalClassesRepo.ts'), 'utf8');
  const routeSrc = readFileSync(join(dir, '../routes/operationalClasses.ts'), 'utf8');

  assert.match(repoSrc, /persistCompletedClassificationLiveEdit/);
  assert.match(repoSrc, /applyClassificationGradeTargetInvalidation/);
  assert.match(repoSrc, /assertClassificationCompletedEditAllowed/);
  assert.match(repoSrc, /assertClassificationDeleteAllowed/);
  assert.match(repoSrc, /flowInstanceUntouched/);
  assert.doesNotMatch(repoSrc, /assertOperationalClassEditableForGrades/);
  const liveFn = repoSrc.slice(
    repoSrc.indexOf('async function persistCompletedClassificationLiveEdit'),
    repoSrc.indexOf('export async function saveOperationalClass'),
  );
  assert.doesNotMatch(liveFn, /bootstrapClassificationFlowWorkspace/);
  assert.doesNotMatch(liveFn, /driveClassificationComplete/);
  assert.doesNotMatch(liveFn, /driveClassificationDraft/);
  assert.match(repoSrc, /pruneRemovedStudentGrades/);
  assert.match(repoSrc, /gradesFinalized/);
  assert.match(routeSrc, /assertClassificationDeleteAllowed/);
  assert.doesNotMatch(routeSrc, /assertOperationalClassDeletableForGrades/);
});

test('wiring: قفل سیدا قبل از هر ذخیرهٔ کلاس موجود و در فلگ‌های UI', async () => {
  const { readFileSync } = await import('node:fs');
  const { dirname, join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = dirname(fileURLToPath(import.meta.url));
  const repoSrc = readFileSync(join(dir, 'operationalClassesRepo.ts'), 'utf8');

  const saveFn = repoSrc.slice(repoSrc.indexOf('export async function saveOperationalClass'));
  const sidaAt = saveFn.indexOf('assertClassificationSidaUnlocked');
  assert.ok(sidaAt > 0);
  assert.ok(sidaAt < saveFn.indexOf('persistCompletedClassificationLiveEdit'));
  assert.ok(sidaAt < saveFn.indexOf('UPDATE internship.operational_classes'));
  assert.match(repoSrc, /mapSidaExportedByClassIds/);
  assert.match(repoSrc, /sidaExported/);
});
