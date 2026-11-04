/**
 * عضویت هنرجو در کلاس عملیاتی — منبع حقیقت به‌جای student_ids JSONB.
 */
import { pool, query } from '../db/index.js';

export type OperationalClassStudentRow = {
  id: string;
  operational_class_id: string;
  student_user_id: string;
  status: string;
  assigned_by: string;
  assigned_at: string;
  created_at: string;
  updated_at: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function normalizeStudentUserIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = str(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export async function listActiveStudentIdsForClass(operationalClassId: string): Promise<string[]> {
  const classId = str(operationalClassId);
  if (!classId) return [];
  const r = await query<{ student_user_id: string }>(
    `SELECT student_user_id
     FROM internship.operational_class_students
     WHERE operational_class_id = $1::uuid AND status = 'active'
     ORDER BY assigned_at ASC, id ASC`,
    [classId],
  );
  return r.rows.map((row) => str(row.student_user_id)).filter(Boolean);
}

export async function listActiveStudentIdsByClassIds(
  operationalClassIds: string[],
): Promise<Map<string, string[]>> {
  const ids = operationalClassIds.map(str).filter(Boolean);
  const out = new Map<string, string[]>();
  for (const id of ids) out.set(id, []);
  if (!ids.length) return out;

  const r = await query<{ operational_class_id: string; student_user_id: string }>(
    `SELECT operational_class_id::text AS operational_class_id, student_user_id
     FROM internship.operational_class_students
     WHERE operational_class_id = ANY($1::uuid[]) AND status = 'active'
     ORDER BY assigned_at ASC, id ASC`,
    [ids],
  );
  for (const row of r.rows) {
    const classId = str(row.operational_class_id);
    const sid = str(row.student_user_id);
    if (!classId || !sid) continue;
    const list = out.get(classId) || [];
    list.push(sid);
    out.set(classId, list);
  }
  return out;
}

export async function countActiveStudentsForClass(operationalClassId: string): Promise<number> {
  const classId = str(operationalClassId);
  if (!classId) return 0;
  const r = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.operational_class_students
     WHERE operational_class_id = $1::uuid AND status = 'active'`,
    [classId],
  );
  return Number(r.rows[0]?.c) || 0;
}

/** هنرجو در کلاس غیرarchived دیگر (سراسری). */
export async function listBlockedStudentIdsFromMembership(options?: {
  excludeOperationalClassId?: string;
}): Promise<Set<string>> {
  const excludeId = str(options?.excludeOperationalClassId);
  const r = await query<{ student_user_id: string }>(
    `SELECT s.student_user_id
     FROM internship.operational_class_students s
     INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
     WHERE s.status = 'active'
       AND oc.status NOT IN ('archived', 'deleted')
       AND ($1 = '' OR s.operational_class_id <> $1::uuid)`,
    [excludeId],
  );
  return new Set(r.rows.map((row) => str(row.student_user_id)).filter(Boolean));
}

export async function listStudentClassAssignmentLabelsFromMembership(options?: {
  excludeOperationalClassId?: string;
}): Promise<Map<string, string>> {
  const excludeId = str(options?.excludeOperationalClassId);
  const r = await query<{ student_user_id: string; class_name: string }>(
    `SELECT s.student_user_id, oc.class_name
     FROM internship.operational_class_students s
     INNER JOIN internship.operational_classes oc ON oc.id = s.operational_class_id
     WHERE s.status = 'active'
       AND oc.status NOT IN ('archived', 'deleted')
       AND ($1 = '' OR s.operational_class_id <> $1::uuid)`,
    [excludeId],
  );
  const out = new Map<string, string>();
  for (const row of r.rows) {
    const sid = str(row.student_user_id);
    if (!sid) continue;
    out.set(sid, str(row.class_name) || 'کلاس‌بندی‌شده');
  }
  return out;
}

/**
 * جایگزینی کامل عضویت active یک کلاس.
 * UNIQUE سراسری روی student_user_id (status=active) در DB enforce می‌شود.
 */
async function replaceClassStudentsOnClient(
  client: import('pg').PoolClient,
  classId: string,
  studentIds: string[],
  assignedBy: string,
): Promise<void> {
  await client.query(
    `UPDATE internship.operational_class_students
     SET status = 'inactive', updated_at = NOW()
     WHERE operational_class_id = $1::uuid AND status = 'active'`,
    [classId],
  );

  for (const sid of studentIds) {
    await client.query(
      `INSERT INTO internship.operational_class_students (
         operational_class_id, student_user_id, status, assigned_by, assigned_at
       ) VALUES ($1::uuid, $2, 'active', $3, NOW())
       ON CONFLICT (operational_class_id, student_user_id) DO UPDATE SET
         status = 'active',
         assigned_by = EXCLUDED.assigned_by,
         assigned_at = NOW(),
         updated_at = NOW()`,
      [classId, sid, assignedBy],
    );
  }
}

export async function replaceClassStudents(input: {
  operationalClassId: string;
  studentUserIds: string[];
  assignedBy?: string;
  client?: import('pg').PoolClient;
}): Promise<string[]> {
  const classId = str(input.operationalClassId);
  if (!classId) throw new Error('شناسه کلاس الزامی است.');
  const studentIds = normalizeStudentUserIds(input.studentUserIds);
  const assignedBy = str(input.assignedBy);

  if (input.client) {
    try {
      await replaceClassStudentsOnClient(input.client, classId, studentIds, assignedBy);
      return studentIds;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/uq_ocs_student_active|duplicate key/i.test(msg)) {
        throw new Error('این هنرجو قبلاً در کلاس دیگری کلاس‌بندی شده است.');
      }
      throw err;
    }
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await replaceClassStudentsOnClient(client, classId, studentIds, assignedBy);
    await client.query('COMMIT');
    return studentIds;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/uq_ocs_student_active|duplicate key/i.test(msg)) {
      throw new Error('این هنرجو قبلاً در کلاس دیگری کلاس‌بندی شده است.');
    }
    throw err;
  } finally {
    client.release();
  }
}

/** هنگام بایگانی کلاس — آزاد کردن UNIQUE سراسری. */
export async function deactivateStudentsForClass(operationalClassId: string): Promise<void> {
  const classId = str(operationalClassId);
  if (!classId) return;
  await query(
    `UPDATE internship.operational_class_students
     SET status = 'inactive', updated_at = NOW()
     WHERE operational_class_id = $1::uuid AND status = 'active'`,
    [classId],
  );
}

export async function archiveOperationalClass(operationalClassId: string): Promise<void> {
  const classId = str(operationalClassId);
  if (!classId) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE internship.operational_classes
       SET status = 'archived', updated_at = NOW()
       WHERE id = $1::uuid`,
      [classId],
    );
    await client.query(
      `UPDATE internship.operational_class_students
       SET status = 'inactive', updated_at = NOW()
       WHERE operational_class_id = $1::uuid AND status = 'active'`,
      [classId],
    );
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
