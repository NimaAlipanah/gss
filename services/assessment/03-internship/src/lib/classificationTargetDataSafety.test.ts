/**
 * ماتریس سلامت تارگت‌دیتا پس از ویرایش کلاس‌بندی / نمره.
 * قرارداد: target_synced_at فقط وقتی معتبر است که نمره نهایی و roster هم‌خوان باشد.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  diffCompletedClassification,
  planClassificationDownstream,
} from './classificationPostCompletion.js';
import { applyClassificationGradeTargetInvalidation } from './classificationPostCompletionService.js';
import {
  DEFAULT_CLASSIFICATION_MUTATION,
  type ClassificationMutationParams,
} from './internshipRuntimePolicies.js';
import { evaluateClassificationCompletedEdit } from './classificationMutationPolicy.js';

type TargetOutcome =
  | 'untouched'
  | 'invalidate'
  | 'prune_only'
  | 'edit_blocked';

function expectedTargetOutcome(input: {
  policy: ClassificationMutationParams;
  gradesFinalized: boolean;
  rosterChanged: boolean;
  metaChanged: boolean;
  studentCountChanged: boolean;
}): TargetOutcome {
  const editGate = evaluateClassificationCompletedEdit({
    policy: input.policy,
    gradesFinalized: input.gradesFinalized,
    sidaExported: false,
    rosterChanged: input.rosterChanged,
    metaChanged: input.metaChanged,
  });
  if (!editGate.ok) return 'edit_blocked';

  const plan = planClassificationDownstream({
    rosterChanged: input.rosterChanged,
    studentCountChanged: input.studentCountChanged,
    gradesFinalized: input.gradesFinalized,
    staffFinalLocked: false,
  });
  if (plan.invalidateGradeTarget) return 'invalidate';
  if (plan.pruneRemovedGrades) return 'prune_only';
  return 'untouched';
}

const scenarios: Array<{
  name: string;
  policy?: Partial<ClassificationMutationParams>;
  gradesFinalized: boolean;
  beforeStudents: string[];
  afterStudents: string[];
  beforeName?: string;
  afterName?: string;
  beforeSupervisor?: string;
  afterSupervisor?: string;
  expect: TargetOutcome;
}> = [
  {
    name: 'فقط نام کلاس + نمره نهایی → تارگت دست‌نخورده',
    gradesFinalized: true,
    beforeStudents: ['a', 'b'],
    afterStudents: ['a', 'b'],
    beforeName: 'کلاس الف',
    afterName: 'کلاس ب',
    expect: 'untouched',
  },
  {
    name: 'فقط هنرآموز + نمره نهایی → تارگت دست‌نخورده',
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a'],
    beforeSupervisor: 's1',
    afterSupervisor: 's2',
    expect: 'untouched',
  },
  {
    name: 'جابه‌جایی ترتیب هنرجو بدون تغییر مجموعه → تارگت دست‌نخورده',
    gradesFinalized: true,
    beforeStudents: ['b', 'a'],
    afterStudents: ['a', 'b'],
    expect: 'untouched',
  },
  {
    name: 'اضافه هنرجو + نمره نهایی → باطل تارگت',
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a', 'c'],
    expect: 'invalidate',
  },
  {
    name: 'حذف هنرجو + نمره نهایی → باطل تارگت (ردیف نمره نگه داشته می‌شود)',
    gradesFinalized: true,
    beforeStudents: ['a', 'b'],
    afterStudents: ['a'],
    expect: 'invalidate',
  },
  {
    name: 'جابه‌جایی هنرجو با تعداد ثابت + نمره نهایی → باطل تارگت',
    gradesFinalized: true,
    beforeStudents: ['a', 'b'],
    afterStudents: ['b', 'c'],
    expect: 'invalidate',
  },
  {
    name: 'حذف هنرجو قبل از نمره نهایی → فقط prune',
    gradesFinalized: false,
    beforeStudents: ['a', 'b'],
    afterStudents: ['a'],
    expect: 'prune_only',
  },
  {
    name: 'اضافه هنرجو قبل از نمره نهایی → فقط prune',
    gradesFinalized: false,
    beforeStudents: ['a'],
    afterStudents: ['a', 'b'],
    expect: 'prune_only',
  },
  {
    name: 'متا قبل از نمره نهایی → تارگت دست‌نخورده',
    gradesFinalized: false,
    beforeStudents: ['a'],
    afterStudents: ['a'],
    beforeName: 'قدیم',
    afterName: 'جدید',
    expect: 'untouched',
  },
  {
    name: 'سیاست blocked + نمره نهایی + متا → ویرایش مسدود؛ تارگت سالم',
    policy: { editWhenGradesFinal: 'blocked' },
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a'],
    beforeName: 'قدیم',
    afterName: 'جدید',
    expect: 'edit_blocked',
  },
  {
    name: 'سیاست blocked + نمره نهایی + roster → ویرایش مسدود؛ تارگت سالم',
    policy: { editWhenGradesFinal: 'blocked' },
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a', 'b'],
    expect: 'edit_blocked',
  },
  {
    name: 'سیاست meta_only + نمره نهایی + فقط نام → تارگت دست‌نخورده',
    policy: { editWhenGradesFinal: 'meta_only' },
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a'],
    beforeName: 'قدیم',
    afterName: 'جدید',
    expect: 'untouched',
  },
  {
    name: 'سیاست meta_only + نمره نهایی + roster → ویرایش مسدود؛ تارگت سالم',
    policy: { editWhenGradesFinal: 'meta_only' },
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['a', 'b'],
    expect: 'edit_blocked',
  },
  {
    name: 'سیاست editEnabled=false → ویرایش مسدود؛ تارگت سالم',
    policy: { editEnabled: false },
    gradesFinalized: false,
    beforeStudents: ['a'],
    afterStudents: ['a', 'b'],
    expect: 'edit_blocked',
  },
  {
    name: 'سیاست roster_allowed + نمره نهایی + roster → باطل تارگت',
    policy: { editWhenGradesFinal: 'roster_allowed' },
    gradesFinalized: true,
    beforeStudents: ['a'],
    afterStudents: ['b'],
    expect: 'invalidate',
  },
];

for (const sc of scenarios) {
  test(`ماتریس تارگت — ${sc.name}`, () => {
    const diff = diffCompletedClassification({
      beforeClassName: sc.beforeName ?? 'کلاس',
      afterClassName: sc.afterName ?? sc.beforeName ?? 'کلاس',
      beforeSupervisorId: sc.beforeSupervisor ?? 's1',
      afterSupervisorId: sc.afterSupervisor ?? sc.beforeSupervisor ?? 's1',
      beforeStudentIds: sc.beforeStudents,
      afterStudentIds: sc.afterStudents,
    });
    const policy: ClassificationMutationParams = {
      ...DEFAULT_CLASSIFICATION_MUTATION,
      ...(sc.policy || {}),
    };
    const outcome = expectedTargetOutcome({
      policy,
      gradesFinalized: sc.gradesFinalized,
      rosterChanged: diff.rosterChanged,
      metaChanged: diff.metaChanged,
      studentCountChanged: diff.studentCountChanged,
    });
    assert.equal(outcome, sc.expect, JSON.stringify({ diff, outcome, expect: sc.expect }));
  });
}

test('ناوردایی: invalidate فقط وقتی rosterChanged و gradesFinalized', () => {
  const combos = [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const;
  for (const [rosterChanged, gradesFinalized] of combos) {
    const plan = planClassificationDownstream({
      rosterChanged,
      studentCountChanged: rosterChanged,
      gradesFinalized,
      staffFinalLocked: true,
    });
    assert.equal(plan.invalidateGradeTarget, rosterChanged && gradesFinalized);
    assert.equal(plan.pruneRemovedGrades, rosterChanged && !gradesFinalized);
    // هرگز همزمان invalidate و prune
    assert.equal(plan.invalidateGradeTarget && plan.pruneRemovedGrades, false);
  }
});

test('ناوردایی: متا هیچ‌وقت تارگت را باطل نمی‌کند', () => {
  for (const gradesFinalized of [true, false]) {
    const plan = planClassificationDownstream({
      rosterChanged: false,
      studentCountChanged: false,
      gradesFinalized,
      staffFinalLocked: true,
    });
    assert.equal(plan.invalidateGradeTarget, false);
    assert.equal(plan.pruneRemovedGrades, false);
  }
});

test('invalidate — فقط NULL کردن target_synced_at؛ بدون DELETE ردیف نمره', async () => {
  let cleared = false;
  let deleted = false;
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      if (sql.includes('FROM internship.class_grade_profiles')) {
        return {
          rows: [
            {
              id: 'p1',
              workflow_status: 'manager_approved',
              extra: {
                roles: {
                  supervisor: { submit: 'submitted', at: null, unlocked: false },
                  workshop: { submit: 'none', at: null, unlocked: false },
                },
              },
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes('target_synced_at = NULL')) {
        cleared = true;
        assert.equal(params?.[0], 'p1');
        return { rows: [], rowCount: 5 };
      }
      if (/DELETE FROM internship\.class_student_grades/i.test(sql)) {
        deleted = true;
        return { rows: [], rowCount: 0 };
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
        const meta = JSON.parse(String(params?.[8] || '{}')) as {
          keepGradeRows?: boolean;
          targetSyncCleared?: boolean;
        };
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
    actorUserId: 'mgr',
    diff: diffCompletedClassification({
      beforeClassName: 'ک',
      afterClassName: 'ک',
      beforeSupervisorId: 's1',
      afterSupervisorId: 's1',
      beforeStudentIds: ['a', 'b'],
      afterStudentIds: ['a', 'c'],
    }),
  });
  assert.equal(result.clearedRowCount, 5);
  assert.equal(cleared, true);
  assert.equal(deleted, false);
});

test('invalidate — شکست clear تارگت fail-closed است (بدون نیمه‌کاره)', async () => {
  const db = {
    query: async (sql: string) => {
      if (sql.includes('FROM internship.class_grade_profiles')) {
        return {
          rows: [{ id: 'p1', workflow_status: 'manager_approved', extra: {} }],
          rowCount: 1,
        };
      }
      if (sql.includes('target_synced_at = NULL')) {
        throw new Error('db down');
      }
      return { rows: [], rowCount: 0 };
    },
  };
  await assert.rejects(
    () =>
      applyClassificationGradeTargetInvalidation({
        db: db as never,
        operationalClassId: '11111111-1111-1111-1111-111111111111',
        actorUserId: 'mgr',
        diff: diffCompletedClassification({
          beforeClassName: 'ک',
          afterClassName: 'ک',
          beforeSupervisorId: 's1',
          afterSupervisorId: 's1',
          beforeStudentIds: ['a'],
          afterStudentIds: ['b'],
        }),
      }),
    (err: unknown) =>
      err instanceof Error && err.message === CLASSIFICATION_TARGET_INVALIDATE_FAILED_FA,
  );
});

test('wiring live-edit: باطل تارگت داخل تراکنش است؛ قبل از COMMIT', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const repoSrc = readFileSync(join(dir, 'operationalClassesRepo.ts'), 'utf8');
  const liveFn = repoSrc.slice(
    repoSrc.indexOf('async function persistCompletedClassificationLiveEdit'),
    repoSrc.indexOf('export async function saveOperationalClass'),
  );
  const invalidateAt = liveFn.indexOf('applyClassificationGradeTargetInvalidation');
  const commitAt = liveFn.indexOf("await client.query('COMMIT')");
  assert.ok(invalidateAt > 0, 'باید invalidate صدا زده شود');
  assert.ok(commitAt > invalidateAt, 'invalidate باید قبل از COMMIT باشد');
  assert.match(liveFn, /assertClassificationCompletedEditAllowed/);
  // اگر invalidate خطا بدهد، ROLLBACK می‌شود
  assert.match(liveFn, /ROLLBACK/);
});

test('wiring live-edit: prune فقط خارج از تراکنش و وقتی تارگت باطل نشده', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const repoSrc = readFileSync(join(dir, 'operationalClassesRepo.ts'), 'utf8');
  const liveFn = repoSrc.slice(
    repoSrc.indexOf('async function persistCompletedClassificationLiveEdit'),
    repoSrc.indexOf('export async function saveOperationalClass'),
  );
  const commitAt = liveFn.indexOf("await client.query('COMMIT')");
  const pruneAt = liveFn.indexOf('pruneRemovedStudentGrades');
  assert.ok(pruneAt > commitAt, 'prune باید بعد از COMMIT باشد');
  assert.match(liveFn, /if \(plan\.pruneRemovedGrades\)/);
  assert.match(liveFn, /if \(plan\.invalidateGradeTarget\)/);
});

test('re-finalize دامنه: stale را خاموش و target را دوباره stamp می‌کند', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const effectsSrc = readFileSync(join(dir, 'classGradeFlowDomainEffects.ts'), 'utf8');
  const finalizeFn = effectsSrc.slice(
    effectsSrc.indexOf('export async function applyManagerFinalizeDomain'),
    effectsSrc.indexOf('/** وضعیت کارتابل مدیر'),
  );
  assert.match(finalizeFn, /classificationRosterStale/);
  assert.match(finalizeFn, /clearedOnFinalize:\s*true/);
  assert.match(finalizeFn, /active:\s*false/);
  assert.match(finalizeFn, /finalizeTargetData/);
  const stampAt = finalizeFn.indexOf('finalizeTargetData');
  const staleClearAt = finalizeFn.indexOf('clearedOnFinalize');
  assert.ok(staleClearAt > 0 && stampAt > 0);
});
