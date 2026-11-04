import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isSupervisorSectionLocked,
  isWorkshopSectionLocked,
  isPendingManagerReview,
  isReturnedToSupervisor,
  mergeWorkflowAfterSupervisorSubmit,
  mergeWorkflowAfterWorkshopSubmit,
  workflowAfterSupervisorReturn,
  supervisorDraftVisibleToManager,
} from './classGradeFlowKeys.js';
import {
  defaultClassGradeExtra,
  extraToJson,
  type RoleSubmitStatus,
} from './classGradeExtra.js';

function profileExtra(overrides: {
  workflow_status: string;
  supervisor?: { submit?: RoleSubmitStatus; unlocked?: boolean };
  workshop?: { submit?: RoleSubmitStatus; unlocked?: boolean };
}) {
  const base = defaultClassGradeExtra();
  if (overrides.supervisor) {
    base.roles.supervisor = { ...base.roles.supervisor, ...overrides.supervisor };
  }
  if (overrides.workshop) {
    base.roles.workshop = { ...base.roles.workshop, ...overrides.workshop };
  }
  return {
    workflow_status: overrides.workflow_status,
    extra: extraToJson(base),
  };
}

test('supervisor submit moves to pending_manager_review', () => {
  assert.equal(mergeWorkflowAfterSupervisorSubmit('supervisor_draft'), 'pending_manager_review');
  assert.equal(mergeWorkflowAfterSupervisorSubmit('returned_to_supervisor'), 'pending_manager_review');
});

test('workshop submit combines with supervisor pending review', () => {
  assert.equal(mergeWorkflowAfterWorkshopSubmit('pending_manager_review'), 'both_submitted');
  assert.equal(mergeWorkflowAfterWorkshopSubmit('not_started'), 'workshop_submitted');
});

test('supervisor return unlocks section for mentor', () => {
  assert.equal(workflowAfterSupervisorReturn(), 'returned_to_supervisor');
  assert.equal(
    isSupervisorSectionLocked(
      profileExtra({
        workflow_status: 'returned_to_supervisor',
        supervisor: { submit: 'returned' },
      }),
    ),
    false,
  );
});

test('manager sees supervisor grades only after submit', () => {
  assert.equal(
    supervisorDraftVisibleToManager(
      profileExtra({ workflow_status: 'supervisor_draft', supervisor: { submit: 'none' } }),
    ),
    false,
  );
  assert.equal(
    supervisorDraftVisibleToManager(
      profileExtra({
        workflow_status: 'pending_manager_review',
        supervisor: { submit: 'submitted' },
      }),
    ),
    true,
  );
  assert.equal(
    supervisorDraftVisibleToManager(
      profileExtra({ workflow_status: 'manager_in_progress', supervisor: { submit: 'none' } }),
    ),
    true,
  );
  assert.equal(
    supervisorDraftVisibleToManager(
      profileExtra({ workflow_status: 'not_started', supervisor: { submit: 'none' } }),
    ),
    true,
  );
  assert.equal(
    supervisorDraftVisibleToManager(
      profileExtra({ workflow_status: 'manager_approved', supervisor: { submit: 'none' } }),
    ),
    true,
  );
});

test('pending review detection', () => {
  assert.equal(
    isPendingManagerReview(
      profileExtra({
        workflow_status: 'pending_manager_review',
        supervisor: { submit: 'submitted' },
      }),
    ),
    true,
  );
  assert.equal(
    isPendingManagerReview(
      profileExtra({
        workflow_status: 'supervisor_submitted',
        supervisor: { submit: 'submitted' },
      }),
    ),
    true,
  );
  assert.equal(
    isPendingManagerReview(
      profileExtra({
        workflow_status: 'both_submitted',
        supervisor: { submit: 'submitted' },
      }),
    ),
    true,
  );
  assert.equal(
    isPendingManagerReview(
      profileExtra({ workflow_status: 'supervisor_draft', supervisor: { submit: 'none' } }),
    ),
    false,
  );
  // بازنگری/ثبت مستقیم مدیر — نباید کارتابل بازگشت به مربی تلقی شود
  assert.equal(
    isPendingManagerReview(
      profileExtra({
        workflow_status: 'manager_in_progress',
        supervisor: { submit: 'submitted', unlocked: true },
      }),
    ),
    false,
  );
});

test('returned to supervisor detection', () => {
  assert.equal(isReturnedToSupervisor({ workflow_status: 'returned_to_supervisor', extra: {} }), true);
  assert.equal(isReturnedToSupervisor({ workflow_status: 'supervisor_returned', extra: {} }), true);
});

test('section lock respects unlock flag', () => {
  assert.equal(
    isSupervisorSectionLocked(
      profileExtra({
        workflow_status: 'pending_manager_review',
        supervisor: { submit: 'submitted', unlocked: false },
      }),
    ),
    true,
  );
  assert.equal(
    isSupervisorSectionLocked(
      profileExtra({
        workflow_status: 'pending_manager_review',
        supervisor: { submit: 'submitted', unlocked: true },
      }),
    ),
    false,
  );
  assert.equal(
    isWorkshopSectionLocked(
      profileExtra({
        workflow_status: 'workshop_submitted',
        workshop: { submit: 'submitted', unlocked: false },
      }),
    ),
    true,
  );
});
