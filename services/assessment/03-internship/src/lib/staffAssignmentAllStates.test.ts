/**
 * ماتریس همهٔ وضعیت‌ها و مسیرهای تخصیص ساعت — بدون I/O واقعی DB.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION,
  toApprovedAdminHourExportItem,
  type CourseAdminStaffRow,
} from './courseAdminStaffAssignmentsRepo.js';
import {
  defaultInternshipRuntimePoliciesDocument,
  resolvePostApprovalStaffRevisionParams,
} from './internshipRuntimePolicies.js';
import { managerSaveNeedsConcurrencyLock } from './staffAssignmentManagerSave.js';
import {
  buildStaffApprovedSnapshotPayload,
  getLatestStaffApprovedSnapshotVersion,
  insertStaffApprovedSnapshot,
  snapshotPayloadFromApprovedAssignmentJson,
  staffLinesToSnapshotLines,
  STAFF_SNAPSHOT_INSERT_FAILED_FA,
  type StaffApprovedSnapshotPayload,
} from './staffAssignmentApprovedSnapshots.js';
import {
  COURSE_STAFF_WORKFLOW_STATUSES,
  canManagerEditStaffAssignmentProfile,
  isStaffAssignmentFinalLockedStatus,
  STAFF_ASSIGNMENT_APPROVED_STATUS,
  STAFF_ASSIGNMENT_FLOW_KEY,
} from './staffAssignmentFlowKeys.js';
import {
  evaluateStaffPostCompletionActions,
  isStaffPostApprovalRevisionActive,
  mergeStaffAssignmentFormDataPreservingOfficial,
  requireNonEmptyStaffRevisionReason,
  STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA,
  STAFF_POST_COMPLETION_EDIT_GUIDANCE_OK_FA,
  STAFF_POST_COMPLETION_NOT_FINAL_FA,
  STAFF_POST_COMPLETION_REASON_REQUIRED_FA,
  STAFF_POST_COMPLETION_UNLOCKED_FA,
} from './staffAssignmentPostCompletion.js';

const dir = dirname(fileURLToPath(import.meta.url));
const PROFILE_ID = '11111111-1111-1111-1111-111111111111';

const POLICY_ON = { enabled: true, requireReason: true } as const;
const POLICY_OFF = { enabled: false, requireReason: true } as const;

const samplePayload: StaffApprovedSnapshotPayload = {
  approvedAt: '2026-09-21T00:00:00.000Z',
  approvedBy: 'region-1',
  regionComment: 'تأیید',
  schoolOrgPath: '/1/2/3',
  school: 'هنرستان',
  academicYear: '1404-1405',
  coursePermissionId: '__school_admin_staff__:1404-1405',
  hourCap: {
    inside: 18,
    outside: 0,
    total: 18,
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

const sampleLine: CourseAdminStaffRow = {
  id: 'a1',
  profile_id: PROFILE_ID,
  course_permission_id: '__school_admin_staff__:1404-1405',
  school_org_path: '/1/2/3',
  personnel_id: 'p1',
  personnel_position: 'ADMINISTRATIVE',
  employee_id: 'e1',
  allocated_hours: '12',
  workflow_role: 'ADMINISTRATIVE_AGENT',
  status: 'active',
};

function memorySnapshotDb() {
  const store: Array<{ profileId: string; version: number; params: unknown[] }> = [];
  const sqls: string[] = [];
  return {
    store,
    sqls,
    query: async (sql: string, params?: unknown[]) => {
      sqls.push(sql);
      const pid = String(params?.[0] ?? '');
      if (sql.includes('COALESCE(MAX(version)')) {
        const max = store.filter((r) => r.profileId === pid).reduce((m, r) => Math.max(m, r.version), 0);
        return { rows: [{ version: max + 1 }], rowCount: 1 };
      }
      if (/INSERT INTO internship\.course_staff_approved_snapshots/i.test(sql)) {
        assert.doesNotMatch(sql, /UPDATE /i);
        assert.doesNotMatch(sql, /DELETE /i);
        const version = Number(params?.[1]);
        store.push({ profileId: pid, version, params: params || [] });
        return { rows: [{ version }], rowCount: 1 };
      }
      if (/SELECT version FROM internship\.course_staff_approved_snapshots/i.test(sql)) {
        const latest = store
          .filter((r) => r.profileId === pid)
          .sort((a, b) => b.version - a.version)[0];
        return { rows: latest ? [{ version: latest.version }] : [], rowCount: latest ? 1 : 0 };
      }
      if (/SELECT COUNT\(\*\)::int AS n FROM internship\.course_staff_approved_snapshots/i.test(sql)) {
        const n = store.filter((r) => r.profileId === pid).length;
        return { rows: [{ n }], rowCount: 1 };
      }
      throw new Error(`unexpected sql: ${sql}`);
    },
  };
}

function exportItem(status: string, hours: number | string = 12) {
  return toApprovedAdminHourExportItem({
    profile_id: 'prof-1',
    course_permission_id: '__school_admin_staff__:1404-1405',
    school_org_path: '/1/2/3',
    academic_year: '1404-1405',
    workflow_status: status,
    region_decided_at: '2026-09-21T00:00:00.000Z',
    personnel_id: 'p1',
    personnel_position: 'ADMINISTRATIVE',
    employee_id: 'e1',
    allocated_hours: hours,
  });
}

type StatusCase = {
  workflow_status: string;
  region_decision: string | null;
  canEdit: boolean;
  saveNeedsLock: boolean;
  canRevisionWhenPolicyOn: boolean;
  exportOk: boolean;
  locked: boolean;
};

const STATUS_MATRIX: StatusCase[] = [
  {
    workflow_status: 'not_started',
    region_decision: null,
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'eligible',
    region_decision: null,
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'admin_draft',
    region_decision: null,
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'submitted_to_region',
    region_decision: null,
    canEdit: true,
    saveNeedsLock: true,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'submitted_to_region',
    region_decision: 'approve',
    canEdit: false,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'submitted_to_region',
    region_decision: 'return',
    canEdit: false,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'region_returned',
    region_decision: 'return',
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'region_rejected',
    region_decision: 'reject',
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'hrm_rejected',
    region_decision: null,
    canEdit: true,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: false,
    exportOk: false,
    locked: false,
  },
  {
    workflow_status: 'region_approved',
    region_decision: 'approve',
    canEdit: false,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: true,
    exportOk: true,
    locked: true,
  },
  {
    workflow_status: 'submitted_to_hrm',
    region_decision: 'approve',
    canEdit: false,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: true,
    exportOk: true,
    locked: true,
  },
  {
    workflow_status: 'hrm_approved_locked',
    region_decision: 'approve',
    canEdit: false,
    saveNeedsLock: false,
    canRevisionWhenPolicyOn: true,
    exportOk: true,
    locked: true,
  },
];

test('ماتریس وضعیت — هیچ وضعیت F07 از لیست رسمی جا نمانده', () => {
  assert.deepEqual([...COURSE_STAFF_WORKFLOW_STATUSES].sort(), [
    'admin_draft',
    'eligible',
    'hrm_approved_locked',
    'hrm_rejected',
    'not_started',
    'region_approved',
    'region_rejected',
    'region_returned',
    'submitted_to_hrm',
    'submitted_to_region',
  ].sort());
  const covered = new Set(STATUS_MATRIX.map((c) => c.workflow_status));
  for (const st of COURSE_STAFF_WORKFLOW_STATUSES) {
    assert.equal(covered.has(st), true, `وضعیت بدون کیس تست: ${st}`);
  }
});

test('ماتریس وضعیت — ویرایش مدیر، قفل ذخیره، بازنگری، خروجی تأییدشده', () => {
  for (const c of STATUS_MATRIX) {
    const label = `${c.workflow_status}/${c.region_decision ?? 'none'}`;
    assert.equal(
      canManagerEditStaffAssignmentProfile({
        workflow_status: c.workflow_status,
        region_decision: c.region_decision,
      }),
      c.canEdit,
      `edit ${label}`,
    );
    assert.equal(
      managerSaveNeedsConcurrencyLock({
        workflow_status: c.workflow_status,
        region_decision: c.region_decision,
      }),
      c.saveNeedsLock,
      `lock ${label}`,
    );
    assert.equal(
      isStaffAssignmentFinalLockedStatus(c.workflow_status),
      c.locked,
      `locked ${label}`,
    );

    const revisionOff = evaluateStaffPostCompletionActions({
      workflowStatus: c.workflow_status,
      latestSnapshotVersion: c.locked ? 1 : null,
      policy: POLICY_OFF,
    });
    assert.equal(revisionOff.canRequestRevision.allowed, false, `revision-off ${label}`);

    const revisionOn = evaluateStaffPostCompletionActions({
      workflowStatus: c.workflow_status,
      latestSnapshotVersion: c.locked ? 1 : null,
      policy: POLICY_ON,
    });
    assert.equal(
      revisionOn.canRequestRevision.allowed,
      c.canRevisionWhenPolicyOn,
      `revision-on ${label}`,
    );
    if (!c.locked) {
      assert.equal(revisionOn.lifecycle, 'in_progress', `lifecycle ${label}`);
      assert.equal(revisionOn.canRequestRevision.code, 'NOT_FINALIZED', `code ${label}`);
      assert.equal(revisionOn.canRequestRevision.message, STAFF_POST_COMPLETION_NOT_FINAL_FA);
    } else {
      assert.equal(revisionOn.lifecycle, 'finalized', `lifecycle ${label}`);
      assert.equal(revisionOn.canRequestRevision.message, STAFF_POST_COMPLETION_EDIT_GUIDANCE_OK_FA);
      assert.equal(revisionOff.canRequestRevision.code, 'DISABLED_BY_POLICY');
      assert.equal(revisionOff.canRequestRevision.message, STAFF_POST_COMPLETION_DISABLED_BY_POLICY_FA);
    }

    const exported = exportItem(c.workflow_status);
    if (c.exportOk) {
      assert.ok(exported, `export ${label}`);
      assert.equal(exported?.schemaVersion, APPROVED_ADMIN_HOURS_EXPORT_SCHEMA_VERSION);
      assert.equal(exported?.workflowStatus, c.workflow_status);
    } else {
      assert.equal(exported, null, `export-null ${label}`);
    }
  }
});

test('سیاست پیش‌فرض ستاد برای تخصیص ساعت خاموش و علت اجباری است', () => {
  const empty = resolvePostApprovalStaffRevisionParams({});
  assert.equal(empty.enabled, false);
  assert.equal(empty.requireReason, true);

  const defaults = defaultInternshipRuntimePoliciesDocument();
  const staff = resolvePostApprovalStaffRevisionParams(defaults);
  assert.equal(staff.enabled, false);
  assert.equal(staff.requireReason, true);
  assert.equal(defaults[STAFF_ASSIGNMENT_FLOW_KEY]?.businessParams?.postApprovalRevision?.enabled, false);

  const enabledTruth = resolvePostApprovalStaffRevisionParams({
    [STAFF_ASSIGNMENT_FLOW_KEY]: {
      businessParams: { postApprovalRevision: { enabled: true, requireReason: false } },
    },
  });
  assert.equal(enabledTruth.enabled, true);
  assert.equal(enabledTruth.requireReason, false);

  const enabledStringIgnored = resolvePostApprovalStaffRevisionParams({
    [STAFF_ASSIGNMENT_FLOW_KEY]: {
      businessParams: { postApprovalRevision: { enabled: 'true' as unknown as boolean } },
    },
  });
  assert.equal(enabledStringIgnored.enabled, false);
});

test('بازنگری باز — درخواست تکراری در admin_draft و حتی اگر وضعیت هنوز قفل باشد', () => {
  const form = {
    postApprovalRevision: { active: true, reason: 'اصلاح سقف' },
    approvedAssignmentStale: true,
    officialSnapshotVersion: 1,
  };
  for (const status of ['admin_draft', 'region_approved'] as const) {
    const actions = evaluateStaffPostCompletionActions({
      workflowStatus: status,
      latestSnapshotVersion: 1,
      formData: form,
      policy: POLICY_ON,
    });
    assert.equal(actions.lifecycle, 'revision_open');
    assert.equal(actions.canRequestRevision.allowed, false);
    assert.equal(actions.canRequestRevision.code, 'REVISION_ALREADY_OPEN');
    assert.equal(actions.canRequestRevision.message, STAFF_POST_COMPLETION_UNLOCKED_FA);
    assert.equal(actions.approvedAssignmentStale, true);
    assert.equal(isStaffPostApprovalRevisionActive(form), true);
  }
});

test('علت بازنگری — خالی، کوتاه، فاصله، معتبر، و بدون الزام', () => {
  assert.equal(requireNonEmptyStaffRevisionReason('', true).ok, false);
  assert.equal(requireNonEmptyStaffRevisionReason('  ', true).ok, false);
  assert.equal(requireNonEmptyStaffRevisionReason('اب', true).ok, false);
  assert.equal(requireNonEmptyStaffRevisionReason(null, true).ok, false);
  const fail = requireNonEmptyStaffRevisionReason('ab', true);
  if (!fail.ok) assert.equal(fail.message, STAFF_POST_COMPLETION_REASON_REQUIRED_FA);

  const ok = requireNonEmptyStaffRevisionReason('اصلاح سقف ساعت', true);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.reason, 'اصلاح سقف ساعت');

  assert.equal(requireNonEmptyStaffRevisionReason('', false).ok, true);
  assert.equal(requireNonEmptyStaffRevisionReason('  ', false).ok, true);
});

test('کلاینت نمی‌تواند سند رسمی را در هیچ وضعیتی جعل یا پاک کند', () => {
  const existing = {
    approvedAssignment: { snapshotVersion: 1, adminStaff: [{ personnelId: 'p1' }] },
    approvedAssignmentStale: true,
    officialSnapshotVersion: 1,
    postApprovalRevision: { active: true, reason: 'اصلاح سقف' },
    note: 'keep',
  };
  const merged = mergeStaffAssignmentFormDataPreservingOfficial(
    existing,
    {
      note: 'from-client',
      extraField: 2,
      approvedAssignment: { snapshotVersion: 99, adminStaff: [] },
      approvedAssignmentStale: false,
      postApprovalRevision: { active: false },
      officialSnapshotVersion: 99,
    },
    (base, patch) => ({ ...base, ...patch }),
  );
  assert.equal(merged.note, 'from-client');
  assert.equal(merged.extraField, 2);
  assert.equal((merged.approvedAssignment as { snapshotVersion?: number }).snapshotVersion, 1);
  assert.equal(merged.approvedAssignmentStale, true);
  assert.equal(merged.officialSnapshotVersion, 1);
  assert.equal((merged.postApprovalRevision as { active?: boolean }).active, true);

  const fromEmpty = mergeStaffAssignmentFormDataPreservingOfficial(
    null,
    { approvedAssignment: { snapshotVersion: 7 }, note: 'n' },
    (_base, patch) => ({ ...patch }),
  );
  assert.equal(fromEmpty.note, 'n');
  assert.equal('approvedAssignment' in fromEmpty, false);
});

test('خروجی تأییدشده — ساعت صفر/منفی و پیش‌نویس مهر نمی‌شوند', () => {
  assert.equal(exportItem('admin_draft'), null);
  assert.equal(exportItem('region_approved', 0), null);
  assert.equal(exportItem('region_approved', -1), null);
  assert.ok(exportItem('region_approved', '12.5'));
  assert.equal(exportItem(STAFF_ASSIGNMENT_APPROVED_STATUS)?.allocatedHours, 12);
});

test('اسنپ‌شات — نسخهٔ ۱ سپس ۲؛ نسخهٔ قبل UPDATE نمی‌شود', async () => {
  const db = memorySnapshotDb();
  const v1 = await insertStaffApprovedSnapshot({
    profileId: PROFILE_ID,
    schoolOrgPath: '/1/2/3',
    coursePermissionId: samplePayload.coursePermissionId,
    approvedByUserId: 'region-1',
    payload: samplePayload,
    client: db as never,
  });
  const v2 = await insertStaffApprovedSnapshot({
    profileId: PROFILE_ID,
    schoolOrgPath: '/1/2/3',
    coursePermissionId: samplePayload.coursePermissionId,
    approvedByUserId: 'region-1',
    payload: { ...samplePayload, hourCap: { ...samplePayload.hourCap, allocated: 10 } },
    meta: { revisionOf: true },
    client: db as never,
  });
  assert.equal(v1, 1);
  assert.equal(v2, 2);
  assert.equal(db.store.length, 2);
  assert.equal(db.store[0]?.version, 1);
  assert.equal(db.store[1]?.version, 2);
  assert.equal(db.sqls.filter((s) => /UPDATE internship\.course_staff_approved_snapshots/i.test(s)).length, 0);
  assert.equal(db.sqls.filter((s) => /DELETE FROM internship\.course_staff_approved_snapshots/i.test(s)).length, 0);

  const latest = await getLatestStaffApprovedSnapshotVersion(PROFILE_ID, db as never);
  assert.equal(latest, 2);

  const meta2 = JSON.parse(String(db.store[1]?.params[8]));
  assert.equal(meta2.revisionOfVersion, 1);
  assert.equal(meta2.revisionOf, true);
  const lines2 = JSON.parse(String(db.store[1]?.params[5]));
  assert.equal(lines2[0]?.personnelId, 'p1');
});

test('اسنپ‌شات — شناسه خالی و شکست INSERT fail-closed است', async () => {
  await assert.rejects(
    () =>
      insertStaffApprovedSnapshot({
        profileId: '   ',
        schoolOrgPath: '/1',
        coursePermissionId: 'c',
        approvedByUserId: 'r',
        payload: samplePayload,
        client: { query: async () => ({ rows: [] }) } as never,
      }),
    (err: unknown) => err instanceof Error && err.message === STAFF_SNAPSHOT_INSERT_FAILED_FA,
  );

  const db = {
    query: async (sql: string) => {
      if (sql.includes('COALESCE(MAX(version)')) return { rows: [{ version: 1 }], rowCount: 1 };
      throw new Error('unique_violation');
    },
  };
  await assert.rejects(
    () =>
      insertStaffApprovedSnapshot({
        profileId: PROFILE_ID,
        schoolOrgPath: '/1',
        coursePermissionId: 'c',
        approvedByUserId: 'r',
        payload: samplePayload,
        client: db as never,
      }),
    (err: unknown) => err instanceof Error && err.message === STAFF_SNAPSHOT_INSERT_FAILED_FA,
  );
});

test('اسنپ‌شات — ساخت payload از خطوط زنده و JSON camel/snake', () => {
  const built = buildStaffApprovedSnapshotPayload({
    approvedBy: 'region-1',
    regionComment: 'تأیید',
    schoolOrgPath: '/1/2/3',
    school: 'هنرستان',
    academicYear: '1404-1405',
    coursePermissionId: samplePayload.coursePermissionId,
    summary: {
      hourCapInside: 18,
      hourCapOutside: 0,
      hourCapTotal: 18,
      individualHourCap: 146,
      formulaVersion: 'v1',
    },
    allocatedHours: 12,
    lines: [sampleLine],
    approvedAt: '2026-09-21T00:00:00.000Z',
  });
  assert.deepEqual(built.adminStaff, staffLinesToSnapshotLines([sampleLine]));
  assert.equal(built.hourCap.allocated, 12);

  const traced = staffLinesToSnapshotLines([sampleLine], new Set(['p1']));
  assert.equal(traced[0]?.hrmBacked, true);
  assert.equal(traced[0]?.manualRosterAdd, true);
  const ordinary = staffLinesToSnapshotLines([sampleLine], new Set(['other']));
  assert.equal(ordinary[0]?.hrmBacked, true);
  assert.equal(ordinary[0]?.manualRosterAdd, undefined);

  const parsed = snapshotPayloadFromApprovedAssignmentJson({
    approvedBy: 'r1',
    hourCap: { total: 20, allocated: 18 },
    adminStaff: [{ personnel_id: 'x', allocated_hours: 18, status: 'active' }],
  });
  assert.equal(parsed?.adminStaff[0]?.personnelId, 'x');
  assert.equal(parsed?.adminStaff[0]?.allocatedHours, 18);
  assert.equal(snapshotPayloadFromApprovedAssignmentJson(null), null);
  assert.equal(snapshotPayloadFromApprovedAssignmentJson([]), null);
});

test('چرخه کامل حالت‌ها: پیش‌نویس → تأیید v1 → بازنگری → تأیید v2', async () => {
  const db = memorySnapshotDb();

  const draft = evaluateStaffPostCompletionActions({
    workflowStatus: 'admin_draft',
    latestSnapshotVersion: null,
    policy: POLICY_ON,
  });
  assert.equal(draft.canRequestRevision.allowed, false);
  assert.equal(canManagerEditStaffAssignmentProfile({ workflow_status: 'admin_draft' }), true);
  assert.equal(exportItem('admin_draft'), null);

  const queued = evaluateStaffPostCompletionActions({
    workflowStatus: 'submitted_to_region',
    latestSnapshotVersion: null,
    policy: POLICY_ON,
  });
  assert.equal(queued.canRequestRevision.allowed, false);
  assert.equal(
    canManagerEditStaffAssignmentProfile({
      workflow_status: 'submitted_to_region',
      region_decision: null,
    }),
    true,
  );
  assert.equal(exportItem('submitted_to_region'), null);

  const v1 = await insertStaffApprovedSnapshot({
    profileId: PROFILE_ID,
    schoolOrgPath: '/1/2/3',
    coursePermissionId: samplePayload.coursePermissionId,
    approvedByUserId: 'region-1',
    payload: samplePayload,
    client: db as never,
  });
  assert.equal(v1, 1);

  const sealed = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: v1,
    formData: { approvedAssignment: { snapshotVersion: v1 }, officialSnapshotVersion: v1 },
    policy: POLICY_ON,
  });
  assert.equal(sealed.canRequestRevision.allowed, true);
  assert.equal(canManagerEditStaffAssignmentProfile({ workflow_status: 'region_approved' }), false);
  assert.ok(exportItem('region_approved'));

  const openedForm = {
    approvedAssignment: { snapshotVersion: v1, adminStaff: samplePayload.adminStaff },
    approvedAssignmentStale: true,
    officialSnapshotVersion: v1,
    postApprovalRevision: { active: true, reason: 'اصلاح سقف', previousSnapshotVersion: v1 },
  };
  const opened = evaluateStaffPostCompletionActions({
    workflowStatus: 'admin_draft',
    latestSnapshotVersion: v1,
    formData: openedForm,
    policy: POLICY_ON,
  });
  assert.equal(opened.lifecycle, 'revision_open');
  assert.equal(opened.canRequestRevision.allowed, false);
  assert.equal(canManagerEditStaffAssignmentProfile({ workflow_status: 'admin_draft' }), true);
  assert.equal(exportItem('admin_draft'), null);
  assert.equal(await getLatestStaffApprovedSnapshotVersion(PROFILE_ID, db as never), 1);

  const clientPatch = mergeStaffAssignmentFormDataPreservingOfficial(
    openedForm,
    { approvedAssignment: { snapshotVersion: 0 }, note: 'draft-note' },
    (base, patch) => ({ ...base, ...patch }),
  );
  assert.equal((clientPatch.approvedAssignment as { snapshotVersion?: number }).snapshotVersion, v1);
  assert.equal(clientPatch.approvedAssignmentStale, true);

  const v2 = await insertStaffApprovedSnapshot({
    profileId: PROFILE_ID,
    schoolOrgPath: '/1/2/3',
    coursePermissionId: samplePayload.coursePermissionId,
    approvedByUserId: 'region-1',
    payload: samplePayload,
    meta: { revisionOf: true },
    client: db as never,
  });
  assert.equal(v2, 2);
  assert.equal(db.store.length, 2);

  const resealed = evaluateStaffPostCompletionActions({
    workflowStatus: 'region_approved',
    latestSnapshotVersion: v2,
    formData: {
      approvedAssignmentStale: false,
      officialSnapshotVersion: v2,
      postApprovalRevision: { active: false, closedWithSnapshotVersion: v2 },
    },
    policy: POLICY_ON,
  });
  assert.equal(resealed.lifecycle, 'finalized');
  assert.equal(resealed.canRequestRevision.allowed, true);
  assert.equal(resealed.approvedAssignmentStale, false);
  assert.ok(exportItem('region_approved'));
  assert.equal(canManagerEditStaffAssignmentProfile({ workflow_status: 'region_approved' }), false);
});

test('مایگریشن و اسکیما — جدول نسخه‌دار، بدون DELETE/UPDATE روی اسنپ‌شات', () => {
  const migration = readFileSync(
    join(
      dir,
      '../../../../../databases/assessment/03-internship/migration/internship.course-staff-approved-snapshots.20260921234600.sql',
    ),
    'utf8',
  );
  const schema = readFileSync(
    join(dir, '../../../../../databases/assessment/03-internship/internship.schema.sql'),
    'utf8',
  );
  const bootstrap = readFileSync(join(dir, '../db/index.ts'), 'utf8');
  const resetSrc = readFileSync(join(dir, 'hqStaffAssignmentReset.ts'), 'utf8');
  const finalizeSrc = readFileSync(join(dir, 'staffAssignmentRegionFinalize.ts'), 'utf8');
  const revisionSrc = readFileSync(join(dir, 'staffAssignmentPostCompletionService.ts'), 'utf8');
  const routesSrc = readFileSync(join(dir, '../routes/courseStaffProfiles.ts'), 'utf8');

  for (const fileSrc of [migration, schema, bootstrap]) {
    assert.match(fileSrc, /CREATE TABLE IF NOT EXISTS internship\.course_staff_approved_snapshots/);
    assert.match(fileSrc, /UNIQUE \(profile_id, version\)/);
  }
  assert.match(bootstrap, /ensureCourseStaffApprovedSnapshotsTable/);
  assert.doesNotMatch(migration, /DELETE FROM internship\.course_staff_approved_snapshots/i);
  assert.doesNotMatch(migration, /UPDATE internship\.course_staff_approved_snapshots/i);
  assert.match(migration, /NOT EXISTS/);
  assert.match(migration, /officialSnapshotVersion/);

  assert.doesNotMatch(resetSrc, /DELETE FROM internship\.course_staff_approved_snapshots/);
  assert.match(resetSrc, /form_data = '\{\}'::jsonb/);

  const insertAt = finalizeSrc.indexOf('insertStaffApprovedSnapshot');
  const updateAt = finalizeSrc.indexOf('UPDATE internship.course_staff_assignment_profiles');
  assert.ok(insertAt > 0 && updateAt > insertAt);
  assert.doesNotMatch(finalizeSrc, /DELETE FROM internship\.course_admin_staff_assignments/);

  assert.match(revisionSrc, /preserveOfficialSnapshotIfMissing/);
  assert.match(revisionSrc, /keepLiveLines:\s*true/);
  assert.match(revisionSrc, /keepSnapshots:\s*true/);
  assert.match(revisionSrc, /flowInstanceDeleted:\s*false/);
  assert.doesNotMatch(revisionSrc, /DELETE FROM internship\.course_staff_approved_snapshots/);
  assert.doesNotMatch(revisionSrc, /DELETE FROM internship\.course_admin_staff_assignments/);
  assert.match(revisionSrc, /workflow_status = 'admin_draft'/);

  assert.match(routesSrc, /requestStaffAssignmentPostApprovalRevision/);
  assert.match(routesSrc, /'region_approved'/);
  assert.match(routesSrc, /'admin_draft'/);
});
