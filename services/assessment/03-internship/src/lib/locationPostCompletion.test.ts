import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateLocationPostCompletionActions,
  requireNonEmptyLocationRevisionReason,
  LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA,
  LOCATION_POST_COMPLETION_NOT_APPROVED_FA,
  LOCATION_POST_COMPLETION_GRADES_LOCKED_FA,
} from './locationPostCompletion.js';

test('requireNonEmptyLocationRevisionReason — require true', () => {
  assert.equal(requireNonEmptyLocationRevisionReason('ab', true).ok, false);
  assert.equal(requireNonEmptyLocationRevisionReason('علت کافی', true).ok, true);
});

test('requireNonEmptyLocationRevisionReason — require false allows empty', () => {
  assert.equal(requireNonEmptyLocationRevisionReason('', false).ok, true);
});

test('evaluate — not approved blocked', () => {
  const dto = evaluateLocationPostCompletionActions({
    status: 'submitted',
    hasGradesFinalized: false,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(dto.lifecycle, 'not_approved');
  assert.equal(dto.canRevise.allowed, false);
  assert.equal(dto.canRevise.code, 'NOT_APPROVED');
  assert.equal(dto.canRevise.message, LOCATION_POST_COMPLETION_NOT_APPROVED_FA);
});

test('evaluate — approved but policy disabled', () => {
  const dto = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: false,
    policy: { enabled: false, requireReason: true },
  });
  assert.equal(dto.lifecycle, 'approved');
  assert.equal(dto.canRevise.allowed, false);
  assert.equal(dto.canRevise.code, 'DISABLED_BY_POLICY');
  assert.equal(dto.canRevise.message, LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA);
});

test('evaluate — grades finalized hard block', () => {
  const dto = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: true,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(dto.canRevise.allowed, false);
  assert.equal(dto.canRevise.code, 'GRADES_FINALIZED');
  assert.equal(dto.canRevise.message, LOCATION_POST_COMPLETION_GRADES_LOCKED_FA);
});

test('evaluate — approved + policy enabled allows revise', () => {
  const dto = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: false,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(dto.canRevise.allowed, true);
  assert.match(dto.guidance.edit, /نهایی/);
  assert.equal(/اسنپ|snapshot/i.test(dto.guidance.edit), false);
});

test('evaluate — missing policy defaults disabled', () => {
  const dto = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: false,
    policy: null,
  });
  assert.equal(dto.canRevise.allowed, false);
  assert.equal(dto.canRevise.message, LOCATION_POST_COMPLETION_DISABLED_BY_POLICY_FA);
});
