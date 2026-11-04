import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDirectIssueFinalization,
  isDirectIssueRoute,
  isDirectSubmittedTimingItem,
  isPermitBusinessIssued,
  needsDirectIssueHeal,
  deriveTimingCaseStatus,
} from './timingDirectIssueFinalize.js';
import type { PermissionItem } from './workflow.js';

function item(partial: Partial<PermissionItem> = {}): PermissionItem {
  return {
    id: 'item-1',
    state: 'in_progress',
    currentStage: 1,
    periodType: 'summer',
    locationScope: 'outside_school',
    flowInstanceId: 'flow-1',
    isLocked: false,
    ...partial,
  };
}

test('isDirectIssueRoute — only summer outside', () => {
  assert.equal(isDirectIssueRoute('summer', 'outside_school'), true);
  assert.equal(isDirectIssueRoute('summer', 'inside_school'), false);
  assert.equal(isDirectIssueRoute('during_year', 'outside_school'), false);
});

test('isDirectSubmittedTimingItem — submitted summer outside is terminal for downstream', () => {
  assert.equal(isDirectSubmittedTimingItem(item()), true);
  assert.equal(
    isDirectSubmittedTimingItem(item({ state: 'draft_stage_1', flowInstanceId: '', isLocked: false })),
    false,
  );
  assert.equal(
    isDirectSubmittedTimingItem(
      item({ periodType: 'summer', locationScope: 'inside_school', state: 'in_progress' }),
    ),
    false,
  );
  assert.equal(isDirectSubmittedTimingItem(item({ state: 'rejected_at_any_stage' })), false);
});

test('applyDirectIssueFinalization — locks, numbers, and marks approved_final', () => {
  const out = applyDirectIssueFinalization(item(), { caseId: '11111111-2222-4333-8444-555555555555' });
  assert.equal(out.state, 'approved_final');
  assert.equal(out.isLocked, true);
  assert.equal(out.currentStage, 0);
  assert.ok(String(out.permitNumber || '').startsWith('INT-'));
  assert.ok(String(out.issuedAt || ''));
});

test('applyDirectIssueFinalization — does not rewrite rejected items', () => {
  const rejected = item({ state: 'rejected_at_any_stage' });
  const out = applyDirectIssueFinalization(rejected, { caseId: 'c1' });
  assert.equal(out.state, 'rejected_at_any_stage');
  assert.equal(out.permitNumber, undefined);
});

test('needsDirectIssueHeal — in_progress submitted summer outside', () => {
  assert.equal(needsDirectIssueHeal(item()), true);
  assert.equal(
    needsDirectIssueHeal(
      item({
        state: 'approved_final',
        isLocked: true,
        permitNumber: 'INT-1404-ABCDEFGH',
        issuedAt: '2026-09-21T00:00:00.000Z',
      }),
    ),
    false,
  );
});

test('isPermitBusinessIssued — ISSUED and NO_PERMIT_REQUIRED', () => {
  assert.equal(isPermitBusinessIssued('ISSUED'), true);
  assert.equal(isPermitBusinessIssued('NO_PERMIT_REQUIRED'), true);
  assert.equal(isPermitBusinessIssued('IN_PROGRESS'), false);
});

test('deriveTimingCaseStatus — all locked approved_final is approved', () => {
  assert.equal(
    deriveTimingCaseStatus([
      item({ state: 'approved_final', isLocked: true }),
    ]),
    'approved',
  );
  assert.equal(deriveTimingCaseStatus([item({ isLocked: false })]), 'in_progress');
});
