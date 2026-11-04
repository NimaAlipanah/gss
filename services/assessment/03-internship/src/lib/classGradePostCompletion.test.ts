import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateGradePostCompletionActions,
  requireNonEmptyGradeRevisionReason,
  GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA,
  GRADE_POST_COMPLETION_NOT_FINAL_FA,
} from './classGradePostCompletion.js';

test('requireNonEmptyGradeRevisionReason — require true', () => {
  assert.equal(requireNonEmptyGradeRevisionReason('ab', true).ok, false);
  assert.equal(requireNonEmptyGradeRevisionReason('علت کافی', true).ok, true);
});

test('requireNonEmptyGradeRevisionReason — require false allows empty', () => {
  assert.equal(requireNonEmptyGradeRevisionReason('', false).ok, true);
});

test('evaluate — not finalized blocked', () => {
  const dto = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_in_progress',
    latestSnapshotVersion: null,
    issuedCertificateCount: 0,
    policy: { enabled: true, requireReason: true, supersedeCertificates: true },
  });
  assert.equal(dto.lifecycle, 'in_progress');
  assert.equal(dto.canRequestRevision.allowed, false);
  assert.equal(dto.canRequestRevision.code, 'NOT_FINALIZED');
  assert.match(dto.canRequestRevision.message, /تأیید نهایی/);
});

test('evaluate — finalized but policy disabled (default fail-closed)', () => {
  const dto = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_approved',
    latestSnapshotVersion: 2,
    issuedCertificateCount: 3,
    policy: { enabled: false, requireReason: true, supersedeCertificates: true },
  });
  assert.equal(dto.lifecycle, 'finalized');
  assert.equal(dto.canRequestRevision.allowed, false);
  assert.equal(dto.canRequestRevision.code, 'DISABLED_BY_POLICY');
  assert.equal(dto.canRequestRevision.message, GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA);
  assert.equal(dto.latestSnapshotVersion, 2);
  assert.equal(dto.issuedCertificateCount, 3);
});

test('evaluate — finalized + policy enabled allows revision', () => {
  const dto = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_approved',
    latestSnapshotVersion: 1,
    issuedCertificateCount: 2,
    policy: { enabled: true, requireReason: true, supersedeCertificates: true },
  });
  assert.equal(dto.canRequestRevision.allowed, true);
  assert.match(dto.guidance.edit, /تأیید و ثبت نهایی/);
  assert.match(dto.guidance.edit, /گواهی/);
  assert.equal(/اسنپ|snapshot/i.test(dto.guidance.edit), false);
});

test('evaluate — missing policy defaults disabled', () => {
  const dto = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_approved',
    latestSnapshotVersion: 1,
    issuedCertificateCount: 0,
    policy: null,
  });
  assert.equal(dto.canRequestRevision.allowed, false);
  assert.equal(dto.canRequestRevision.message, GRADE_POST_COMPLETION_DISABLED_BY_POLICY_FA);
  assert.equal(GRADE_POST_COMPLETION_NOT_FINAL_FA.length > 10, true);
});
