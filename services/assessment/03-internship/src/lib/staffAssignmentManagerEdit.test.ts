import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canManagerEditStaffAssignmentProfile,
  hasStaffAssignmentRegionDecision,
} from './staffAssignmentFlowKeys.js';

test('canManagerEdit — اجازه در admin_draft', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({ workflow_status: 'admin_draft', region_decision: null }),
    true,
  );
});

test('canManagerEdit — اجازه در صف منطقه قبل از تصمیم', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    true,
  );
});

test('canManagerEdit — بعد از تصمیم منطقه حتی اگر هنوز submitted_to_region باشد مسدود است', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: 'return',
    }),
    false,
  );
});

test('canManagerEdit — بعد از تأیید منطقه مسدود است', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'region_approved',
      region_decision: 'approve',
    }),
    false,
  );
});

test('canManagerEdit — بعد از بازگشت منطقه مجاز است', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'region_returned',
      region_decision: 'return',
    }),
    true,
  );
});

test('hasStaffAssignmentRegionDecision — فاصله را بی‌تصمیم می‌داند', () => {
  assert.equal(hasStaffAssignmentRegionDecision({ region_decision: '  ' }), false);
});

test('hasStaffAssignmentRegionDecision — approve/return را تشخیص می‌دهد', () => {
  assert.equal(hasStaffAssignmentRegionDecision({ region_decision: 'approve' }), true);
  assert.equal(hasStaffAssignmentRegionDecision({ region_decision: 'return' }), true);
});
