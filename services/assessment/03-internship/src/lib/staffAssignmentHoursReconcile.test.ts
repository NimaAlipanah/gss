import assert from 'node:assert/strict';
import test from 'node:test';
import { scaleAdminAllocatedHoursToCap } from './staffAssignmentHoursReconcile.js';

test('scaleAdminAllocatedHoursToCap — within cap unchanged', () => {
  const out = scaleAdminAllocatedHoursToCap(
    [
      { personnelId: 'a', personnelPosition: 'MANAGER', employeeId: '1', allocatedHours: 10 },
      { personnelId: 'b', personnelPosition: 'DEPUTY', employeeId: '2', allocatedHours: 8 },
    ],
    18,
  );
  assert.equal(out.scaled, false);
  assert.equal(out.allocated, 18);
  assert.equal(out.lines.length, 2);
});

test('scaleAdminAllocatedHoursToCap — proportional shrink when over cap', () => {
  const out = scaleAdminAllocatedHoursToCap(
    [
      { personnelId: 'a', personnelPosition: 'MANAGER', employeeId: '1', allocatedHours: 24 },
      { personnelId: 'b', personnelPosition: 'DEPUTY', employeeId: '2', allocatedHours: 12 },
    ],
    18,
  );
  assert.equal(out.scaled, true);
  assert.ok(out.allocated <= 18 + 1e-9);
  assert.equal(out.allocated, 18);
  // 24:12 = 2:1 → 12:6
  const byId = Object.fromEntries(out.lines.map((l) => [l.personnelId, l.allocatedHours]));
  assert.equal(byId.a, 12);
  assert.equal(byId.b, 6);
});

test('scaleAdminAllocatedHoursToCap — zero cap clears lines', () => {
  const out = scaleAdminAllocatedHoursToCap(
    [{ personnelId: 'a', personnelPosition: 'MANAGER', employeeId: '1', allocatedHours: 36 }],
    0,
  );
  assert.equal(out.scaled, true);
  assert.equal(out.allocated, 0);
  assert.equal(out.lines.length, 0);
});

test('scaleAdminAllocatedHoursToCap — soft-delete attack scenario 36 → 18', () => {
  const out = scaleAdminAllocatedHoursToCap(
    [{ personnelId: 'a', personnelPosition: 'MANAGER', employeeId: '1', allocatedHours: 36 }],
    18,
  );
  assert.equal(out.scaled, true);
  assert.equal(out.allocated, 18);
  assert.equal(out.lines[0]?.allocatedHours, 18);
});
