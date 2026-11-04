/**
 * Smoke — پروندهٔ برگشتی نباید با آینهٔ فلو به صف منطقه برگردد، و ترکیب
 * submitted_to_region + region_decision=return درست ترمیم شود.
 * Creates temp profile, runs scenarios, cleans up.
 */
import '../loadEnv.js';
import { pool, query } from '../db/index.js';
import { findProfileById } from '../lib/courseStaffAssignmentProfileRepo.js';
import { canManagerEditStaffAssignmentProfile } from '../lib/staffAssignmentFlowKeys.js';
import { updateProfileFlowMirror } from '../lib/staffAssignmentFlowService.js';
import { repairStaleReturnDecisionOnRegionQueue } from '../lib/staffAssignmentStaleReturnRepair.js';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const SMOKE_SCHOOL = 'IR2O2.smoke.staff-stale-return.school';
const SMOKE_COURSE = '__school_admin_staff__:1403-1404';

async function insertSmokeProfile(): Promise<string> {
  const r = await query<{ id: string }>(
    `INSERT INTO internship.course_staff_assignment_profiles (
       course_permission_id, school_org_path, school, province, region, academic_year,
       workflow_status, flow_business_state, region_status
     ) VALUES ($1,$2,'smoke-school','استان تست','منطقه تست','1403-1404',
       'region_returned','region_returned','returned')
     RETURNING id::text AS id`,
    [SMOKE_COURSE, SMOKE_SCHOOL],
  );
  return r.rows[0]!.id;
}

async function setState(profileId: string, status: string, decision: string | null, decidedAgoMin: number | null) {
  await query(
    `UPDATE internship.course_staff_assignment_profiles SET
       workflow_status = $2,
       flow_business_state = $2,
       region_status = CASE WHEN $2 = 'region_returned' THEN 'returned' ELSE 'pending' END,
       region_decision = $3,
       region_decided_at = CASE WHEN $4::int IS NULL THEN NULL ELSE NOW() - make_interval(mins => $4::int) END,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId, status, decision, decidedAgoMin],
  );
}

async function cleanup(profileId: string) {
  await query(`DELETE FROM internship.course_staff_assignment_events WHERE profile_id = $1::uuid`, [profileId]);
  await query(`DELETE FROM internship.course_staff_assignment_profiles WHERE id = $1::uuid`, [profileId]);
}

async function testMirrorCannotRequeueReturned(profileId: string) {
  await setState(profileId, 'region_returned', 'return', 1);
  await updateProfileFlowMirror(profileId, {
    currentNode: 'region_review',
    flowBusinessState: 'submitted_to_region',
    workflowStatus: 'submitted_to_region',
    regionStatus: 'pending',
  });
  const p = await findProfileById(profileId);
  assert(p?.workflow_status === 'region_returned', `mirror re-queued returned profile: ${p?.workflow_status}`);
  assert(p?.region_status === 'returned', `mirror changed region_status: ${p?.region_status}`);
  assert(p?.current_node === 'region_review', 'mirror should still record flow node');
  assert(canManagerEditStaffAssignmentProfile(p!), 'manager must be able to edit returned profile');
  console.log('[smoke] mirror keeps region_returned OK');
}

async function testMirrorStillQueuesFreshSubmit(profileId: string) {
  await setState(profileId, 'admin_draft', null, null);
  await updateProfileFlowMirror(profileId, { workflowStatus: 'submitted_to_region', regionStatus: 'pending' });
  const p = await findProfileById(profileId);
  assert(p?.workflow_status === 'submitted_to_region', `fresh submit not mirrored: ${p?.workflow_status}`);
  console.log('[smoke] mirror queues fresh submit OK');
}

async function testRepairReturned(profileId: string) {
  await query(`DELETE FROM internship.course_staff_assignment_events WHERE profile_id = $1::uuid`, [profileId]);
  await query(
    `INSERT INTO internship.course_staff_assignment_events (profile_id, action, actor_role, created_at)
     VALUES ($1::uuid, 'submitted_to_region', 'manager', NOW() - interval '30 minutes')`,
    [profileId],
  );
  await setState(profileId, 'submitted_to_region', 'return', 10);
  const p = await repairStaleReturnDecisionOnRegionQueue((await findProfileById(profileId))!);
  assert(p.workflow_status === 'region_returned', `expected region_returned, got ${p.workflow_status}`);
  assert(p.region_decision === 'return', 'return decision must be kept');
  assert(canManagerEditStaffAssignmentProfile(p), 'manager must be able to edit after repair');
  console.log('[smoke] repair → region_returned OK');
}

async function testRepairRequeue(profileId: string) {
  await query(`DELETE FROM internship.course_staff_assignment_events WHERE profile_id = $1::uuid`, [profileId]);
  await query(
    `INSERT INTO internship.course_staff_assignment_events (profile_id, action, actor_role, created_at)
     VALUES ($1::uuid, 'submitted_to_region', 'manager', NOW() - interval '1 minute')`,
    [profileId],
  );
  await setState(profileId, 'submitted_to_region', 'return', 10);
  const p = await repairStaleReturnDecisionOnRegionQueue((await findProfileById(profileId))!);
  assert(p.workflow_status === 'submitted_to_region', `expected submitted_to_region, got ${p.workflow_status}`);
  assert(!String(p.region_decision ?? '').trim(), 'stale decision must be cleared');
  assert(p.region_status === 'pending', `expected pending, got ${p.region_status}`);
  console.log('[smoke] repair → requeue OK');
}

async function main() {
  console.log('[smoke] staff assignment stale return…');
  const profileId = await insertSmokeProfile();
  console.log('[smoke] temp profile', profileId);
  try {
    await testMirrorCannotRequeueReturned(profileId);
    await testMirrorStillQueuesFreshSubmit(profileId);
    await testRepairReturned(profileId);
    await testRepairRequeue(profileId);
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
