import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultClassGradeExtra,
  extraToJson,
  mergeRoleUpdate,
  parseClassGradeExtra,
  resolveGradeIncompleteAnnouncement,
  supervisorSubmitStatus,
  workshopSubmitStatus,
  GRADE_INCOMPLETE_AFTER_ROSTER_FA,
  GRADE_INCOMPLETE_MANAGER_EDIT_FA,
} from './classGradeExtra.js';

test('default extra has none submit for both roles', () => {
  const extra = defaultClassGradeExtra();
  assert.equal(extra.roles.supervisor.submit, 'none');
  assert.equal(extra.roles.workshop.submit, 'none');
  assert.equal(extra.roles.supervisor.unlocked, false);
});

test('parseClassGradeExtra reads roles from raw json', () => {
  const parsed = parseClassGradeExtra({
    roles: {
      supervisor: { submit: 'submitted', at: '2026-08-09T12:00:00Z', unlocked: true },
      workshop: { submit: 'returned', at: null, unlocked: false },
    },
    entryPath: 'supervisor',
  });
  assert.equal(parsed.roles.supervisor.submit, 'submitted');
  assert.equal(parsed.roles.workshop.submit, 'returned');
  assert.equal(parsed.entryPath, 'supervisor');
});

test('mergeRoleUpdate patches one role track', () => {
  const base = defaultClassGradeExtra();
  const next = mergeRoleUpdate(base, 'supervisor', {
    submit: 'submitted',
    at: '2026-08-09T12:00:00Z',
    unlocked: false,
  });
  assert.equal(next.roles.supervisor.submit, 'submitted');
  assert.equal(next.roles.workshop.submit, 'none');
});

test('supervisorSubmitStatus uses stored generated column when present', () => {
  const profile = {
    workflow_status: 'pending_manager_review',
    extra: extraToJson(defaultClassGradeExtra()),
    supervisor_submit_stored: 'submitted',
  };
  assert.equal(supervisorSubmitStatus(profile), 'submitted');
});

test('workshopSubmitStatus falls back to extra when stored absent', () => {
  const extra = mergeRoleUpdate(defaultClassGradeExtra(), 'workshop', { submit: 'submitted' });
  const profile = {
    workflow_status: 'both_submitted',
    extra: extraToJson(extra),
  };
  assert.equal(workshopSubmitStatus(profile), 'submitted');
});

test('parseClassGradeExtra می‌خواند classificationRosterStale', () => {
  const parsed = parseClassGradeExtra({
    classificationRosterStale: {
      active: true,
      targetSyncCleared: true,
      addedStudentIds: ['a'],
      removedStudentIds: ['b'],
    },
  });
  assert.equal(parsed.classificationRosterStale?.active, true);
  assert.equal(parsed.classificationRosterStale?.targetSyncCleared, true);
  assert.deepEqual(parsed.classificationRosterStale?.addedStudentIds, ['a']);
  const json = extraToJson(parsed);
  assert.equal(
    (json.classificationRosterStale as { active?: boolean } | undefined)?.active,
    true,
  );
});

test('نمرات ناقص پس از تأیید نهایی — مدیر باید ویرایش کند', () => {
  const ann = resolveGradeIncompleteAnnouncement({
    rosterStudentCount: 8,
    studentsCompleteCount: 5,
    isFinalized: true,
  });
  assert.equal(ann.gradesIncomplete, true);
  assert.equal(ann.classificationRosterStaleActive, false);
  assert.equal(ann.gradesIncompleteMessage, GRADE_INCOMPLETE_MANAGER_EDIT_FA);
});

test('کلاس در حال ثبت بدون stale — بنر مدیر نشان داده نمی‌شود', () => {
  const ann = resolveGradeIncompleteAnnouncement({
    rosterStudentCount: 8,
    studentsCompleteCount: 5,
    isFinalized: false,
  });
  assert.equal(ann.gradesIncomplete, false);
  assert.equal(ann.gradesIncompleteMessage, '');
});

test('فهرست هنرجو عوض شده — نمرات ناقص حتی اگر شمارش کامل باشد', () => {
  const ann = resolveGradeIncompleteAnnouncement({
    rosterStudentCount: 8,
    studentsCompleteCount: 8,
    isFinalized: true,
    extra: {
      classificationRosterStale: { active: true },
    },
  });
  assert.equal(ann.gradesIncomplete, true);
  assert.equal(ann.classificationRosterStaleActive, true);
  assert.equal(ann.gradesIncompleteMessage, GRADE_INCOMPLETE_AFTER_ROSTER_FA);
});
