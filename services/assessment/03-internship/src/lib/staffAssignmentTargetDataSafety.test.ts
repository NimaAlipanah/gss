/**
 * ماتریس سلامت تارگت تخصیص ساعت: اسنپ‌شات append-only، خطوط زنده، fail-closed.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  insertStaffApprovedSnapshot,
  snapshotPayloadFromApprovedAssignmentJson,
  STAFF_SNAPSHOT_INSERT_FAILED_FA,
  type StaffApprovedSnapshotPayload,
} from './staffAssignmentApprovedSnapshots.js';

const samplePayload: StaffApprovedSnapshotPayload = {
  approvedAt: '2026-09-21T00:00:00.000Z',
  approvedBy: 'region-1',
  regionComment: 'تأیید',
  schoolOrgPath: '/1/2/3',
  school: 'هنرستان',
  academicYear: '1404-1405',
  coursePermissionId: 'school:1404-1405',
  hourCap: {
    inside: 10,
    outside: 5,
    total: 15,
    allocated: 12,
    individualCap: 146,
    formulaVersion: 'v1',
  },
  adminStaff: [
    {
      personnelId: 'p1',
      personnelPosition: 'ADMINISTRATIVE',
      employeeId: 'e1',
      allocatedHours: 12,
      assignmentId: 'a1',
      status: 'active',
    },
  ],
};

test('اسنپ‌شات — INSERT نسخهٔ بعدی؛ UPDATE روی نسخهٔ قبل وجود ندارد', async () => {
  const sqls: string[] = [];
  const db = {
    query: async (sql: string, params?: unknown[]) => {
      sqls.push(sql);
      if (sql.includes('COALESCE(MAX(version)')) {
        return { rows: [{ version: 2 }], rowCount: 1 };
      }
      if (/INSERT INTO internship\.course_staff_approved_snapshots/i.test(sql)) {
        assert.equal(params?.[1], 2);
        const lines = JSON.parse(String(params?.[5] || '[]')) as Array<{ personnelId?: string }>;
        assert.equal(lines[0]?.personnelId, 'p1');
        assert.match(sql, /INSERT INTO/);
        assert.doesNotMatch(sql, /UPDATE internship\.course_staff_approved_snapshots/i);
        return { rows: [{ version: 2 }], rowCount: 1 };
      }
      throw new Error('unexpected sql: ' + sql);
    },
  };
  const version = await insertStaffApprovedSnapshot({
    profileId: '11111111-1111-1111-1111-111111111111',
    schoolOrgPath: '/1/2/3',
    coursePermissionId: 'school:1404-1405',
    approvedByUserId: 'region-1',
    payload: samplePayload,
    client: db as never,
  });
  assert.equal(version, 2);
  assert.equal(sqls.some((s) => /UPDATE internship\.course_staff_approved_snapshots/i.test(s)), false);
});

test('اسنپ‌شات — شکست INSERT پیام fail-closed می‌دهد', async () => {
  const db = {
    query: async (sql: string) => {
      if (sql.includes('COALESCE(MAX(version)')) {
        return { rows: [{ version: 1 }], rowCount: 1 };
      }
      throw new Error('db down');
    },
  };
  await assert.rejects(
    () =>
      insertStaffApprovedSnapshot({
        profileId: '11111111-1111-1111-1111-111111111111',
        schoolOrgPath: '/1',
        coursePermissionId: 'c',
        approvedByUserId: 'r',
        payload: samplePayload,
        client: db as never,
      }),
    (err: unknown) => err instanceof Error && err.message === STAFF_SNAPSHOT_INSERT_FAILED_FA,
  );
});

test('اسنپ‌شات — JSON تأیید فعلی به payload نسخهٔ تاریخی تبدیل می‌شود', () => {
  const parsed = snapshotPayloadFromApprovedAssignmentJson({
    approvedBy: 'r1',
    hourCap: { total: 20, allocated: 18 },
    adminStaff: [{ personnelId: 'x', allocatedHours: 18, status: 'active' }],
  });
  assert.ok(parsed);
  assert.equal(parsed?.hourCap.total, 20);
  assert.equal(parsed?.adminStaff[0]?.personnelId, 'x');
  assert.equal(snapshotPayloadFromApprovedAssignmentJson(null), null);
});

test('wiring تأیید منطقه: اسنپ‌شات INSERT داخل تراکنش است؛ UPDATE روی جدول اسنپ‌شات نیست', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, 'staffAssignmentRegionFinalize.ts'), 'utf8');
  const fn = src.slice(
    src.indexOf('async function finalizeStaffAssignmentRegionApprovalLocked'),
    src.indexOf('export async function finalizeStaffAssignmentRegionApproval'),
  );
  assert.match(fn, /insertStaffApprovedSnapshot/);
  assert.doesNotMatch(fn, /UPDATE internship\.course_staff_approved_snapshots/);
  assert.doesNotMatch(fn, /DELETE FROM internship\.course_staff_approved_snapshots/);
  assert.doesNotMatch(fn, /DELETE FROM internship\.course_admin_staff_assignments/);
  const insertAt = fn.indexOf('insertStaffApprovedSnapshot');
  const updateProfileAt = fn.indexOf('UPDATE internship.course_staff_assignment_profiles');
  assert.ok(insertAt > 0 && updateProfileAt > insertAt);
});

test('wiring بازنگری: خطوط زنده و اسنپ‌شات حذف نمی‌شوند؛ tracking_code پاک نمی‌شود', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, 'staffAssignmentPostCompletionService.ts'), 'utf8');
  assert.match(src, /preserveOfficialSnapshotIfMissing/);
  assert.match(src, /approvedAssignmentStale:\s*true/);
  assert.match(src, /keepLiveLines:\s*true/);
  assert.match(src, /keepSnapshots:\s*true/);
  assert.match(src, /flowInstanceDeleted:\s*false/);
  assert.doesNotMatch(src, /DELETE FROM internship\.course_staff_approved_snapshots/);
  assert.doesNotMatch(src, /DELETE FROM internship\.course_admin_staff_assignments/);
  assert.doesNotMatch(src, /clearProfileFlowInstance/);
  assert.doesNotMatch(src, /tracking_code = NULL/);
  assert.match(src, /flow_instance_id = NULL/);
});

test('wiring فلو: اینستنس COMPLETED روی پروندهٔ باز را cancel نمی‌کند', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, 'staffAssignmentFlowService.ts'), 'utf8');
  assert.match(src, /isStaffFlowTerminalSuccess\(existingView\) && isStaffAssignmentFinalLockedStatus/);
  assert.match(
    src,
    /isStaffFlowTerminalSuccess\(existingView\) && !isStaffAssignmentFinalLockedStatus/,
  );
});

test('اسکیما: جدول اسنپ‌شات نسخه‌دار و UNIQUE نسخه', () => {
  const dir = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(dir, '../db/index.ts'), 'utf8');
  assert.match(src, /ensureCourseStaffApprovedSnapshotsTable/);
  assert.match(src, /CREATE TABLE IF NOT EXISTS internship\.course_staff_approved_snapshots/);
  assert.match(src, /UNIQUE \(profile_id, version\)/);
});
