import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  canManagerEditStaffAssignmentProfile,
  hasStaffAssignmentRegionDecision,
  isStaleReturnDecisionOnRegionQueue,
  shouldForceSchoolEditAfterReturn,
  shouldPreserveReturnedDomainAgainstFlowView,
  staleReturnDecisionRepair,
  staffAutoLoopEntry,
  staffFlowNodeLoopAction,
  staffStuckFinalizeHealTarget,
} from './staffAssignmentFlowKeys.js';
import {
  SQL_MIRROR_BLOCKS_REGION_QUEUE,
  SQL_PROFILE_NOT_FINAL_LOCKED_WHERE,
  SQL_PROFILE_QUEUE_FOR_REGION_SET,
} from './staffAssignmentProfileLock.js';
import { managerSaveNeedsConcurrencyLock } from './staffAssignmentManagerSave.js';

test('managerSaveNeedsConcurrencyLock — در صف منطقه بدون تصمیم قفل می‌شود', () => {
  assert.equal(
    managerSaveNeedsConcurrencyLock({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    true,
  );
});

test('managerSaveNeedsConcurrencyLock — بعد از تصمیم منطقه قفل ذخیره لازم نیست', () => {
  assert.equal(
    managerSaveNeedsConcurrencyLock({
      workflow_status: 'submitted_to_region',
      region_decision: 'approve',
    }),
    false,
  );
  assert.equal(
    managerSaveNeedsConcurrencyLock({
      workflow_status: 'region_approved',
      region_decision: 'approve',
    }),
    false,
  );
});

test('managerSaveNeedsConcurrencyLock — پیش‌نویس قفل ذخیره ندارد', () => {
  assert.equal(
    managerSaveNeedsConcurrencyLock({
      workflow_status: 'admin_draft',
      region_decision: null,
    }),
    false,
  );
});

test('canManagerEdit — در صف منطقه قبل از تصمیم مجاز است', () => {
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    true,
  );
});

test('stuck finalize — پروندهٔ برگشتی به فرم اصلاح مدرسه برمی‌گردد (نه finalize)', () => {
  assert.equal(
    staffStuckFinalizeHealTarget({ workflow_status: 'region_returned', region_status: 'returned' }),
    'school_edit_after_return',
  );
});

test('stuck finalize — APPROVE ناموفق در صف منطقه به region_review برمی‌گردد (مدیر تأیید نمی‌کند)', () => {
  assert.equal(
    staffStuckFinalizeHealTarget({ workflow_status: 'submitted_to_region', region_status: 'pending' }),
    'region_review',
  );
});

test('stuck finalize — فقط پروندهٔ واقعاً تأییدشده از finalize عبور می‌کند', () => {
  assert.equal(
    staffStuckFinalizeHealTarget({ workflow_status: 'region_approved', region_status: 'approved' }),
    'advance',
  );
  assert.equal(
    staffStuckFinalizeHealTarget({ workflow_status: 'region_approved', region_status: 'pending' }),
    null,
  );
  assert.equal(staffStuckFinalizeHealTarget({ workflow_status: 'admin_draft' }), null);
});

test('canManagerEdit — به محض وجود تصمیم منطقه مسدود است', () => {
  assert.equal(hasStaffAssignmentRegionDecision({ region_decision: 'approve' }), true);
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: 'approve',
    }),
    false,
  );
});

test('ارسال مجدد با region_decision=return روی صف منطقه تصمیم کهنه است', () => {
  assert.equal(
    isStaleReturnDecisionOnRegionQueue({
      workflow_status: 'submitted_to_region',
      region_decision: 'return',
    }),
    true,
  );
  assert.equal(
    isStaleReturnDecisionOnRegionQueue({
      workflow_status: 'region_returned',
      region_decision: 'return',
    }),
    false,
  );
  assert.equal(
    isStaleReturnDecisionOnRegionQueue({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    false,
  );
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: 'return',
    }),
    false,
  );
});

