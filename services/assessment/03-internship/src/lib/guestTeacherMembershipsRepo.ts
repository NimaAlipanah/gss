import type { PoolClient } from 'pg';
import { pool, query } from '../db/index.js';
import { resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function historyOf(meta: Record<string, unknown> | null | undefined): unknown[] {
  const raw = meta?.history;
  return Array.isArray(raw) ? raw : [];
}

async function runQuery(sql: string, params: unknown[], client?: PoolClient) {
  return client ? client.query(sql, params) : query(sql, params);
}

export type GuestTeacherEducationalRole = 'supervisor' | 'workshop_expert';
export type GuestTeacherMembershipStatus = 'active' | 'ended';

export type GuestTeacherMembershipRow = {
  id: string;
  personnel_user_id: string;
  national_id: string;
  academic_year: string;
  educational_role: GuestTeacherEducationalRole;
  origin_school_org_path: string;
  origin_school_name: string;
  origin_province_name: string;
  origin_region_name: string;
  host_school_org_path: string;
  host_school_name: string;
  host_province_name: string;
  host_region_name: string;
  origin_school_local_id: string;
  host_school_local_id: string;
  status: GuestTeacherMembershipStatus;
  assigned_by_user_id: string;
  assigned_at: string;
  ended_at: string | null;
  ended_by_user_id: string | null;
  meta: Record<string, unknown>;
  history: unknown[];
  created_at: string;
  updated_at: string;
};

const COLUMNS = `
  id, personnel_user_id, national_id, academic_year, educational_role,
  origin_school_org_path, origin_school_name, origin_province_name, origin_region_name,
  host_school_org_path, host_school_name, host_province_name, host_region_name,
  origin_school_local_id, host_school_local_id,
  status, assigned_by_user_id, assigned_at, ended_at, ended_by_user_id,
  meta, history, created_at, updated_at
`;

function mapRow(row: Record<string, unknown>): GuestTeacherMembershipRow {
  const meta = row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta)
    ? (row.meta as Record<string, unknown>)
    : {};
  const role = str(row.educational_role) === 'workshop_expert' ? 'workshop_expert' : 'supervisor';
  return {
    id: str(row.id),
    personnel_user_id: str(row.personnel_user_id),
    national_id: str(row.national_id),
    academic_year: str(row.academic_year),
    educational_role: role,
    origin_school_org_path: str(row.origin_school_org_path),
    origin_school_name: str(row.origin_school_name),
    origin_province_name: str(row.origin_province_name),
    origin_region_name: str(row.origin_region_name),
    origin_school_local_id: str(row.origin_school_local_id),
    host_school_org_path: str(row.host_school_org_path),
    host_school_name: str(row.host_school_name),
    host_province_name: str(row.host_province_name),
    host_region_name: str(row.host_region_name),
    host_school_local_id: str(row.host_school_local_id),
    status: str(row.status) === 'ended' ? 'ended' : 'active',
    assigned_by_user_id: str(row.assigned_by_user_id),
    assigned_at: str(row.assigned_at),
    ended_at: row.ended_at ? str(row.ended_at) : null,
    ended_by_user_id: row.ended_by_user_id ? str(row.ended_by_user_id) : null,
    meta,
    history: Array.isArray(row.history) ? row.history : [],
    created_at: str(row.created_at),
    updated_at: str(row.updated_at),
  };
}

