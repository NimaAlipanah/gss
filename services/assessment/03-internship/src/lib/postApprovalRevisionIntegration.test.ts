/**
 * ماتریس یکپارچگی ویرایش پس از تأیید بین فرایندهای کارورزی.
 * هدف: سیاست‌ها، گیت‌های متقاطع، و قرارداد fail-closed با هم سازگار بمانند.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateGradePostCompletionActions } from './classGradePostCompletion.js';
import {
  defaultInternshipRuntimePoliciesDocument,
  resolvePostApprovalGradeRevisionParams,
  resolvePostApprovalLocationRevisionParams,
  resolvePostApprovalStaffRevisionParams,
  resolvePostApprovalTimingPermitRevisionParams,
} from './internshipRuntimePolicies.js';
import {
  CLASSIFICATION_FLOW_KEY,
} from './classificationFlowKeys.js';
import { GRADE_SUBMISSION_FLOW_KEY } from './classGradeFlowKeys.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from './locationFlowKeys.js';
import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from './staffAssignmentFlowKeys.js';
import {
  evaluateLocationPostCompletionActions,
  LOCATION_POST_COMPLETION_GRADES_LOCKED_FA,
} from './locationPostCompletion.js';
import { evaluateStaffPostCompletionActions } from './staffAssignmentPostCompletion.js';
import {
  evaluatePostCompletionActions,
  type PermitItemDependencySnapshot,
} from './timingPermitItemPostCompletion.js';
import { canManagerEditStaffAssignmentProfile } from './staffAssignmentFlowKeys.js';
import { toApprovedAdminHourExportItem } from './courseAdminStaffAssignmentsRepo.js';

const POLICY_ON = { enabled: true, requireReason: true } as const;

function timingDeps(
  partial: Partial<PermitItemDependencySnapshot> = {},
): PermitItemDependencySnapshot {
  return {
    coursePermissionId: 'case:item',
    classes: [],
    draftClassCount: 0,
    confirmedClassCount: 0,
    hasHourAllocation: false,
    hasGradeActivity: false,
    hasGradesFinalized: false,
    gradeFinalClassCount: 0,
    ...partial,
  };
}

test('همهٔ فرایندهای دارای ویرایش پس از تأیید — پیش‌فرض ستاد خاموش و fail-closed', () => {
  const doc = defaultInternshipRuntimePoliciesDocument();

  const staff = resolvePostApprovalStaffRevisionParams(doc);
  const grade = resolvePostApprovalGradeRevisionParams(doc);
  const location = resolvePostApprovalLocationRevisionParams(doc);
  const timing = resolvePostApprovalTimingPermitRevisionParams(doc);

  for (const p of [staff, grade, location, timing]) {
    assert.equal(p.enabled, false);
    assert.equal(p.requireReason, true);
  }

  assert.equal(grade.supersedeCertificates, true);
  assert.equal(timing.allowRevoke, false);

  // کلاس‌بندی ویرایش پس از تأیید ندارد
  assert.equal(doc[CLASSIFICATION_FLOW_KEY]?.businessParams?.postApprovalRevision, undefined);

  assert.ok(doc[STAFF_ASSIGNMENT_FLOW_KEY]);
  assert.ok(doc[GRADE_SUBMISSION_FLOW_KEY]);
  assert.ok(doc[LOCATION_REGISTRATION_FLOW_KEY]);
  assert.ok(doc[INTERNSHIP_FLOW_KEY]);
});

test('ماتریس گیت متقاطع — محل در برابر نمرهٔ نهایی', () => {
  const blocked = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: true,
    policy: POLICY_ON,
  });
  assert.equal(blocked.canRevise.allowed, false);
  assert.equal(blocked.canRevise.code, 'GRADES_FINALIZED');
  assert.equal(blocked.canRevise.message, LOCATION_POST_COMPLETION_GRADES_LOCKED_FA);

  const ok = evaluateLocationPostCompletionActions({
    status: 'approved',
    hasGradesFinalized: false,
    policy: POLICY_ON,
  });
  assert.equal(ok.canRevise.allowed, true);
});

test('ماتریس گیت متقاطع — مجوز زمان در برابر تخصیص ساعت زنده و نمره', () => {
  const withHours = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: timingDeps({ hasHourAllocation: true }),
    policy: { enabled: true, requireReason: true, allowRevoke: true },
  });
  assert.equal(withHours.canRequestRevision.allowed, false);
  assert.equal(withHours.canRequestRevision.code, 'BLOCKED_HOURS');

  const withGradeActivity = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: timingDeps({ hasGradeActivity: true }),
    policy: { enabled: true, requireReason: true, allowRevoke: true },
  });
  assert.equal(withGradeActivity.canRequestRevision.allowed, false);
  assert.equal(withGradeActivity.canRequestRevision.code, 'BLOCKED_GRADES');

  const withGradesFinal = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: timingDeps({ hasGradesFinalized: true, gradeFinalClassCount: 1 }),
    policy: { enabled: true, requireReason: true, allowRevoke: true },
  });
  assert.equal(withGradesFinal.canRevoke.allowed, false);
  assert.equal(withGradesFinal.canRevoke.code, 'BLOCKED_GRADES_FINAL');

  const clean = evaluatePostCompletionActions({
    lifecycle: 'completed',
    deps: timingDeps(),
    policy: { enabled: true, requireReason: true, allowRevoke: true },
  });
  assert.equal(clean.canRequestRevision.allowed, true);
  assert.equal(clean.canRevoke.allowed, true);
});

test('ماتریس گیت متقاطع — تخصیص ساعت قفل در برابر ویرایش/خروجی رسمی', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'region_approved',
      region_decision: 'approve',
    }),
    false,
  );

  const revisionOn = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: 1,
    policy: POLICY_ON,
  });
  assert.equal(revisionOn.canRequestRevision.allowed, true);

  // وسط بازنگری پروفایل از وضعیت قفل خارج است → خروجی تأییدشده مهر نمی‌شود
  assert.equal(
    toApprovedAdminHourExportItem({
      profile_id: 'p1',
      course_permission_id: '__school_admin_staff__:1404-1405',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'admin_draft',
      region_decided_at: null,
      personnel_id: 'x',
      personnel_position: 'ADMINISTRATIVE',
      allocated_hours: 10,
    }),
    null,
  );

  assert.ok(
    toApprovedAdminHourExportItem({
      profile_id: 'p1',
      course_permission_id: '__school_admin_staff__:1404-1405',
      school_org_path: '/s/',
      academic_year: '1404-1405',
      workflow_status: 'region_approved',
      region_decided_at: '2026-09-22T00:00:00.000Z',
      personnel_id: 'x',
      personnel_position: 'ADMINISTRATIVE',
      allocated_hours: 10,
    }),
  );
});

test('ماتریس گیت متقاطع — نمرهٔ نهایی قابل بازنگری؛ گواهی وابسته به سیاست', () => {
  const sealed = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_approved',
    latestSnapshotVersion: 2,
    issuedCertificateCount: 3,
    policy: { enabled: true, requireReason: true, supersedeCertificates: true },
  });
  assert.equal(sealed.canRequestRevision.allowed, true);
  assert.equal(sealed.issuedCertificateCount, 3);
  assert.match(sealed.guidance.edit, /گواهی/);

  const openish = evaluateGradePostCompletionActions({
    workflowStatus: 'manager_in_progress',
    latestSnapshotVersion: 2,
    issuedCertificateCount: 0,
    policy: { enabled: true, requireReason: true, supersedeCertificates: true },
  });
  assert.equal(openish.canRequestRevision.allowed, false);
  assert.equal(openish.lifecycle, 'in_progress');
});

test('قرارداد مشترک — وقتی سیاست خاموش است هیچ فرایندی بازنگری نمی‌دهد', () => {
  assert.equal(
    evaluateStaffPostCompletionActions({
      workflowStatus: 'region_approved',
      latestSnapshotVersion: 1,
      policy: { enabled: false, requireReason: true },
    }).canRequestRevision.allowed,
    false,
  );
  assert.equal(
    evaluateGradePostCompletionActions({
      workflowStatus: 'manager_approved',
      latestSnapshotVersion: 1,
      issuedCertificateCount: 0,
      policy: { enabled: false, requireReason: true, supersedeCertificates: true },
    }).canRequestRevision.allowed,
    false,
  );
  assert.equal(
    evaluateLocationPostCompletionActions({
      status: 'approved',
      hasGradesFinalized: false,
      policy: { enabled: false, requireReason: true },
    }).canRevise.allowed,
    false,
  );
  assert.equal(
    evaluatePostCompletionActions({
      lifecycle: 'completed',
      deps: timingDeps(),
      policy: { enabled: false, requireReason: true, allowRevoke: false },
    }).canRequestRevision.allowed,
    false,
  );
});
