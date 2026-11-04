import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePostCompletionActions,
  isPermitItemTerminalSuccess,
  resolvePermitItemLifecycle,
  POST_COMPLETION_DISABLED_BY_POLICY_FA,
  POST_COMPLETION_REVOKE_DISABLED_BY_POLICY_FA,
  type PermitItemDependencySnapshot,
} from './timingPermitItemPostCompletion.js';

function deps(partial: Partial<PermitItemDependencySnapshot> = {}): PermitItemDependencySnapshot {
  return {
    coursePermissionId: 'case:item',
    classes: [],
    draftClassCount: 0,
    confirmedClassCount: 0,
    hasHourAllocation: false,
    hasGradeActivity: false,
    hasGradesFinalized: false,
    gradeFinalClassCount: 0,
    ...partial,
  };
}

const policyOn = { enabled: true, requireReason: true, allowRevoke: true };

test('isPermitItemTerminalSuccess — approved_final locked', () => {
  assert.equal(
    isPermitItemTerminalSuccess({
      id: '1',
      state: 'approved_final',
      currentStage: 2,
      periodType: 'summer',
      locationScope: 'inside_school',
      isLocked: true,
      permitNumber: 'P-1',
    }),
    true,
  );
});

test('isPermitItemTerminalSuccess — submitted summer outside is completed even if still in_progress', () => {
  assert.equal(
    isPermitItemTerminalSuccess({
      id: '1',
      state: 'in_progress',
      currentStage: 1,
      periodType: 'summer',
      locationScope: 'outside_school',
      flowInstanceId: 'flow-1',
      isLocked: false,
    }),
    true,
  );
});

test('isPermitItemTerminalSuccess — pending not completed', () => {
  assert.equal(
    isPermitItemTerminalSuccess({
      id: '1',
      state: 'pending_stage_1',
      currentStage: 1,
      periodType: 'summer',
      locationScope: 'inside_school',
    }),
    false,
  );
});

test('resolvePermitItemLifecycle — ISSUED mirror counts as completed', () => {
  assert.equal(
    resolvePermitItemLifecycle(
      {
        id: '1',
        state: 'approved_final',
        currentStage: 2,
        periodType: 'during_year',
        locationScope: 'inside_school',
        isLocked: true,
      },
      'ISSUED',
    ),
    'completed',
  );
});

test('evaluatePostCompletionActions — in_progress blocks both', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'in_progress',
    deps: deps(),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, false);
  assert.equal(out.canRevoke.allowed, false);
  assert.match(out.guidance.edit, /اتمام فرایند/);
});

test('evaluatePostCompletionActions — completed without deps allows edit+simple delete', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps(),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, true);
  assert.equal(out.canRevoke.allowed, true);
  assert.equal(out.canRevoke.requiresCascadeConfirm, false);
});

test('evaluatePostCompletionActions — policy disabled blocks edit and revoke', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps(),
    policy: { enabled: false, requireReason: true, allowRevoke: false },
  });
  assert.equal(out.canRequestRevision.allowed, false);
  assert.equal(out.canRequestRevision.code, 'DISABLED_BY_POLICY');
  assert.equal(out.canRequestRevision.message, POST_COMPLETION_DISABLED_BY_POLICY_FA);
  assert.equal(out.canRevoke.allowed, false);
  assert.equal(out.canRevoke.code, 'DISABLED_BY_POLICY');
  assert.equal(out.canRevoke.message, POST_COMPLETION_REVOKE_DISABLED_BY_POLICY_FA);
});

test('evaluatePostCompletionActions — edit enabled but revoke disabled', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps(),
    policy: { enabled: true, requireReason: true, allowRevoke: false },
  });
  assert.equal(out.canRequestRevision.allowed, true);
  assert.equal(out.canRevoke.allowed, false);
  assert.equal(out.canRevoke.code, 'DISABLED_BY_POLICY');
});

test('evaluatePostCompletionActions — confirmed classification blocks edit, cascade delete', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps({
      confirmedClassCount: 1,
      classes: [{ id: 'c1', status: 'active', classificationComplete: true, className: 'کلاس ۱' }],
    }),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, false);
  assert.equal(out.canRequestRevision.code, 'BLOCKED_CLASSIFICATION');
  assert.equal(out.canRevoke.allowed, true);
  assert.equal(out.canRevoke.requiresCascadeConfirm, true);
  assert.match(out.guidance.revoke, /کلاس/);
});

test('evaluatePostCompletionActions — hour allocation blocks edit', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps({ hasHourAllocation: true }),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, false);
  assert.equal(out.canRequestRevision.code, 'BLOCKED_HOURS');
});

test('evaluatePostCompletionActions — grades activity blocks edit', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps({ hasGradeActivity: true }),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, false);
  assert.equal(out.canRequestRevision.code, 'BLOCKED_GRADES');
});

test('evaluatePostCompletionActions — finalized grades block delete', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps({
      confirmedClassCount: 1,
      hasGradesFinalized: true,
      hasGradeActivity: true,
      classes: [{ id: 'c1', status: 'active', classificationComplete: true, className: 'کلاس ۱' }],
    }),
    policy: policyOn,
  });
  assert.equal(out.canRevoke.allowed, false);
  assert.equal(out.canRevoke.code, 'BLOCKED_GRADES_FINAL');
  assert.equal(out.canRequestRevision.allowed, false);
});

test('evaluatePostCompletionActions — draft classes still allow edit, cascade delete', () => {
  const out = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: deps({
      draftClassCount: 1,
      classes: [{ id: 'c1', status: 'draft', classificationComplete: false, className: 'پیش‌نویس' }],
    }),
    policy: policyOn,
  });
  assert.equal(out.canRequestRevision.allowed, true);
  assert.equal(out.canRevoke.allowed, true);
  assert.equal(out.canRevoke.requiresCascadeConfirm, true);
});
