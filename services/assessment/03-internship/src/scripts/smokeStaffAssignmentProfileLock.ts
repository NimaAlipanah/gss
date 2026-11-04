/**
 * Smoke — قفل FOR UPDATE روی تخصیص نیروی اداری (race مدیر vs تأیید منطقه).
 * Creates temp profile + lines, runs parallel approve/save, verifies consistency, cleans up.
 */
import '../loadEnv.js';
import { pool, query } from '../db/index.js';
import { replaceAdminStaffLines, listAdminStaffLines } from '../lib/courseAdminStaffAssignmentsRepo.js';
import { finalizeStaffAssignmentRegionApproval } from '../lib/staffAssignmentRegionFinalize.js';
import {
  isStaffAssignmentProfileConflictError,
  runWithLockedStaffAssignmentProfile,
  StaffAssignmentProfileConflictError,
} from '../lib/staffAssignmentProfileLock.js';
import { canManagerEditStaffAssignmentProfile } from '../lib/staffAssignmentFlowKeys.js';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const SMOKE_SCHOOL = 'IR2O2.smoke.staff-lock.school';
const SMOKE_COURSE = '__school_admin_staff__:1403-1404';

async function insertSmokeProfile(): Promise<string> {
  const r = await query<{ id: string }>(
    `INSERT INTO internship.course_staff_assignment_profiles (
       course_permission_id, school_org_path, school, province, region, academic_year,
       workflow_status, flow_business_state, region_status, hour_cap_total, hour_cap_allocated
     ) VALUES ($1,$2,'smoke-school','استان تست','منطقه تست','1403-1404',
       'submitted_to_region','submitted_to_region','pending',32,8)
     RETURNING id::text AS id`,
    [SMOKE_COURSE, SMOKE_SCHOOL],
  );
  return r.rows[0]!.id;
}

async function cleanup(profileId: string) {
  await query(
    `DELETE FROM internship.course_admin_staff_assignments
     WHERE course_permission_id = $1 AND school_org_path = $2`,
    [SMOKE_COURSE, SMOKE_SCHOOL],
  );
  await query(`DELETE FROM internship.course_staff_assignment_events WHERE profile_id = $1::uuid`, [
    profileId,
  ]);
  await query(`DELETE FROM internship.course_staff_assignment_profiles WHERE id = $1::uuid`, [
    profileId,
  ]);
}

async function testApproveThenManagerBlocked(profileId: string) {
  await replaceAdminStaffLines({
    coursePermissionId: SMOKE_COURSE,
    schoolOrgPath: SMOKE_SCHOOL,
    profileId,
    assignedBy: 'smoke-manager',
    lines: [{ personnelId: 'smoke-admin-1', allocatedHours: 8, selected: true }],
  });

  await finalizeStaffAssignmentRegionApproval({
    profile: (await query(`SELECT * FROM internship.course_staff_assignment_profiles WHERE id = $1`, [
      profileId,
    ])).rows[0] as never,
    reviewerUserId: 'smoke-region',
    regionComment: 'smoke approve',
  });

  let blocked = false;
  try {
    await runWithLockedStaffAssignmentProfile(profileId, async (_client, locked) => {
      if (!canManagerEditStaffAssignmentProfile(locked)) {
        blocked = true;
        throw new StaffAssignmentProfileConflictError('blocked');
      }
    });
  } catch (e) {
    blocked = isStaffAssignmentProfileConflictError(e) || blocked;
  }
  assert(blocked, 'manager save should be blocked after region approve');

  const st = await query<{ workflow_status: string }>(
    `SELECT workflow_status FROM internship.course_staff_assignment_profiles WHERE id = $1`,
    [profileId],
  );
  assert(st.rows[0]?.workflow_status === 'region_approved', 'profile should be region_approved');
  console.log('[smoke] approve-then-block OK');
}

