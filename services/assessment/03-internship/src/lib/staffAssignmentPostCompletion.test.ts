/**
 * ارزیابی سیاست بازنگری تخصیص ساعت — بدون I/O.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateStaffPostCompletionActions,
  mergeStaffAssignmentFormDataPreservingOfficial,
  requireNonEmptyStaffRevisionReason,
  STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA,
  STAFF_POST_COMPLETION_NOT_FINAL_FA,
  STAFF_POST_COMPLETION_REASON_REQUIRED_FA,
  stripStaffOfficialClientMeta,
} from './staffAssignmentPostCompletion.js';

test('سیاست خاموش — پرونده تأییدشده قابل بازنگری نیست', () => {
  const actions = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: 1,
    policy: { enabled: false, requireReason: true },
  });
  assert.equal(actions.lifecycle, 'finalized');
  assert.equal(actions.canRequestRevision.allowed, false);
  assert.equal(actions.canRequestRevision.message, STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA);
});

test('سیاست روشن — فقط بعد از تأیید منطقه', () => {
  const draft = evaluateStaffPostCompletionActions({
    workflowStatus: 'admin_draft',
    latestSnapshotVersion: null,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(draft.canRequestRevision.allowed, false);
  assert.equal(draft.canRequestRevision.message, STAFF_POST_COMPLETION_NOT_FINAL_FA);

  const locked = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: 1,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(locked.canRequestRevision.allowed, true);
  assert.equal(locked.lifecycle, 'finalized');
});

test('سیاست روشن و بدون نسخهٔ اسنپ‌شات — بازنگری بعد از تأیید همچنان مجاز است', () => {
  const actions = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: null,
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(actions.canRequestRevision.allowed, true);
  assert.equal(actions.lifecycle, 'finalized');
});

test('بازنگری باز — درخواست تکراری مسدود است', () => {
  const actions = evaluateStaffPostCompletionActions({
    workflowStatus: 'admin_draft',
    latestSnapshotVersion: 1,
    formData: { postApprovalRevision: { active: true }, approvedAssignmentStale: true },
    policy: { enabled: true, requireReason: true },
  });
  assert.equal(actions.lifecycle, 'revision_open');
  assert.equal(actions.canRequestRevision.allowed, false);
  assert.equal(actions.approvedAssignmentStale, true);
});

test('علت — کمتر از ۳ نویسه رد می‌شود', () => {
  const gate = requireNonEmptyStaffRevisionReason('اب', true);
  assert.equal(gate.ok, false);
  if (!gate.ok) assert.equal(gate.message, STAFF_POST_COMPLETION_REASON_REQUIRED_FA);
});

test('کلاینت نمی‌تواند اسنپ‌شات/بازنگری را جعل یا پاک کند', () => {
  const existing = {
    approvedAssignment: { snapshotVersion: 1, adminStaff: [{ personnelId: 'p1' }] },
    approvedAssignmentStale: true,
    officialSnapshotVersion: 1,
    postApprovalRevision: { active: true, reason: 'اصلاح سقف' },
    note: 'keep-me',
  };
  const merged = mergeStaffAssignmentFormDataPreservingOfficial(
    existing,
    {
      note: 'from-client',
      approvedAssignment: { snapshotVersion: 99, adminStaff: [] },
      approvedAssignmentStale: false,
      postApprovalRevision: { active: false },
      officialSnapshotVersion: 99,
    },
    (base, patch) => ({ ...base, ...patch }),
  );
  assert.equal(merged.note, 'from-client');
  assert.equal((merged.approvedAssignment as { snapshotVersion?: number }).snapshotVersion, 1);
  assert.equal(merged.approvedAssignmentStale, true);
  assert.equal(merged.officialSnapshotVersion, 1);
  assert.equal((merged.postApprovalRevision as { active?: boolean }).active, true);
  assert.equal('approvedAssignment' in stripStaffOfficialClientMeta({ approvedAssignment: {} }), false);
});
