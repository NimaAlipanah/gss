import type { PoolClient } from 'pg';
import { pool } from '../db/index.js';

export class ClassGradeProfileConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClassGradeProfileConflictError';
  }
}

export function isClassGradeProfileConflictError(err: unknown): err is ClassGradeProfileConflictError {
  return err instanceof ClassGradeProfileConflictError;
}

export async function runWithLockedClassGradeProfile<T>(
  profileId: string,
  fn: (client: PoolClient, profile: Record<string, unknown>) => Promise<T>,
): Promise<T> {
  const id = String(profileId || '').trim();
  if (!id) throw new ClassGradeProfileConflictError('شناسه پروفایل نامعتبر است.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query(
      `SELECT * FROM internship.class_grade_profiles WHERE id = $1::uuid FOR UPDATE`,
      [id],
    );
    const profile = locked.rows[0];
    if (!profile) throw new ClassGradeProfileConflictError('پروفایل نمره یافت نشد.');
    const result = await fn(client, profile);
    await client.query('COMMIT');
    return result;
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

export async function runWithLockedClassGradeByOperationalClass<T>(
  operationalClassId: string,
  fn: (client: PoolClient, profile: Record<string, unknown>) => Promise<T>,
): Promise<T> {
  const classId = String(operationalClassId || '').trim();
  if (!classId) throw new ClassGradeProfileConflictError('شناسه کلاس نامعتبر است.');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query(
      `SELECT * FROM internship.class_grade_profiles
       WHERE operational_class_id = $1::uuid
       FOR UPDATE`,
      [classId],
    );
    const profile = locked.rows[0];
    if (!profile) throw new ClassGradeProfileConflictError('پروفایل نمره یافت نشد.');
    const result = await fn(client, profile);
    await client.query('COMMIT');
    return result;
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
