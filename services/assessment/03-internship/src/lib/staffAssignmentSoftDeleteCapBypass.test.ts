/**
 * Soft-delete باید ساعت تخصیص را با سقف زنده reconcile کند تا منطقه بلاک نشود.
 * finalize همچنان revalidate دارد (defense-in-depth).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertOperationalClassDeletable } from './operationalClassDelete.js';
import { canManagerEditStaffAssignmentProfile } from './staffAssignmentFlowKeys.js';
import { DEFAULT_STAFF_HOUR_CAP } from './internshipRuntimePolicies.js';
import { scaleAdminAllocatedHoursToCap } from './staffAssignmentHoursReconcile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function liveHourCapTotal(studentCountInside: number, studentCountOutside = 0): number {
  const hourCapInside =
    Math.round(studentCountInside * DEFAULT_STAFF_HOUR_CAP.insideMultiplier * 100) / 100;
  const hourCapOutside =
    Math.round(studentCountOutside * DEFAULT_STAFF_HOUR_CAP.outsideMultiplier * 100) / 100;
  return Math.round((hourCapInside + hourCapOutside) * 100) / 100;
}

test('soft-delete path: manager may delete completed class while pending region', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    true,
  );
  const gate = assertOperationalClassDeletable(
    { status: 'active', classification_complete: true, created_by: 'manager-1' },
    'manager-1',
    { allowSchoolStaff: true },
  );
  assert.equal(gate.ok, true);
});

test('soft-delete reconcile: allocated hours shrink to live cap so region is not blocked', () => {
  const liveCapAfterSoftDelete = liveHourCapTotal(20); // 18
  const reconciled = scaleAdminAllocatedHoursToCap(
    [{ personnelId: 'a', personnelPosition: 'MANAGER', employeeId: '1', allocatedHours: 36 }],
    liveCapAfterSoftDelete,
  );
  assert.equal(reconciled.scaled, true);
  assert.equal(reconciled.allocated, 18);
  assert.ok(reconciled.allocated <= liveCapAfterSoftDelete);
});

test('wiring: softDelete calls hour reconcile; finalize still revalidates', () => {
  const softSrc = readFileSync(path.join(__dirname, 'operationalClassesRepo.ts'), 'utf8');
  const finalizeSrc = readFileSync(path.join(__dirname, 'staffAssignmentRegionFinalize.ts'), 'utf8');
  const reconcileSrc = readFileSync(path.join(__dirname, 'staffAssignmentHoursReconcile.ts'), 'utf8');

  assert.match(softSrc, /reconcileStaffAssignmentHoursAfterClassSoftDelete/);
  assert.match(reconcileSrc, /scaleAdminAllocatedHoursToCap/);
  assert.match(finalizeSrc, /assertAdminStaffLinesReadyForRegionFinalize/);
});
