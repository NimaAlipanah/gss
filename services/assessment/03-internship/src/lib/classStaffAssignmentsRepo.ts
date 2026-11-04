import type { PoolClient, QueryResultRow } from 'pg';
import { pool, query } from '../db/index.js';
import {
  emptyClassStaffHrmSnapshot,
  type ClassStaffHrmSnapshot,
} from './classStaffOriginKind.js';

export const INTERNAL_MENTOR_ROLE = 'INTERNAL_MENTOR';
export const WORKSHOP_EXPERT_ROLE = 'WORKSHOP_EXPERT';

export type ClassStaffAssignmentRow = {
  id: string;
  operational_class_id: string;
  school_org_path: string;
  course_permission_id: string;
  personnel_id: string;
  workflow_role: string;
  personnel_position: string;
  guest_flag: boolean;
  status: string;
  classification_slot_active: boolean;
  replaced_by: string;
  replaced_at: string | null;
  extra: Record<string, unknown>;
  assigned_by: string;
  assigned_at: string;
};

type AssignmentEventAction = 'assigned' | 'replaced' | 'cleared' | 'reactivated';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

async function q<T extends QueryResultRow = QueryResultRow>(
  client: PoolClient | null,
  text: string,
  params?: unknown[],
) {
  if (client) return client.query<T>(text, params);
  return query<T>(text, params);
}

