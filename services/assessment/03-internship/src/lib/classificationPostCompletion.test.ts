import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  diffCompletedClassification,
  planClassificationDownstream,
  sortedStudentIdKey,
} from './classificationPostCompletion.js';

test('diff — فقط نام: متا عوض، roster نه', () => {
  const diff = diffCompletedClassification({
    beforeClassName: 'کلاس الف',
    afterClassName: 'کلاس ب',
    beforeSupervisorId: 's1',
    afterSupervisorId: 's1',
    beforeStudentIds: ['a', 'b'],
    afterStudentIds: ['b', 'a'],
  });
  assert.equal(diff.classNameChanged, true);
  assert.equal(diff.supervisorChanged, false);
  assert.equal(diff.rosterChanged, false);
  assert.equal(diff.studentCountChanged, false);
  assert.equal(diff.metaChanged, true);
});

test('diff — هنرآموز عوض، هنرجو ثابت', () => {
  const diff = diffCompletedClassification({
    beforeClassName: 'کلاس الف',
    afterClassName: 'کلاس الف',
    beforeSupervisorId: 's1',
    afterSupervisorId: 's2',
    beforeStudentIds: ['a'],
    afterStudentIds: ['a'],
  });
  assert.equal(diff.supervisorChanged, true);
  assert.equal(diff.rosterChanged, false);
  assert.equal(diff.metaChanged, true);
});

test('diff — اضافه/حذف هنرجو', () => {
  const diff = diffCompletedClassification({
    beforeClassName: 'کلاس',
    afterClassName: 'کلاس',
    beforeSupervisorId: 's1',
    afterSupervisorId: 's1',
    beforeStudentIds: ['a', 'b'],
    afterStudentIds: ['b', 'c'],
  });
  assert.equal(diff.rosterChanged, true);
  assert.deepEqual(diff.addedStudentIds, ['c']);
  assert.deepEqual(diff.removedStudentIds, ['a']);
  assert.equal(diff.studentCountChanged, false);
});

test('plan — متا روی نمره نهایی: تارگت دست‌نخورده', () => {
  const plan = planClassificationDownstream({
    rosterChanged: false,
    studentCountChanged: false,
    gradesFinalized: true,
    staffFinalLocked: true,
  });
  assert.equal(plan.invalidateGradeTarget, false);
  assert.equal(plan.pruneRemovedGrades, false);
  assert.equal(plan.markStaffHourCapStale, false);
});

test('plan — roster + نمره نهایی: باطل تارگت، بدون prune', () => {
  const plan = planClassificationDownstream({
    rosterChanged: true,
    studentCountChanged: true,
    gradesFinalized: true,
    staffFinalLocked: true,
  });
  assert.equal(plan.invalidateGradeTarget, true);
  assert.equal(plan.pruneRemovedGrades, false);
  assert.equal(plan.markStaffHourCapStale, true);
});

test('plan — roster قبل از تأیید نمره: prune، تارگت نه', () => {
  const plan = planClassificationDownstream({
    rosterChanged: true,
    studentCountChanged: true,
    gradesFinalized: false,
    staffFinalLocked: false,
  });
  assert.equal(plan.invalidateGradeTarget, false);
  assert.equal(plan.pruneRemovedGrades, true);
  assert.equal(plan.markStaffHourCapStale, false);
});

test('plan — تعداد هنرجو عوض + تخصیص عوامل فعال ولی غیرنهایی: سقف عوامل stale', () => {
  const plan = planClassificationDownstream({
    rosterChanged: true,
    studentCountChanged: true,
    gradesFinalized: false,
    staffFinalLocked: false,
    staffAssignmentActive: true,
  });
  assert.equal(plan.markStaffHourCapStale, true);
  assert.equal(plan.invalidateGradeTarget, false);
});

test('plan — جابه‌جایی هنرجو با تعداد ثابت: تارگت باطل، عوامل نه', () => {
  const plan = planClassificationDownstream({
    rosterChanged: true,
    studentCountChanged: false,
    gradesFinalized: true,
    staffFinalLocked: true,
  });
  assert.equal(plan.invalidateGradeTarget, true);
  assert.equal(plan.markStaffHourCapStale, false);
});

test('sortedStudentIdKey ترتیب را بی‌اثر می‌کند', () => {
  assert.equal(sortedStudentIdKey(['b', 'a']), sortedStudentIdKey(['a', 'b']));
});

test('پیام fail-closed تارگت فارسی است', () => {
  assert.match(CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA, /ذخیره نشد/);
});
