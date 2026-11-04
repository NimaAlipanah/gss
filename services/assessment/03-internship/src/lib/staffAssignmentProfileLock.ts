/**
 * قفل pessimistic روی پروندهٔ تخصیص نیرو — serialize save مدیر vs تصمیم منطقه.
 * الگو: classStaffAssignmentsRepo (BEGIN + SELECT … FOR UPDATE).
 */
import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../db/index.js';
import type { CourseStaffAssignmentProfileRow } from './courseStaffAssignmentProfileRepo.js';

export class StaffAssignmentProfileConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaffAssignmentProfileConflictError';
  }
}

/** پرونده در صف منطقه و هنوز APPROVE/RETURN ثبت نشده */
export const SQL_PROFILE_PENDING_REGION_WHERE = `workflow_status = 'submitted_to_region'
  AND NULLIF(BTRIM(COALESCE(region_decision, '')), '') IS NULL`;

/** ارسال/ارسال مجدد به صف منطقه — تصمیم قبلی بازگشت باید خالی شود وگرنه APPROVE قفل می‌ماند. */
export const SQL_PROFILE_QUEUE_FOR_REGION_SET = `workflow_status = 'submitted_to_region',
       flow_business_state = 'submitted_to_region',
       region_status = 'pending',
       region_decision = NULL,
       region_decided_at = NULL`;

/** پارامتر $7 = workflow_status پیشنهادی آینهٔ فلو در updateProfileFlowMirror. */
export const SQL_MIRROR_BLOCKS_REGION_QUEUE = `($7::text = 'submitted_to_region'
         AND (workflow_status = 'region_returned'
              OR NULLIF(BTRIM(COALESCE(region_decision, '')), '') IS NOT NULL))`;

export const SQL_PROFILE_NOT_FINAL_LOCKED_WHERE = `workflow_status NOT IN ('region_approved', 'submitted_to_hrm', 'hrm_approved_locked')`;

export function isStaffAssignmentProfileConflictError(err: unknown): err is StaffAssignmentProfileConflictError {
  return err instanceof StaffAssignmentProfileConflictError;
}

export async function runWithLockedStaffAssignmentProfile<T>(
  profileId: string,
  fn: (client: PoolClient, profile: CourseStaffAssignmentProfileRow) => Promise<T>,
): Promise<T> {
  const id = String(profileId || '').trim();
  if (!id) {
    throw new StaffAssignmentProfileConflictError('شناسه پروفایل نامعتبر است.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query<CourseStaffAssignmentProfileRow>(
      `SELECT * FROM internship.course_staff_assignment_profiles
       WHERE id = $1::uuid
       FOR UPDATE`,
      [id],
    );
    const profile = locked.rows[0];
    if (!profile) {
      throw new StaffAssignmentProfileConflictError('پروفایل یافت نشد.');
    }
    const result = await fn(client, profile);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore rollback failure */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function queryOnClient<T extends QueryResultRow = QueryResultRow>(
  client: PoolClient | undefined,
  text: string,
  params?: unknown[],
) {
  if (client) return client.query<T>(text, params);
  return pool.query<T>(text, params);
}