test('ترمیم صف منطقه با تصمیم بازگشت — بازگشتِ جدیدتر به مدیر برمی‌گردد، ارسال جدیدتر در صف می‌ماند', () => {
  assert.equal(
    staleReturnDecisionRepair({
      regionDecidedAt: '2026-10-10T10:00:00Z',
      lastSubmittedAt: '2026-10-10T09:00:00Z',
    }),
    'returned',
  );
  assert.equal(
    staleReturnDecisionRepair({
      regionDecidedAt: '2026-10-10T10:00:00Z',
      lastSubmittedAt: '2026-10-10T11:00:00Z',
    }),
    'requeue',
  );
  assert.equal(
    staleReturnDecisionRepair({ regionDecidedAt: '2026-10-10T10:00:00Z', lastSubmittedAt: null }),
    'returned',
  );
  assert.equal(
    staleReturnDecisionRepair({ regionDecidedAt: null, lastSubmittedAt: '2026-10-10T11:00:00Z' }),
    'returned',
  );
});

test('آینهٔ فلو پروندهٔ برگشتی یا تصمیم‌دار را به صف منطقه برنمی‌گرداند (شرط اتمیک در UPDATE)', () => {
  assert.match(SQL_MIRROR_BLOCKS_REGION_QUEUE, /\$7::text = 'submitted_to_region'/);
  assert.match(SQL_MIRROR_BLOCKS_REGION_QUEUE, /workflow_status = 'region_returned'/);
  assert.match(SQL_MIRROR_BLOCKS_REGION_QUEUE, /region_decision/);
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const flowSrc = readFileSync(path.join(dir, 'staffAssignmentFlowService.ts'), 'utf8');
  const mirror = flowSrc.slice(
    flowSrc.indexOf('export async function updateProfileFlowMirror'),
    flowSrc.indexOf('export async function clearProfileFlowInstance'),
  );
  assert.equal((mirror.match(/SQL_MIRROR_BLOCKS_REGION_QUEUE/g) ?? []).length, 3);
  assert.doesNotMatch(mirror, /workflow_status = COALESCE\(\$7, workflow_status\),/);
  const routeSrc = readFileSync(path.join(dir, '../routes/courseStaffProfiles.ts'), 'utf8');
  const loader = routeSrc.slice(
    routeSrc.indexOf('async function loadProfileForRequest'),
    routeSrc.indexOf('function parseAdminLines'),
  );
  assert.equal((loader.match(/repairStaleReturnDecisionOnRegionQueue/g) ?? []).length, 2);
});

test('بازگشت از مسیر فلو رویداد region_returned را یک‌بار در هر چرخهٔ ارسال ثبت می‌کند', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const flowSrc = readFileSync(path.join(dir, 'staffAssignmentFlowService.ts'), 'utf8');
  const drive = flowSrc.slice(
    flowSrc.indexOf('export async function driveStaffAssignmentRegionDecision'),
    flowSrc.indexOf('export async function driveStaffAssignmentRegionDecision') + 6000,
  );
  assert.match(drive, /recordFlowDrivenRegionReturn\(/);
  assert.doesNotMatch(drive, /str\(fresh\.region_comment\) !== str\(meta\.comment\)/);
  const finalizeSrc = readFileSync(path.join(dir, 'staffAssignmentRegionFinalize.ts'), 'utf8');
  const cycleSql = finalizeSrc.slice(
    finalizeSrc.indexOf('export const SQL_REGION_RETURN_EVENT_IN_CURRENT_CYCLE'),
    finalizeSrc.indexOf('export async function recordFlowDrivenRegionReturn'),
  );
  assert.match(cycleSql, /r\.action = 'region_returned'/);
  assert.match(cycleSql, /s\.action = 'submitted_to_region'/);
  const recorder = finalizeSrc.slice(finalizeSrc.indexOf('export async function recordFlowDrivenRegionReturn'));
  assert.match(recorder, /runWithLockedStaffAssignmentProfile/);
  assert.match(recorder, /appendCourseStaffAssignmentEvent\([\s\S]*?client,\s*\)/);
});

