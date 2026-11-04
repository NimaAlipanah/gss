import assert from 'node:assert/strict';
import test from 'node:test';
import {
  caseBelongsToActiveSchool,
  classificationLocationScopeLabel,
  classificationPeriodTypeLabel,
  isUsableTimingCaseStatus,
  parseCoursePermissionId,
} from './classClassificationRepo.js';
import {
  classificationSubjectId,
  parseClassificationSubjectId,
} from './classificationFlowKeys.js';
import { isClassificationFlowTerminal } from './classificationFlowService.js';

test('caseBelongsToActiveSchool — school path / name, never manager-only', () => {
  assert.equal(
    caseBelongsToActiveSchool(
      { school: 'مدرسه الف' },
      'مدرسه الف',
      { schoolOrgPath: 'IR2O2/a/b/c', caseSchoolOrgPath: 'IR2O2/a/b/c' },
    ),
    true,
  );
  assert.equal(
    caseBelongsToActiveSchool(
      { school: 'مدرسه ب' },
      'مدرسه الف',
      { schoolOrgPath: 'IR2O2/a/b/c', caseSchoolOrgPath: 'IR2O2/a/b/d' },
    ),
    false,
  );
  assert.equal(
    caseBelongsToActiveSchool({ school: 'مدرسه الف' }, 'مدرسه الف'),
    true,
  );
  assert.equal(
    caseBelongsToActiveSchool({ school: 'مدرسه ب' }, 'مدرسه الف'),
    false,
  );
  // path wins over display name mismatch
  assert.equal(
    caseBelongsToActiveSchool(
      { school: 'نام اشتباه' },
      'مدرسه الف',
      { schoolOrgPath: 'IR2O2/a/b/c', caseSchoolOrgPath: 'IR2O2/a/b/c' },
    ),
    true,
  );
});

test('isUsableTimingCaseStatus — positive permit statuses only', () => {
  assert.equal(isUsableTimingCaseStatus('approved'), true);
  assert.equal(isUsableTimingCaseStatus('issued'), true);
  assert.equal(isUsableTimingCaseStatus('registered'), true);
  assert.equal(isUsableTimingCaseStatus('in_progress'), true);
  assert.equal(isUsableTimingCaseStatus('active'), true);
  assert.equal(isUsableTimingCaseStatus('draft'), false);
  assert.equal(isUsableTimingCaseStatus('rejected'), false);
  assert.equal(isUsableTimingCaseStatus('cancelled'), false);
  assert.equal(isUsableTimingCaseStatus(''), false);
});

test('parseCoursePermissionId — timing:item composite key', () => {
  assert.deepEqual(parseCoursePermissionId('tp-1:item-2'), {
    timingPermissionId: 'tp-1',
    permissionItemId: 'item-2',
  });
  assert.equal(parseCoursePermissionId('invalid'), null);
  assert.equal(parseCoursePermissionId(':item'), null);
});

test('classification labels', () => {
  assert.equal(classificationPeriodTypeLabel('summer'), 'تابستان');
  assert.equal(classificationLocationScopeLabel('inside_school'), 'داخل هنرستان');
});

test('classification flow subject id', () => {
  const id = '550e8400-e29b-41d4-a716-446655440000';
  assert.equal(classificationSubjectId(id), `oc:${id}`);
  assert.equal(parseClassificationSubjectId(`oc:${id}`), id);
  assert.equal(parseClassificationSubjectId('bad'), null);
});

test('isClassificationFlowTerminal — draft saved is terminal', () => {
  assert.equal(
    isClassificationFlowTerminal({
      instance: {
        id: 'fi-1',
        currentNode: 'end_draft_saved',
        status: 'ACTIVE',
        subjectId: 'oc:550e8400-e29b-41d4-a716-446655440000',
      },
      currentNodeInfo: null,
    }),
    true,
  );
});

test('isClassificationFlowTerminal — classification_complete is terminal', () => {
  assert.equal(
    isClassificationFlowTerminal({
      instance: {
        id: 'fi-1',
        currentNode: 'end_classification_complete',
        status: 'ACTIVE',
        subjectId: 'oc:550e8400-e29b-41d4-a716-446655440000',
      },
      currentNodeInfo: null,
    }),
    true,
  );
});

test('isClassificationFlowTerminal — ready_for_staff is terminal', () => {
  assert.equal(
    isClassificationFlowTerminal({
      instance: {
        id: 'fi-1',
        currentNode: 'end_class_ready_for_staff',
        status: 'ACTIVE',
        subjectId: 'oc:550e8400-e29b-41d4-a716-446655440000',
      },
      currentNodeInfo: null,
    }),
    true,
  );
  assert.equal(
    isClassificationFlowTerminal({
      instance: {
        id: 'fi-1',
        currentNode: 'step_select_course',
        status: 'ACTIVE',
        subjectId: 'oc:550e8400-e29b-41d4-a716-446655440000',
      },
      currentNodeInfo: { type: 'task.form' },
    }),
    false,
  );
});
