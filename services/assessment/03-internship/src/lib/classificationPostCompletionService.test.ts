import assert from 'node:assert/strict';
import test from 'node:test';
import { CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA } from './classificationPostCompletion.js';
import { applyClassificationGradeTargetInvalidation } from './classificationPostCompletionService.js';

function diff(added: string[] = ['n1'], removed: string[] = ['o1']) {
  return {
    classNameChanged: false,
    supervisorChanged: false,
    rosterChanged: true,
    studentCountChanged: false,
    addedStudentIds: added,
    removedStudentIds: removed,
    metaChanged: false,
  };
}

test('invalidate — بدون پروفایل نمره fail-closed', async () => {
  const db = {
    query: async () => ({ rows: [], rowCount: 0 }),
  };
  await assert.rejects(
    () =>
      applyClassificationGradeTargetInvalidation({
        db: db as never,
        operationalClassId: '11111111-1111-1111-1111-111111111111',
        actorUserId: 'u1',
        diff: diff(),
      }),
    (err: unknown) => err instanceof Error && err.message === CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  );
});

test('invalidate — نمره غیرنهایی fail-closed', async () => {
  const db = {
    query: async (sql: string) => {
      if (sql.includes('FROM internship.class_grade_profiles')) {
        return {
          rows: [{ id: 'p1', workflow_status: 'pending_manager_review', extra: {} }],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    },
  };
  await assert.rejects(
    () =>
      applyClassificationGradeTargetInvalidation({
        db: db as never,
        operationalClassId: '11111111-1111-1111-1111-111111111111',
        actorUserId: 'u1',
        diff: diff(),
      }),
    (err: unknown) => err instanceof Error && err.message === CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  );
});

test('invalidate — نمره نهایی تارگت را NULL می‌کند و ردیف نمره را حذف نمی‌کند', async () => {
  const calls: string[] = [];
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      calls.push(sql.replace(/\s+/g, ' ').trim());
      if (sql.includes('FROM internship.class_grade_profiles')) {
        return {
          rows: [{ id: 'p1', workflow_status: 'manager_approved', extra: {} }],
          rowCount: 1,
        };
      }
      if (sql.includes('target_synced_at = NULL')) {
        assert.equal(params?.[0], 'p1');
        assert.match(sql, /target_synced_at = NULL/);
        assert.doesNotMatch(sql, /DELETE FROM internship.class_student_grades/i);
        return { rows: [], rowCount: 3 };
      }
      if (sql.includes('UPDATE internship.class_grade_profiles')) {
        const extra = JSON.parse(String(params?.[1] || '{}')) as {
          classificationRosterStale?: { active?: boolean; targetSyncCleared?: boolean };
        };
        assert.equal(extra.classificationRosterStale?.active, true);
        assert.equal(extra.classificationRosterStale?.targetSyncCleared, true);
        return { rows: [{ id: 'p1' }], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO internship.class_grade_events')) {
        assert.equal(params?.[2], 'classification_roster_stale');
        const meta = JSON.parse(String(params?.[8] || '{}')) as { keepGradeRows?: boolean; targetSyncCleared?: boolean };
        assert.equal(meta.keepGradeRows, true);
        assert.equal(meta.targetSyncCleared, true);
        return { rows: [], rowCount: 1 };
      }
      throw new Error('unexpected sql: ' + sql);
    },
  };

  const result = await applyClassificationGradeTargetInvalidation({
    db: db as never,
    operationalClassId: '11111111-1111-1111-1111-111111111111',
    actorUserId: 'u1',
    diff: diff(['n1'], ['o1']),
  });
  assert.equal(result.profileId, 'p1');
  assert.equal(result.clearedRowCount, 3);
  assert.equal(calls.some((s) => /DELETE FROM internship.class_student_grades/i.test(s)), false);
});

test('invalidate — شکست UPDATE extra کل اثر را fail-closed می‌کند', async () => {
  const db = {
    query: async (sql: string) => {
      if (sql.includes('FROM internship.class_grade_profiles')) {
        return {
          rows: [{ id: 'p1', workflow_status: 'manager_approved', extra: {} }],
          rowCount: 1,
        };
      }
      if (sql.includes('target_synced_at = NULL')) {
        return { rows: [], rowCount: 2 };
      }
      if (sql.includes('UPDATE internship.class_grade_profiles')) {
        return { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
  await assert.rejects(
    () =>
      applyClassificationGradeTargetInvalidation({
        db: db as never,
        operationalClassId: '11111111-1111-1111-1111-111111111111',
        actorUserId: 'u1',
        diff: diff(),
      }),
    (err: unknown) => err instanceof Error && err.message === CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  );
});
