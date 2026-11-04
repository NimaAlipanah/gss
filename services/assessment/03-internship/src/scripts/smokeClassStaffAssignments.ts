/**
 * Smoke test — class_staff_assignments harden (source of truth + constraints + sync).
 * Creates a temporary operational_class, exercises upsert/replace/clear, then deletes it.
 */
import '../loadEnv.js';
import { pool, query, ensureStaffAssignmentTables } from '../db/index.js';
import {
  INTERNAL_MENTOR_ROLE,
  WORKSHOP_EXPERT_ROLE,
  clearInternalMentorAssignment,
  clearWorkshopExpertAssignment,
  upsertInternalMentorAssignment,
  upsertWorkshopExpertAssignment,
} from '../lib/classStaffAssignmentsRepo.js';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('[smoke] ensureStaffAssignmentTables…');
  await ensureStaffAssignmentTables();

  const constraints = await query<{ conname: string }>(
    `SELECT c.conname
     FROM pg_constraint c
     JOIN pg_class t ON t.oid = c.conrelid
     JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = 'internship'
       AND t.relname = 'class_staff_assignments'
       AND c.conname IN ('chk_csa_status', 'chk_csa_workflow_role')`,
  );
  assert(constraints.rows.some((r) => r.conname === 'chk_csa_status'), 'missing chk_csa_status');
  assert(constraints.rows.some((r) => r.conname === 'chk_csa_workflow_role'), 'missing chk_csa_workflow_role');
  console.log('[smoke] CHECK constraints OK');

  const indexes = await query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = 'internship'
       AND indexname IN (
         'uq_csa_one_active_role_per_class',
         'uq_csa_personnel_active_classification_slot',
         'idx_csa_class_role_status'
       )`,
  );
  const indexNames = new Set(indexes.rows.map((r) => r.indexname));
  assert(indexNames.has('uq_csa_one_active_role_per_class'), 'missing uq_csa_one_active_role_per_class');
  assert(indexNames.has('uq_csa_personnel_active_classification_slot'), 'missing personnel slot unique');
  assert(indexNames.has('idx_csa_class_role_status'), 'missing read index');
  console.log('[smoke] indexes OK');

  const eventsTable = await query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'internship' AND table_name = 'class_staff_assignment_events'
     ) AS exists`,
  );
  assert(eventsTable.rows[0]?.exists === true, 'missing class_staff_assignment_events');
  console.log('[smoke] events table OK');

  const classInsert = await query<{ id: string }>(
    `INSERT INTO internship.operational_classes (
       school_org_path, school, created_by, class_name, status, classification_complete
     ) VALUES (
       'IR2O2.smoke.test.school', 'smoke-school', 'smoke-actor', 'کلاس تست اسلات', 'draft', false
     ) RETURNING id::text AS id`,
  );
  const classId = classInsert.rows[0]!.id;
  console.log('[smoke] temp class', classId);

  try {
    await upsertInternalMentorAssignment({
      operationalClassId: classId,
      schoolOrgPath: 'IR2O2.smoke.test.school',
      coursePermissionId: 'smoke-course:item',
      personnelId: 'smoke-mentor-A',
      assignedBy: 'smoke-actor',
      extra: { smoke: true },
    });

    let oc = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
      `SELECT supervisor_id, workshop_expert_id FROM internship.operational_classes WHERE id = $1::uuid`,
      [classId],
    );
    assert(oc.rows[0]?.supervisor_id === 'smoke-mentor-A', 'projection supervisor_id not synced after upsert');
    assert(oc.rows[0]?.workshop_expert_id == null, 'workshop should be null');

    await upsertInternalMentorAssignment({
      operationalClassId: classId,
      schoolOrgPath: 'IR2O2.smoke.test.school',
      coursePermissionId: 'smoke-course:item',
      personnelId: 'smoke-mentor-B',
      assignedBy: 'smoke-actor',
    });

    const activeMentors = await query<{ personnel_id: string; status: string }>(
      `SELECT personnel_id, status FROM internship.class_staff_assignments
       WHERE operational_class_id = $1::uuid AND workflow_role = $2`,
      [classId, INTERNAL_MENTOR_ROLE],
    );
    const active = activeMentors.rows.filter((r) => r.status === 'active');
    const replaced = activeMentors.rows.filter((r) => r.status === 'replaced');
    assert(active.length === 1 && active[0]!.personnel_id === 'smoke-mentor-B', 'exactly one active mentor B');
    assert(replaced.some((r) => r.personnel_id === 'smoke-mentor-A'), 'mentor A should be replaced');

    oc = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
      `SELECT supervisor_id, workshop_expert_id FROM internship.operational_classes WHERE id = $1::uuid`,
      [classId],
    );
    assert(oc.rows[0]?.supervisor_id === 'smoke-mentor-B', 'projection should follow mentor B');

    await upsertWorkshopExpertAssignment({
      operationalClassId: classId,
      schoolOrgPath: 'IR2O2.smoke.test.school',
      coursePermissionId: 'smoke-course:item',
      personnelId: 'smoke-workshop-1',
      assignedBy: 'smoke-actor',
    });
    oc = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
      `SELECT supervisor_id, workshop_expert_id FROM internship.operational_classes WHERE id = $1::uuid`,
      [classId],
    );
    assert(oc.rows[0]?.workshop_expert_id === 'smoke-workshop-1', 'workshop projection sync failed');

    // one active role per class — dual active same role must fail at DB if forced
    let dualBlocked = false;
    try {
      await query(
        `INSERT INTO internship.class_staff_assignments (
           operational_class_id, school_org_path, course_permission_id,
           personnel_id, workflow_role, status, classification_slot_active, assigned_by
         ) VALUES ($1::uuid, 'IR2O2.smoke.test.school', 'smoke-course:item',
           'smoke-mentor-C', $2, 'active', true, 'smoke-actor')`,
        [classId, INTERNAL_MENTOR_ROLE],
      );
    } catch {
      dualBlocked = true;
    }
    assert(dualBlocked, 'unique one-active-role-per-class did not block second mentor');

    await clearWorkshopExpertAssignment(classId, 'smoke-actor');
    oc = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
      `SELECT supervisor_id, workshop_expert_id FROM internship.operational_classes WHERE id = $1::uuid`,
      [classId],
    );
    assert(oc.rows[0]?.workshop_expert_id == null, 'workshop clear did not sync null');

    await clearInternalMentorAssignment(classId, 'smoke-actor');
    oc = await query<{ supervisor_id: string | null; workshop_expert_id: string | null }>(
      `SELECT supervisor_id, workshop_expert_id FROM internship.operational_classes WHERE id = $1::uuid`,
      [classId],
    );
    assert(oc.rows[0]?.supervisor_id == null, 'mentor clear did not sync null');

    const events = await query<{ action: string; n: string }>(
      `SELECT action, COUNT(*)::text AS n
       FROM internship.class_staff_assignment_events
       WHERE operational_class_id = $1::uuid
       GROUP BY action
       ORDER BY action`,
      [classId],
    );
    assert(events.rows.length > 0, 'expected assignment events');
    console.log(
      '[smoke] events:',
      events.rows.map((r) => `${r.action}=${r.n}`).join(', '),
    );

    // invalid role should fail CHECK
    let badRoleBlocked = false;
    try {
      await query(
        `INSERT INTO internship.class_staff_assignments (
           operational_class_id, school_org_path, course_permission_id,
           personnel_id, workflow_role, status, assigned_by
         ) VALUES ($1::uuid, 'x', 'y', 'z', 'NOT_A_ROLE', 'active', 'smoke')`,
        [classId],
      );
    } catch {
      badRoleBlocked = true;
    }
    assert(badRoleBlocked, 'CHECK workflow_role did not block invalid role');

    console.log('[smoke] ALL PASSED');
  } finally {
    await query(`DELETE FROM internship.operational_classes WHERE id = $1::uuid`, [classId]);
    await pool.end();
  }
}

main().catch(async (err) => {
  console.error('[smoke] FAILED', err);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
