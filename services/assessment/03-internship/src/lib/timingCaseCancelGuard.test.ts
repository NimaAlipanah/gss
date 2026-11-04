import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateTimingCaseCancelBlocked } from './timingCaseCancelGuard.js';

test('evaluateTimingCaseCancelBlocked — draft in_progress allowed', () => {
  const out = evaluateTimingCaseCancelBlocked(
    [{ id: '1', state: 'pending_stage_1', currentStage: 1, periodType: 'summer', locationScope: 'inside_school' }],
    'in_progress',
  );
  assert.equal(out.ok, true);
});

test('evaluateTimingCaseCancelBlocked — approved_final item blocked', () => {
  const out = evaluateTimingCaseCancelBlocked(
    [{ id: '1', state: 'approved_final', currentStage: 2, periodType: 'summer', locationScope: 'inside_school', isLocked: true, permitNumber: 'P-1' }],
    'in_progress',
  );
  assert.equal(out.ok, false);
});

test('evaluateTimingCaseCancelBlocked — approved case status blocked', () => {
  const out = evaluateTimingCaseCancelBlocked([], 'approved');
  assert.equal(out.ok, false);
});