test('برگشت دامنه با فلو روی region_review/finalize باید به فرم اصلاح برود', () => {
  assert.equal(
    shouldForceSchoolEditAfterReturn({
      workflowStatus: 'region_returned',
      flowNode: 'region_review',
    }),
    true,
  );
  assert.equal(
    shouldForceSchoolEditAfterReturn({
      workflowStatus: 'region_returned',
      flowNode: 'finalize_assignment',
    }),
    true,
  );
  assert.equal(
    shouldForceSchoolEditAfterReturn({
      workflowStatus: 'region_returned',
      flowNode: 'school_edit_after_return',
    }),
    false,
  );
  assert.equal(
    shouldPreserveReturnedDomainAgainstFlowView({
      domainWorkflowStatus: 'region_returned',
      flowWorkflowStatus: 'submitted_to_region',
    }),
    true,
  );
  assert.equal(
    shouldPreserveReturnedDomainAgainstFlowView({
      domainWorkflowStatus: 'region_returned',
      flowWorkflowStatus: 'region_returned',
    }),
    false,
  );
});

test('heal روی finalize نود انسانی را دوباره pump نمی‌کند', () => {
  assert.equal(staffAutoLoopEntry('finalize_assignment'), 'finalize');
  assert.equal(staffAutoLoopEntry('school_edit_after_return'), 'stop');
  assert.equal(staffAutoLoopEntry('region_review'), 'stop');
  assert.equal(staffAutoLoopEntry('notify_region_assigned'), 'pump');

  assert.equal(staffFlowNodeLoopAction('finalize_assignment', 'region_review'), 'stop');
  assert.equal(staffFlowNodeLoopAction('finalize_assignment', 'school_edit_after_return'), 'stop');
  assert.equal(staffFlowNodeLoopAction('finalize_assignment', 'finalize_assignment'), 'stop');
  assert.equal(staffFlowNodeLoopAction('finalize_assignment', 'end_region_approved'), 'stop');
  assert.equal(staffFlowNodeLoopAction('finalize_assignment', 'notify_region_assigned'), 'continue');
});

test('حتی اگر pump نود برگشتی را به finalize برگرداند، حلقه همان‌جا می‌ایستد', () => {
  const pumpBack = (node: string) => (node === 'region_review' ? 'finalize_assignment' : node);
  let node = 'finalize_assignment';
  let pumps = 0;
  for (let i = 0; i < 28; i++) {
    const entry = staffAutoLoopEntry(node);
    if (entry === 'stop') break;
    if (entry === 'pump') {
      pumps += 1;
      node = pumpBack(node);
      continue;
    }
    const healed = 'region_review';
    if (staffFlowNodeLoopAction(node, healed) === 'stop') {
      node = healed;
      break;
    }
    node = healed;
  }
  assert.equal(node, 'region_review');
  assert.equal(pumps, 0);
});

test('صف منطقه تصمیم بازگشت را خالی می‌کند و پروندهٔ تأییدشده را پایین نمی‌آورد', () => {
  assert.match(SQL_PROFILE_QUEUE_FOR_REGION_SET, /region_decision = NULL/);
  assert.match(SQL_PROFILE_QUEUE_FOR_REGION_SET, /region_decided_at = NULL/);
  assert.match(SQL_PROFILE_NOT_FINAL_LOCKED_WHERE, /region_approved/);
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const flowSrc = readFileSync(path.join(dir, 'staffAssignmentFlowService.ts'), 'utf8');
  const routeSrc = readFileSync(path.join(dir, '../routes/courseStaffProfiles.ts'), 'utf8');
  assert.match(flowSrc, /SQL_PROFILE_QUEUE_FOR_REGION_SET/);
  assert.match(routeSrc, /SQL_PROFILE_QUEUE_FOR_REGION_SET/);
  assert.equal((flowSrc.match(/workflow_status = 'submitted_to_region'/g) ?? []).length, 0);
  assert.match(flowSrc, /staffAutoLoopEntry\(str\(view\.instance\.currentNode\)\)/);
  assert.match(flowSrc, /staffFlowNodeLoopAction\(node, str\(view\?\.instance\.currentNode\)\)/);
});