async function testRaceParallel(profileId: string) {
  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       workflow_status = 'submitted_to_region',
       flow_business_state = 'submitted_to_region',
       region_status = 'pending',
       region_decision = NULL,
       region_comment = '',
       updated_at = NOW()
     WHERE id = $1`,
    [profileId],
  );
  await replaceAdminStaffLines({
    coursePermissionId: SMOKE_COURSE,
    schoolOrgPath: SMOKE_SCHOOL,
    profileId,
    assignedBy: 'smoke-manager',
    lines: [{ personnelId: 'smoke-admin-1', allocatedHours: 8, selected: true }],
  });

  const profileRow = (
    await query(`SELECT * FROM internship.course_staff_assignment_profiles WHERE id = $1`, [profileId])
  ).rows[0];

  const approveP = finalizeStaffAssignmentRegionApproval({
    profile: profileRow as never,
    reviewerUserId: 'smoke-region',
    regionComment: 'race approve',
  });

  const managerP = runWithLockedStaffAssignmentProfile(profileId, async (client, locked) => {
    if (!canManagerEditStaffAssignmentProfile(locked)) {
      throw new StaffAssignmentProfileConflictError('manager lost race');
    }
    await replaceAdminStaffLines({
      coursePermissionId: SMOKE_COURSE,
      schoolOrgPath: SMOKE_SCHOOL,
      profileId: locked.id,
      assignedBy: 'smoke-manager-race',
      lines: [{ personnelId: 'smoke-admin-2', allocatedHours: 12, selected: true }],
      client,
    });
    await client.query(
      `UPDATE internship.course_staff_assignment_profiles SET
         form_data = jsonb_build_object('smokeRace', true), updated_at = NOW()
       WHERE id = $1
         AND workflow_status = 'submitted_to_region'
         AND NULLIF(BTRIM(COALESCE(region_decision, '')), '') IS NULL`,
      [locked.id],
    );
  });

  const results = await Promise.allSettled([approveP, managerP]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled').length;
  const rejected = results.filter((r) => r.status === 'rejected').length;
  assert(fulfilled >= 1, 'at least one parallel op should succeed');
  assert(fulfilled + rejected === 2, 'expected two parallel ops');

  const finalProfile = (
    await query(`SELECT workflow_status, region_decision FROM internship.course_staff_assignment_profiles WHERE id = $1`, [
      profileId,
    ])
  ).rows[0];
  const lines = await listAdminStaffLines(SMOKE_COURSE, SMOKE_SCHOOL);
  const snap = await query<{ approved: unknown }>(
    `SELECT form_data->'approvedAssignment' AS approved
     FROM internship.course_staff_assignment_profiles WHERE id = $1`,
    [profileId],
  );

  if (finalProfile?.workflow_status === 'region_approved') {
    const approved = snap.rows[0]?.approved as { adminStaff?: Array<{ personnelId: string }> } | null;
    const snapIds = (approved?.adminStaff || []).map((l) => l.personnelId).sort().join(',');
    const lineIds = lines.map((l) => l.personnel_id).sort().join(',');
    assert(snapIds === lineIds, `snapshot must match lines (snap=${snapIds} lines=${lineIds})`);
    console.log('[smoke] race → approve won, snapshot consistent OK');
  } else {
    assert(lines.some((l) => l.personnel_id === 'smoke-admin-2'), 'manager lines persisted when approve lost');
    console.log('[smoke] race → manager won OK');
  }
  console.log(`[smoke] parallel race: fulfilled=${fulfilled} rejected=${rejected}`);
}

async function main() {
  console.log('[smoke] staff assignment profile lock…');
  const profileId = await insertSmokeProfile();
  console.log('[smoke] temp profile', profileId);
  try {
    await testApproveThenManagerBlocked(profileId);
    await testRaceParallel(profileId);
    console.log('[smoke] ALL PASSED');
  } finally {
    await cleanup(profileId);
    await pool.end();
  }
}

main().catch((e) => {
  console.error('[smoke] FAILED', e);
  pool.end().finally(() => process.exit(1));
});
