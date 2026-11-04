import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isStaffAssignmentFinalLockedStatus,
  STAFF_ASSIGNMENT_APPROVED_STATUS,
} from './staffAssignmentRegionFinalize.js';

test('قفل نهایی — region_approved و aliasهای قدیمی HRM', () => {
  assert.equal(isStaffAssignmentFinalLockedStatus(STAFF_ASSIGNMENT_APPROVED_STATUS), true);
  assert.equal(isStaffAssignmentFinalLockedStatus('submitted_to_hrm'), true);
  assert.equal(isStaffAssignmentFinalLockedStatus('hrm_approved_locked'), true);
  assert.equal(isStaffAssignmentFinalLockedStatus('submitted_to_region'), false);
  assert.equal(isStaffAssignmentFinalLockedStatus('admin_draft'), false);
});
