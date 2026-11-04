import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeTimingPermissionDraftItems } from './timingPermissionDraftSanitize.js';

test('sanitizeTimingPermissionDraftItems — strips forged workflow state from client', () => {
  const out = sanitizeTimingPermissionDraftItems([
    {
      id: 'item-1',
      state: 'approved_final',
      currentStage: 9,
      isLocked: true,
      permitNumber: 'FORGED',
      issuedAt: '2026-01-01',
      periodType: 'summer',
      locationScope: 'inside',
    },
  ]);
  assert.equal(out[0]?.state, 'draft_stage_1');
  assert.equal(out[0]?.currentStage, 1);
  assert.equal(out[0]?.isLocked, false);
  assert.equal(out[0]?.permitNumber, undefined);
  assert.equal(out[0]?.issuedAt, undefined);
  assert.equal(out[0]?.periodType, 'summer');
});
