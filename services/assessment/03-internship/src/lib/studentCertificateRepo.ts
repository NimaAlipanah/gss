import type { PoolClient } from 'pg';
import { query } from '../db/index.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type StudentCertificateRow = {
  id: string;
  student_user_id: string;
  operational_class_id: string;
  profile_id: string;
  snapshot_version: number;
  certificate_number: string;
  issued_at: string;
  issued_by_user_id: string;
  school_org_path: string;
  status: string;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export function certificateRowToApi(row: StudentCertificateRow) {
  return {
    id: row.id,
    studentUserId: row.student_user_id,
    operationalClassId: row.operational_class_id,
    profileId: row.profile_id,
    snapshotVersion: row.snapshot_version,
    certificateNumber: row.certificate_number,
    issuedAt: row.issued_at,
    issuedByUserId: row.issued_by_user_id,
    schoolOrgPath: row.school_org_path,
    status: row.status,
    meta: row.meta,
  };
}

export async function findCertificateById(id: string): Promise<StudentCertificateRow | null> {
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates WHERE id = $1::uuid`,
    [id],
  );
  return r.rows[0] ?? null;
}

export function isCertificateUniqueViolation(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === '23505',
  );
}

export async function findCertificateByNumber(
  certificateNumber: string,
): Promise<StudentCertificateRow | null> {
  const num = str(certificateNumber);
  if (!num) return null;
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates
     WHERE certificate_number = $1 AND status = 'issued' LIMIT 1`,
    [num],
  );
  return r.rows[0] ?? null;
}

export async function findAnyCertificateByNumber(
  certificateNumber: string,
): Promise<StudentCertificateRow | null> {
  const num = str(certificateNumber);
  if (!num) return null;
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates
     WHERE certificate_number = $1
     ORDER BY CASE WHEN status = 'issued' THEN 0 ELSE 1 END, issued_at DESC
     LIMIT 1`,
    [num],
  );
  return r.rows[0] ?? null;
}

export async function findCertificateByProfileStudent(
  profileId: string,
  studentUserId: string,
): Promise<StudentCertificateRow | null> {
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates
     WHERE profile_id = $1::uuid AND student_user_id = $2 LIMIT 1`,
    [profileId, studentUserId],
  );
  return r.rows[0] ?? null;
}

export async function listCertificatesByStudent(
  studentUserId: string,
): Promise<StudentCertificateRow[]> {
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates
     WHERE student_user_id = $1 AND status = 'issued'
     ORDER BY issued_at DESC`,
    [studentUserId],
  );
  return r.rows;
}

export async function listCertificatesByClass(
  operationalClassId: string,
): Promise<StudentCertificateRow[]> {
  const r = await query<StudentCertificateRow>(
    `SELECT * FROM internship.student_internship_certificates
     WHERE operational_class_id = $1::uuid AND status = 'issued'
     ORDER BY issued_at DESC`,
    [operationalClassId],
  );
  return r.rows;
}

export async function countCertificatesByClass(operationalClassId: string): Promise<number> {
  const r = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM internship.student_internship_certificates
     WHERE operational_class_id = $1::uuid AND status = 'issued'`,
    [operationalClassId],
  );
  return parseInt(r.rows[0]?.n || '0', 10) || 0;
}

export async function insertStudentCertificate(
  input: {
    studentUserId: string;
    operationalClassId: string;
    profileId: string;
    snapshotVersion: number;
    certificateNumber: string;
    issuedByUserId: string;
    schoolOrgPath: string;
    meta?: Record<string, unknown>;
  },
  client?: PoolClient,
): Promise<StudentCertificateRow> {
  const q = client ? client.query.bind(client) : query;
  const r = await q<StudentCertificateRow>(
    `INSERT INTO internship.student_internship_certificates (
       student_user_id, operational_class_id, profile_id, snapshot_version,
       certificate_number, issued_by_user_id, school_org_path, meta
     ) VALUES ($1, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::jsonb)
     RETURNING *`,
    [
      input.studentUserId,
      input.operationalClassId,
      input.profileId,
      input.snapshotVersion,
      input.certificateNumber,
      input.issuedByUserId,
      input.schoolOrgPath,
      JSON.stringify(input.meta || {}),
    ],
  );
  return r.rows[0]!;
}

export async function getLatestSnapshotVersion(profileId: string): Promise<number | null> {
  const r = await query<{ version: number }>(
    `SELECT version FROM internship.class_grade_finalized_snapshots
     WHERE profile_id = $1::uuid
     ORDER BY version DESC LIMIT 1`,
    [profileId],
  );
  const v = r.rows[0]?.version;
  return v != null ? Number(v) : null;
}