async function appendAssignmentEvent(
  client: PoolClient,
  input: {
    assignmentId?: string | null;
    operationalClassId: string;
    action: AssignmentEventAction;
    workflowRole: string;
    personnelId?: string;
    previousPersonnelId?: string;
    actorUserId?: string;
    comment?: string;
    meta?: Record<string, unknown>;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO internship.class_staff_assignment_events (
       assignment_id, operational_class_id, action, workflow_role,
       personnel_id, previous_personnel_id, actor_user_id, comment, meta
     ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
    [
      str(input.assignmentId) || null,
      str(input.operationalClassId),
      input.action,
      str(input.workflowRole),
      str(input.personnelId),
      str(input.previousPersonnelId),
      str(input.actorUserId),
      str(input.comment),
      JSON.stringify(input.meta && typeof input.meta === 'object' ? input.meta : {}),
    ],
  );
}

/** آینهٔ سریع روی operational_classes — منبع حقیقت همان class_staff_assignments است. */
export async function syncOperationalClassStaffProjection(
  operationalClassId: string,
  client?: PoolClient | null,
): Promise<void> {
  const classId = str(operationalClassId);
  if (!classId) return;
  await q(
    client ?? null,
    `UPDATE internship.operational_classes oc
     SET
       supervisor_id = (
         SELECT csa.personnel_id
         FROM internship.class_staff_assignments csa
         WHERE csa.operational_class_id = oc.id
           AND csa.status = 'active'
           AND csa.workflow_role = $2
         LIMIT 1
       ),
       workshop_expert_id = (
         SELECT csa.personnel_id
         FROM internship.class_staff_assignments csa
         WHERE csa.operational_class_id = oc.id
           AND csa.status = 'active'
           AND csa.workflow_role = $3
         LIMIT 1
       ),
       supervisor_assigned_at = CASE
         WHEN EXISTS (
           SELECT 1
           FROM internship.class_staff_assignments csa
           WHERE csa.operational_class_id = oc.id
             AND csa.status = 'active'
             AND csa.workflow_role = $2
         ) THEN COALESCE(
           oc.supervisor_assigned_at,
           (
             SELECT csa.assigned_at
             FROM internship.class_staff_assignments csa
             WHERE csa.operational_class_id = oc.id
               AND csa.status = 'active'
               AND csa.workflow_role = $2
             LIMIT 1
           ),
           NOW()
         )
         ELSE NULL
       END,
       updated_at = NOW()
     WHERE oc.id = $1::uuid`,
    [classId, INTERNAL_MENTOR_ROLE, WORKSHOP_EXPERT_ROLE],
  );
}

export async function findInternalMentorForClass(
  operationalClassId: string,
): Promise<ClassStaffAssignmentRow | null> {
  const r = await query<ClassStaffAssignmentRow>(
    `SELECT * FROM internship.class_staff_assignments
     WHERE operational_class_id = $1 AND workflow_role = $2 AND status = 'active'
     LIMIT 1`,
    [str(operationalClassId), INTERNAL_MENTOR_ROLE],
  );
  return r.rows[0] ?? null;
}

async function replaceActiveRoleAssignments(
  client: PoolClient,
  input: {
    operationalClassId: string;
    workflowRole: string;
    keepPersonnelId?: string;
    actorUserId: string;
    clearAll?: boolean;
  },
): Promise<ClassStaffAssignmentRow[]> {
  const classId = str(input.operationalClassId);
  const keepId = str(input.keepPersonnelId);
  const actor = str(input.actorUserId);
  const params: unknown[] = [classId, input.workflowRole, actor];
  let sql = `
    UPDATE internship.class_staff_assignments
    SET
      status = 'replaced',
      classification_slot_active = false,
      replaced_by = $3,
      replaced_at = NOW(),
      updated_at = NOW()
    WHERE operational_class_id = $1::uuid
      AND workflow_role = $2
      AND status = 'active'`;
  if (!input.clearAll && keepId) {
    sql += ` AND personnel_id <> $4`;
    params.push(keepId);
  }
  sql += ` RETURNING *`;
  const r = await client.query<ClassStaffAssignmentRow>(sql, params);
  for (const row of r.rows) {
    await appendAssignmentEvent(client, {
      assignmentId: row.id,
      operationalClassId: classId,
      action: 'replaced',
      workflowRole: input.workflowRole,
      personnelId: row.personnel_id,
      previousPersonnelId: row.personnel_id,
      actorUserId: actor,
      comment: input.clearAll ? 'لغو تخصیص نقش' : 'جایگزینی تخصیص نقش',
      meta: { keepPersonnelId: keepId || null },
    });
  }
  return r.rows;
}

async function upsertRoleAssignment(input: {
  operationalClassId: string;
  schoolOrgPath: string;
  coursePermissionId: string;
  personnelId: string;
  workflowRole: string;
  personnelPosition: string;
  guestFlag?: boolean;
  assignedBy: string;
  extra?: Record<string, unknown>;
  hrmSnapshot?: ClassStaffHrmSnapshot;
}): Promise<ClassStaffAssignmentRow> {
  const classId = str(input.operationalClassId);
  const personnelId = str(input.personnelId);
  if (!classId || !personnelId) {
    throw new Error('شناسه کلاس و پرسنل الزامی است.');
  }
  const snap = input.hrmSnapshot ?? emptyClassStaffHrmSnapshot();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT id FROM internship.operational_classes WHERE id = $1::uuid FOR UPDATE`,
      [classId],
    );

    await replaceActiveRoleAssignments(client, {
      operationalClassId: classId,
      workflowRole: input.workflowRole,
      keepPersonnelId: personnelId,
      actorUserId: input.assignedBy,
    });

    const r = await client.query<ClassStaffAssignmentRow>(
      `INSERT INTO internship.class_staff_assignments (
         operational_class_id, school_org_path, course_permission_id,
         personnel_id, workflow_role, personnel_position, guest_flag,
         status, classification_slot_active, extra, assigned_by,
         replaced_by, replaced_at,
         employee_id, org_position_code, first_name, last_name,
         has_hrm_eblagh, personnel_source, staff_origin_kind
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,'active',true,$8::jsonb,$9,'',NULL,
         $10,$11,$12,$13,$14,$15,$16
       )
       ON CONFLICT (operational_class_id, personnel_id, workflow_role) DO UPDATE SET
         school_org_path = EXCLUDED.school_org_path,
         course_permission_id = EXCLUDED.course_permission_id,
         personnel_position = EXCLUDED.personnel_position,
         guest_flag = EXCLUDED.guest_flag,
         status = 'active',
         classification_slot_active = true,
         extra = EXCLUDED.extra,
         assigned_by = EXCLUDED.assigned_by,
         assigned_at = NOW(),
         replaced_by = '',
         replaced_at = NULL,
         employee_id = CASE
           WHEN BTRIM(internship.class_staff_assignments.employee_id) = '' THEN EXCLUDED.employee_id
           ELSE internship.class_staff_assignments.employee_id
         END,
         org_position_code = CASE
           WHEN BTRIM(internship.class_staff_assignments.org_position_code) = '' THEN EXCLUDED.org_position_code
           ELSE internship.class_staff_assignments.org_position_code
         END,
         first_name = CASE
           WHEN BTRIM(internship.class_staff_assignments.first_name) = '' THEN EXCLUDED.first_name
           ELSE internship.class_staff_assignments.first_name
         END,
         last_name = CASE
           WHEN BTRIM(internship.class_staff_assignments.last_name) = '' THEN EXCLUDED.last_name
           ELSE internship.class_staff_assignments.last_name
         END,
         has_hrm_eblagh = internship.class_staff_assignments.has_hrm_eblagh OR EXCLUDED.has_hrm_eblagh,
         personnel_source = CASE
           WHEN BTRIM(internship.class_staff_assignments.personnel_source) = '' THEN EXCLUDED.personnel_source
           ELSE internship.class_staff_assignments.personnel_source
         END,
         staff_origin_kind = CASE
           WHEN BTRIM(internship.class_staff_assignments.staff_origin_kind) = '' THEN EXCLUDED.staff_origin_kind
           ELSE internship.class_staff_assignments.staff_origin_kind
         END,
         updated_at = NOW()
       RETURNING *`,
      [
        classId,
        str(input.schoolOrgPath),
        str(input.coursePermissionId),
        personnelId,
        input.workflowRole,
        str(input.personnelPosition),
        Boolean(input.guestFlag),
        JSON.stringify(input.extra && typeof input.extra === 'object' ? input.extra : {}),
        str(input.assignedBy),
        snap.employeeId,
        snap.orgPositionCode,
        snap.firstName,
        snap.lastName,
        snap.hasHrmEblagh,
        snap.personnelSource,
        snap.staffOriginKind,
      ],
    );
    const row = r.rows[0]!;

    await appendAssignmentEvent(client, {
      assignmentId: row.id,
      operationalClassId: classId,
      action: 'assigned',
      workflowRole: input.workflowRole,
      personnelId,
      actorUserId: input.assignedBy,
      comment: 'ثبت تخصیص فعال',
      meta: {
        personnelPosition: str(input.personnelPosition),
        guestFlag: Boolean(input.guestFlag),
      },
    });

    await syncOperationalClassStaffProjection(classId, client);
    await client.query('COMMIT');
    return row;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/uq_csa_personnel_active_classification_slot|duplicate key/i.test(msg)) {
      throw new Error('این پرسنل هم‌اکنون در کلاس فعال دیگری تخصیص دارد.');
    }
    if (/uq_csa_one_active_role_per_class/i.test(msg)) {
      throw new Error('برای این نقش روی کلاس، تخصیص فعال دیگری وجود دارد. لطفاً دوباره تلاش کنید.');
    }
    throw err;
  } finally {
    client.release();
  }
}

async function clearRoleAssignment(input: {
  operationalClassId: string;
  workflowRole: string;
  actorUserId?: string;
}): Promise<void> {
  const classId = str(input.operationalClassId);
  if (!classId) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT id FROM internship.operational_classes WHERE id = $1::uuid FOR UPDATE`,
      [classId],
    );
    await replaceActiveRoleAssignments(client, {
      operationalClassId: classId,
      workflowRole: input.workflowRole,
      actorUserId: str(input.actorUserId) || 'system',
      clearAll: true,
    });
    await appendAssignmentEvent(client, {
      operationalClassId: classId,
      action: 'cleared',
      workflowRole: input.workflowRole,
      actorUserId: str(input.actorUserId) || 'system',
      comment: 'پاک‌سازی تخصیص نقش روی کلاس',
    });
    await syncOperationalClassStaffProjection(classId, client);
    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function upsertInternalMentorAssignment(input: {
  operationalClassId: string;
  schoolOrgPath: string;
  coursePermissionId: string;
  personnelId: string;
  personnelPosition?: string;
  guestFlag?: boolean;
  assignedBy: string;
  extra?: Record<string, unknown>;
  hrmSnapshot?: ClassStaffHrmSnapshot;
}): Promise<ClassStaffAssignmentRow> {
  return upsertRoleAssignment({
    ...input,
    workflowRole: INTERNAL_MENTOR_ROLE,
    personnelPosition: str(input.personnelPosition) || 'مربی ناظر',
  });
}

export async function upsertWorkshopExpertAssignment(input: {
  operationalClassId: string;
  schoolOrgPath: string;
  coursePermissionId: string;
  personnelId: string;
  personnelPosition?: string;
  guestFlag?: boolean;
  assignedBy: string;
  extra?: Record<string, unknown>;
  hrmSnapshot?: ClassStaffHrmSnapshot;
}): Promise<ClassStaffAssignmentRow> {
  return upsertRoleAssignment({
    ...input,
    workflowRole: WORKSHOP_EXPERT_ROLE,
    personnelPosition: str(input.personnelPosition) || 'کارشناس کارگاه',
  });
}

export async function clearWorkshopExpertAssignment(
  operationalClassId: string,
  actorUserId?: string,
): Promise<void> {
  await clearRoleAssignment({
    operationalClassId,
    workflowRole: WORKSHOP_EXPERT_ROLE,
    actorUserId,
  });
}

export async function clearInternalMentorAssignment(
  operationalClassId: string,
  actorUserId?: string,
): Promise<void> {
  await clearRoleAssignment({
    operationalClassId,
    workflowRole: INTERNAL_MENTOR_ROLE,
    actorUserId,
  });
}

/** تعداد کلاس‌های فعال کارورزی که این پرسنل در آن‌ها نقش کلاس‌بندی فعال دارد (سراسری). */
export async function countActiveClassificationStaffSlots(
  personnelId: string,
  excludeOperationalClassId?: string,
): Promise<number> {
  return countActiveClassificationStaffSlotsScoped(personnelId, {
    excludeOperationalClassId,
  });
}

export async function countActiveClassificationStaffSlotsAtSchool(
  personnelId: string,
  schoolOrgPath: string,
): Promise<number> {
  return countActiveClassificationStaffSlotsScoped(personnelId, { schoolOrgPath });
}

async function countActiveClassificationStaffSlotsScoped(
  personnelId: string,
  options: { excludeOperationalClassId?: string; schoolOrgPath?: string },
): Promise<number> {
  const excludeId = str(options.excludeOperationalClassId);
  const school = str(options.schoolOrgPath);
  const pid = str(personnelId);
  if (!pid) return 0;
  // منبع حقیقت: assignment؛ ستون‌های کلاس فقط projection هستند (OR برای دادهٔ کهنهٔ قبل از heal).
  const r = await query<{ c: number }>(
    `SELECT COUNT(DISTINCT oc.id)::int AS c
     FROM internship.operational_classes oc
     LEFT JOIN internship.class_staff_assignments csa
       ON csa.operational_class_id = oc.id
      AND csa.personnel_id = $1
      AND csa.status = 'active'
      AND csa.classification_slot_active = true
      AND csa.workflow_role IN ($2, $3)
     WHERE oc.status NOT IN ('archived', 'deleted')
       AND ($4::uuid IS NULL OR oc.id <> $4)
       AND ($5::text = '' OR BTRIM(oc.school_org_path) = $5)
       AND (
         csa.id IS NOT NULL
         OR (oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) = $1)
         OR (oc.workshop_expert_id IS NOT NULL AND BTRIM(oc.workshop_expert_id) = $1)
       )`,
    [pid, INTERNAL_MENTOR_ROLE, WORKSHOP_EXPERT_ROLE, excludeId || null, school],
  );
  return r.rows[0]?.c ?? 0;
}

export async function listActiveClassificationClassNamesForPersonnel(
  personnelId: string,
  schoolOrgPath?: string,
): Promise<string[]> {
  const pid = str(personnelId);
  if (!pid) return [];
  const school = str(schoolOrgPath);
  const r = await query<{ class_name: string }>(
    `SELECT DISTINCT oc.class_name
     FROM internship.operational_classes oc
     LEFT JOIN internship.class_staff_assignments csa
       ON csa.operational_class_id = oc.id
      AND csa.personnel_id = $1
      AND csa.status = 'active'
      AND csa.classification_slot_active = true
      AND csa.workflow_role IN ($2, $3)
     WHERE oc.status NOT IN ('archived', 'deleted')
       AND ($4::text = '' OR BTRIM(oc.school_org_path) = $4)
       AND (
         csa.id IS NOT NULL
         OR (oc.supervisor_id IS NOT NULL AND BTRIM(oc.supervisor_id) = $1)
         OR (oc.workshop_expert_id IS NOT NULL AND BTRIM(oc.workshop_expert_id) = $1)
       )
     ORDER BY oc.class_name`,
    [pid, INTERNAL_MENTOR_ROLE, WORKSHOP_EXPERT_ROLE, school],
  );
  return r.rows.map((row) => str(row.class_name)).filter(Boolean);
}

export async function countActiveSupervisorClassesInCourse(
  coursePermissionId: string,
  schoolOrgPath: string,
  personnelId: string,
  excludeOperationalClassId?: string,
): Promise<number> {
  const excludeId = str(excludeOperationalClassId);
  const r = await query<{ c: number }>(
    `SELECT COUNT(DISTINCT csa.operational_class_id)::int AS c
     FROM internship.class_staff_assignments csa
     INNER JOIN internship.operational_classes oc ON oc.id = csa.operational_class_id
     WHERE csa.course_permission_id = $1
       AND csa.school_org_path = $2
       AND csa.personnel_id = $3
       AND csa.workflow_role = $4
       AND csa.status = 'active'
       AND csa.classification_slot_active = true
       AND oc.status NOT IN ('archived', 'deleted')
       AND ($5::uuid IS NULL OR csa.operational_class_id <> $5)`,
    [
      str(coursePermissionId),
      str(schoolOrgPath),
      str(personnelId),
      INTERNAL_MENTOR_ROLE,
      excludeId || null,
    ],
  );
  return r.rows[0]?.c ?? 0;
}

export async function listInternalMentorsByCourse(
  coursePermissionId: string,
  schoolOrgPath: string,
): Promise<ClassStaffAssignmentRow[]> {
  const r = await query<ClassStaffAssignmentRow>(
    `SELECT csa.*
     FROM internship.class_staff_assignments csa
     INNER JOIN internship.operational_classes oc ON oc.id = csa.operational_class_id
     WHERE csa.course_permission_id = $1
       AND csa.school_org_path = $2
       AND csa.workflow_role = $3
       AND csa.status = 'active'
       AND oc.status NOT IN ('archived', 'deleted')`,
    [str(coursePermissionId), str(schoolOrgPath), INTERNAL_MENTOR_ROLE],
  );
  return r.rows;
}