export async function findGuestTeacherMembershipById(
  membershipId: string,
  client?: PoolClient,
): Promise<GuestTeacherMembershipRow | null> {
  const id = str(membershipId);
  if (!id) return null;
  const r = await runQuery(
    `SELECT ${COLUMNS}
     FROM internship.guest_teacher_memberships
     WHERE id = $1::uuid
     LIMIT 1`,
    [id],
    client,
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function findGuestTeacherMembershipByIdForUpdate(
  membershipId: string,
  client: PoolClient,
): Promise<GuestTeacherMembershipRow | null> {
  const id = str(membershipId);
  if (!id) return null;
  const r = await client.query(
    `SELECT ${COLUMNS}
     FROM internship.guest_teacher_memberships
     WHERE id = $1::uuid
     FOR UPDATE`,
    [id],
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function endGuestTeacherMembership(
  input: {
    membershipId: string;
    endedByUserId: string;
    historyEntry: unknown;
    meta: Record<string, unknown>;
  },
  client: PoolClient,
): Promise<GuestTeacherMembershipRow | null> {
  const id = str(input.membershipId);
  if (!id) return null;
  const r = await client.query(
    `UPDATE internship.guest_teacher_memberships
     SET status = 'ended',
         ended_at = NOW(),
         ended_by_user_id = $2,
         history = COALESCE(history, '[]'::jsonb) || jsonb_build_array($3::jsonb),
         meta = $4::jsonb,
         updated_at = NOW()
     WHERE id = $1::uuid AND status = 'active'
     RETURNING ${COLUMNS}`,
    [
      id,
      str(input.endedByUserId),
      JSON.stringify(input.historyEntry || {}),
      JSON.stringify(input.meta || {}),
    ],
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function findActiveGuestTeacherMembership(
  personnelUserId: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<GuestTeacherMembershipRow | null> {
  const r = await query(
    `SELECT ${COLUMNS}
     FROM internship.guest_teacher_memberships
     WHERE personnel_user_id = $1 AND academic_year = $2 AND status = 'active'
     LIMIT 1`,
    [str(personnelUserId), academicYear],
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function listActiveGuestTeachersForHost(
  hostSchoolOrgPath: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<GuestTeacherMembershipRow[]> {
  const r = await query(
    `SELECT ${COLUMNS}
     FROM internship.guest_teacher_memberships
     WHERE host_school_org_path = $1 AND academic_year = $2 AND status = 'active'
     ORDER BY assigned_at DESC`,
    [str(hostSchoolOrgPath), academicYear],
  );
  return r.rows.map((row) => mapRow(row as Record<string, unknown>));
}

export async function insertGuestTeacherMembership(input: {
  personnelUserId: string;
  nationalId: string;
  educationalRole: GuestTeacherEducationalRole;
  academicYear?: string;
  originSchoolOrgPath: string;
  originSchoolName: string;
  originProvinceName: string;
  originRegionName: string;
  hostSchoolOrgPath: string;
  hostSchoolName: string;
  hostProvinceName: string;
  hostRegionName: string;
  originSchoolLocalId?: string;
  hostSchoolLocalId?: string;
  assignedByUserId: string;
  meta: Record<string, unknown>;
}, client?: PoolClient): Promise<GuestTeacherMembershipRow> {
  const academicYear = input.academicYear || resolveInternshipAcademicYearKey();
  const r = await runQuery(
    `INSERT INTO internship.guest_teacher_memberships (
       personnel_user_id, national_id, academic_year, educational_role,
       origin_school_org_path, origin_school_name, origin_province_name, origin_region_name,
       host_school_org_path, host_school_name, host_province_name, host_region_name,
       origin_school_local_id, host_school_local_id,
       status, assigned_by_user_id, meta, history
     ) VALUES (
       $1,$2,$3,$4,
       $5,$6,$7,$8,
       $9,$10,$11,$12,
       $13,$14,
       'active',$15,$16::jsonb,$17::jsonb
     )
     RETURNING ${COLUMNS}`,
    [
      str(input.personnelUserId),
      str(input.nationalId),
      academicYear,
      input.educationalRole,
      str(input.originSchoolOrgPath),
      str(input.originSchoolName),
      str(input.originProvinceName),
      str(input.originRegionName),
      str(input.hostSchoolOrgPath),
      str(input.hostSchoolName),
      str(input.hostProvinceName),
      str(input.hostRegionName),
      str(input.originSchoolLocalId),
      str(input.hostSchoolLocalId),
      str(input.assignedByUserId),
      JSON.stringify(input.meta || {}),
      JSON.stringify(historyOf(input.meta)),
    ],
    client,
  );
  const row = r.rows[0];
  if (!row) throw new Error('ثبت عضویت هنرآموز مهمان ناموفق بود');
  return mapRow(row as Record<string, unknown>);
}

export async function withGuestTeacherTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
