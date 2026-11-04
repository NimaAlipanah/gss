import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyCurrentNodeForStaleReturn,
  findSchoolManagerReviewNodeId,
  isParentWizardFormKeyAfterSubmit,
  mergeRuntimeContextForStaleReturn,
  SCHOOL_MANAGER_REVIEW_FORM_KEY,
  staleReturnPolicyForInactiveInstance,
} from './parentReturnToSchoolReviewAfterStaleEditLogic.js';

const nodes = {
  parent_preview_form: {
    type: 'task.form',
    formKey: 'pre_registration.wizard_07_preview',
    assignedRole: 'PARENT',
  },
  parent_school_selection_form: {
    type: 'task.form',
    formKey: 'pre_registration.wizard_04_school_selection',
    assignedRole: 'PARENT',
  },
  school_manager_review: {
    type: 'task.form',
    formKey: SCHOOL_MANAGER_REVIEW_FORM_KEY,
    assignedRole: 'SCHOOL_MANAGER',
  },
  shahed_region_review: {
    type: 'task.form',
    formKey: 'pre_registration.shahed_region_review',
    assignedRole: 'SHAHED_REGION',
  },
};

test('findSchoolManagerReviewNodeId', () => {
  assert.equal(findSchoolManagerReviewNodeId(nodes), 'school_manager_review');
  assert.equal(findSchoolManagerReviewNodeId({ end: { type: 'task.end' } }), null);
});

test('isParentWizardFormKeyAfterSubmit', () => {
  assert.equal(isParentWizardFormKeyAfterSubmit('pre_registration.wizard_07_preview'), true);
  assert.equal(isParentWizardFormKeyAfterSubmit('pre_registration.wizard_99_custom'), true);
  assert.equal(isParentWizardFormKeyAfterSubmit(SCHOOL_MANAGER_REVIEW_FORM_KEY), false);
});

test('classifyCurrentNodeForStaleReturn', () => {
  assert.equal(
    classifyCurrentNodeForStaleReturn({
      currentNodeId: 'school_manager_review',
      nodes,
      schoolReviewNodeId: 'school_manager_review',
    }),
    'already_at_school',
  );
  assert.equal(
    classifyCurrentNodeForStaleReturn({
      currentNodeId: 'parent_preview_form',
      nodes,
      schoolReviewNodeId: 'school_manager_review',
    }),
    'parent_wizard',
  );
  assert.equal(
    classifyCurrentNodeForStaleReturn({
      currentNodeId: 'parent_school_selection_form',
      nodes,
      schoolReviewNodeId: 'school_manager_review',
    }),
    'parent_wizard',
  );
  assert.equal(
    classifyCurrentNodeForStaleReturn({
      currentNodeId: 'shahed_region_review',
      nodes,
      schoolReviewNodeId: 'school_manager_review',
    }),
    'forbidden',
  );
});

test('staleReturnPolicyForInactiveInstance — cancelled already at school is noop', () => {
  assert.equal(staleReturnPolicyForInactiveInstance('already_at_school'), 'noop_success');
  assert.equal(staleReturnPolicyForInactiveInstance('parent_wizard'), 'fail_not_active');
  assert.equal(staleReturnPolicyForInactiveInstance('forbidden'), 'fail_not_active');
});

test('mergeRuntimeContextForStaleReturn prefers override', () => {
  const withOverride = mergeRuntimeContextForStaleReturn({
    prevContext: { formData: { a: 1 } },
    formDataOverride: { selectedSchoolName: 'محسنین' },
    reason: 'unit',
    atIso: '2026-07-31T00:00:00.000Z',
  });
  assert.equal(withOverride.formDataSource, 'override');
  assert.equal(
    (withOverride.runtimeContext.formData as { selectedSchoolName?: string }).selectedSchoolName,
    'محسنین',
  );

  const existing = mergeRuntimeContextForStaleReturn({
    prevContext: { formData: { a: 1 } },
    formDataOverride: null,
    atIso: '2026-07-31T00:00:00.000Z',
  });
  assert.equal(existing.formDataSource, 'existing');
  assert.equal((existing.runtimeContext.formData as { a?: number }).a, 1);
});
