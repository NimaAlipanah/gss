import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canReopenFlowInstanceForParentSchoolRetry,
  clearSchoolSelectionFromFormData,
  findSchoolSelectionNodeId,
  mustReactivateFlowInstanceForParentSchoolRetry,
  PARENT_RETRY_CLEAR_FORM_DATA_KEYS,
  PREREG_SCHOOL_SELECTION_FORM_KEY,
} from './parentRetryAfterSchoolRejectLogic.js';

test('canReopenFlowInstanceForParentSchoolRetry — ACTIVE / COMPLETED / CANCELLED', () => {
  assert.equal(canReopenFlowInstanceForParentSchoolRetry('ACTIVE'), true);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry('COMPLETED'), true);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry('CANCELLED'), true);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry('completed'), true);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry('SUSPENDED'), false);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry(''), false);
  assert.equal(canReopenFlowInstanceForParentSchoolRetry(null), false);
});

test('mustReactivateFlowInstanceForParentSchoolRetry — only closed statuses', () => {
  assert.equal(mustReactivateFlowInstanceForParentSchoolRetry('ACTIVE'), false);
  assert.equal(mustReactivateFlowInstanceForParentSchoolRetry('COMPLETED'), true);
  assert.equal(mustReactivateFlowInstanceForParentSchoolRetry('CANCELLED'), true);
  assert.equal(mustReactivateFlowInstanceForParentSchoolRetry('SUSPENDED'), false);
});

test('findSchoolSelectionNodeId — finds wizard_04 form node', () => {
  const nodes = {
    flow_start: { type: 'task.start' },
    parent_school_selection_form: {
      type: 'task.form',
      formKey: PREREG_SCHOOL_SELECTION_FORM_KEY,
      assignedRole: 'PARENT',
    },
    school_manager_review: {
      type: 'task.form',
      formKey: 'pre_registration.school_manager_review',
    },
    completed_rejected: { type: 'task.end' },
  };
  assert.equal(findSchoolSelectionNodeId(nodes), 'parent_school_selection_form');
});

test('findSchoolSelectionNodeId — reads config.formKey fallback', () => {
  const nodes = {
    school_pick: {
      type: 'task.form',
      config: { formKey: PREREG_SCHOOL_SELECTION_FORM_KEY },
    },
  };
  assert.equal(findSchoolSelectionNodeId(nodes), 'school_pick');
});

test('findSchoolSelectionNodeId — missing node', () => {
  assert.equal(findSchoolSelectionNodeId({ end: { type: 'task.end' } }), null);
});

test('clearSchoolSelectionFromFormData — strips school fields, keeps student data', () => {
  const cleared = clearSchoolSelectionFromFormData({
    studentNationalId: '9990006024',
    studentFirstName: 'مهرسانا',
    selectedSchoolId: 'IR2O2OxOyOz',
    selectedSchoolName: 'نبوت',
    selectedSchoolLocalId: '85725901',
    schoolSelectionConfirmed: true,
    schoolProvinceName: 'تهران',
    registrationTrack: 'PUBLIC',
  });
  assert.equal(cleared.studentNationalId, '9990006024');
  assert.equal(cleared.studentFirstName, 'مهرسانا');
  assert.equal(cleared.registrationTrack, 'PUBLIC');
  for (const k of PARENT_RETRY_CLEAR_FORM_DATA_KEYS) {
    assert.equal(Object.prototype.hasOwnProperty.call(cleared, k), false, `expected cleared: ${k}`);
  }
});

/**
 * سناریوی گزارش‌شده: رد مدرسه → COMPLETED روی completed_rejected
 * → والد «انتخاب مدرسه جدید» → باید reopenable + reactivation باشد.
 */
test('scenario: school reject COMPLETED is reopenable and needs reactivation', () => {
  const flowStatusAfterRejectSubmit = 'COMPLETED';
  assert.equal(canReopenFlowInstanceForParentSchoolRetry(flowStatusAfterRejectSubmit), true);
  assert.equal(mustReactivateFlowInstanceForParentSchoolRetry(flowStatusAfterRejectSubmit), true);

  const nodes = {
    parent_school_selection_form: {
      type: 'task.form',
      formKey: 'pre_registration.wizard_04_school_selection',
    },
    school_manager_review: {
      type: 'task.form',
      formKey: 'pre_registration.school_manager_review',
    },
    completed_rejected: { type: 'task.end' },
  };
  assert.equal(findSchoolSelectionNodeId(nodes), 'parent_school_selection_form');
});
