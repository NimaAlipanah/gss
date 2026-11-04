import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStaffAssignmentSubjectId,
  staffAssignmentSubjectId,
} from './staffAssignmentFlowKeys.js';

test('staffAssignmentSubjectId — course+school composite', () => {
  const id = staffAssignmentSubjectId('perm-uuid-1', '/IR/TEH/REG/SCH1');
  assert.equal(id, 'csp:perm-uuid-1@/IR/TEH/REG/SCH1');
});

test('parseStaffAssignmentSubjectId — roundtrip', () => {
  const raw = 'csp:abc-123@/IR/TEH/REG/SCH1';
  const parsed = parseStaffAssignmentSubjectId(raw);
  assert.deepEqual(parsed, {
    coursePermissionId: 'abc-123',
    schoolOrgPath: '/IR/TEH/REG/SCH1',
  });
  assert.equal(
    staffAssignmentSubjectId(parsed!.coursePermissionId, parsed!.schoolOrgPath),
    raw,
  );
});

test('parseStaffAssignmentSubjectId — rejects operational class subject', () => {
  assert.equal(parseStaffAssignmentSubjectId('oc:uuid-here'), null);
});
