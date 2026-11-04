import type { PoolClient } from 'pg';
import { pool, query } from '../db/index.js';
import { resolveInternshipAcademicYearKey } from './uproProfileMeta.js';
import type { ManagerGrantCadreKind, ManagerGrantEducationalRole } from './managerGrantAssignGate.js';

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

export type ManagerGrantMembershipStatus = 'active' | 'ended';

export type ManagerGrantMembershipRow = {
  id: string;
  personnel_user_id: string;
  national_id: string;
  display_name: string;
  academic_year: string;
  cadre_kind: ManagerGrantCadreKind;
  educational_role: ManagerGrantEducationalRole | null;
  position_code: string;
  position_label: string;
  host_school_org_path: string;
  status: ManagerGrantMembershipStatus;
  assigned_by_user_id: string;
  assigned_at: string;
  acknowledged_at: string;
  ended_at: string | null;
  ended_by_user_id: string | null;
  meta: Record<string, unknown>;
  history: unknown[];
  created_at: string;
  updated_at: string;
};

const COLUMNS = `
  id, personnel_user_id, national_id, display_name, academic_year, cadre_kind,
  educational_role, position_code, position_label, host_school_org_path, status,
  assigned_by_user_id, assigned_at, acknowledged_at,   ended_at, ended_by_user_id,
  meta, history, created_at, updated_at
`;

function mapRow(row: Record<string, unknown>): ManagerGrantMembershipRow {
  const meta = row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta)
    ? (row.meta as Record<string, unknown>)
    : {};
  const kind = str(row.cadre_kind) === 'administrative' ? 'administrative' : 'educational';
  const roleRaw = str(row.educational_role);
  const educationalRole =
    roleRaw === 'workshop_expert' || roleRaw === 'supervisor' ? roleRaw : null;
  return {
    id: str(row.id),
    personnel_user_id: str(row.personnel_user_id),
    national_id: str(row.national_id),
    display_name: str(row.display_name),
    academic_year: str(row.academic_year),
    cadre_kind: kind,
    educational_role: kind === 'administrative' ? null : educationalRole,
    position_code: str(row.position_code).toUpperCase(),
    position_label: str(row.position_label),
    host_school_org_path: str(row.host_school_org_path),
    status: str(row.status) === 'ended' ? 'ended' : 'active',
    assigned_by_user_id: str(row.assigned_by_user_id),
    assigned_at: str(row.assigned_at),
    acknowledged_at: str(row.acknowledged_at),
    ended_at: row.ended_at ? str(row.ended_at) : null,
    ended_by_user_id: row.ended_by_user_id ? str(row.ended_by_user_id) : null,
    meta,
    history: Array.isArray(row.history) ? row.history : [],
    created_at: str(row.created_at),
    updated_at: str(row.updated_at),
  };
}

export async function findActiveManagerGrant(
  personnelUserId: string,
  hostSchoolOrgPath: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<ManagerGrantMembershipRow | null> {
  const host = str(hostSchoolOrgPath);
  if (!str(personnelUserId) || !host) return null;
  const r = await query(
    `SELECT ${COLUMNS}
     FROM internship.manager_granted_cadre_memberships
     WHERE personnel_user_id = $1
       AND academic_year = $2
       AND host_school_org_path = $3
       AND status = 'active'
     LIMIT 1`,
    [str(personnelUserId), academicYear, host],
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function listActiveManagerGrantsForHost(
  hostSchoolOrgPath: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<ManagerGrantMembershipRow[]> {
  const r = await query(
    `SELECT ${COLUMNS}
     FROM internship.manager_granted_cadre_memberships
     WHERE host_school_org_path = $1 AND academic_year = $2 AND status = 'active'
     ORDER BY assigned_at DESC`,
    [str(hostSchoolOrgPath), academicYear],
  );
  return r.rows.map((row) => mapRow(row as Record<string, unknown>));
}

export async function sumActiveAdminHoursForPersonnel(
  personnelId: string,
  schoolOrgPath?: string,
): Promise<number> {
  const pid = str(personnelId);
  if (!pid) return 0;
  const school = str(schoolOrgPath);
  const r = await query<{ hours: string }>(
    school
      ? `SELECT COALESCE(SUM(allocated_hours), 0)::text AS hours
         FROM internship.course_admin_staff_assignments
         WHERE personnel_id = $1 AND status = 'active' AND school_org_path = $2`
      : `SELECT COALESCE(SUM(allocated_hours), 0)::text AS hours
         FROM internship.course_admin_staff_assignments
         WHERE personnel_id = $1 AND status = 'active'`,
    school ? [pid, school] : [pid],
  );
  const n = Number(r.rows[0]?.hours);
  return Number.isFinite(n) ? n : 0;
}

export async function loadPersonnelHourRemovalContext(
  personnelId: string,
  schoolOrgPath: string,
): Promise<{ hours: number; workflowStatus: string | null; regionDecision: string | null }> {
  const pid = str(personnelId);
  const school = str(schoolOrgPath);
  if (!pid || !school) return { hours: 0, workflowStatus: null, regionDecision: null };
  const r = await query<{ hours: string; workflow_status: string | null; region_decision: string | null }>(
    `SELECT a.allocated_hours::text AS hours,
            p.workflow_status,
            p.region_decision
     FROM internship.course_admin_staff_assignments a
     LEFT JOIN internship.course_staff_assignment_profiles p
       ON p.course_permission_id = a.course_permission_id
      AND BTRIM(p.school_org_path) = BTRIM(a.school_org_path)
     WHERE a.personnel_id = $1 AND a.status = 'active' AND BTRIM(a.school_org_path) = $2`,
    [pid, school],
  );
  let hours = 0;
  let workflowStatus: string | null = null;
  let regionDecision: string | null = null;
  for (const row of r.rows) {
    const n = Number(row.hours);
    if (Number.isFinite(n)) hours += n;
    const st = str(row.workflow_status);
    if (st === 'region_approved' || st === 'submitted_to_hrm' || st === 'hrm_approved_locked') {
      workflowStatus = st;
      regionDecision = str(row.region_decision) || regionDecision;
    } else if (st === 'submitted_to_region' && workflowStatus !== 'region_approved') {
      workflowStatus = st;
      regionDecision = str(row.region_decision);
    } else if (!workflowStatus && st) {
      workflowStatus = st;
      regionDecision = str(row.region_decision) || null;
    }
  }
  return { hours, workflowStatus, regionDecision };
}

export async function listActiveManagerGrantPersonnelIds(input: {
  personnelIds: string[];
  hostSchoolOrgPath: string;
  academicYear?: string;
}): Promise<Set<string>> {
  const ids = [...new Set(input.personnelIds.map((id) => str(id)).filter(Boolean))];
  const host = str(input.hostSchoolOrgPath);
  if (!ids.length || !host) return new Set();
  const year = input.academicYear || resolveInternshipAcademicYearKey();
  const r = await query<{ personnel_user_id: string }>(
    `SELECT personnel_user_id
     FROM internship.manager_granted_cadre_memberships
     WHERE status = 'active'
       AND academic_year = $1
       AND host_school_org_path = $2
       AND personnel_user_id = ANY($3::text[])`,
    [year, host, ids],
  );
  return new Set(r.rows.map((row) => str(row.personnel_user_id)).filter(Boolean));
}

export async function insertManagerGrantMembership(input: {
  personnelUserId: string;
  nationalId: string;
  displayName: string;
  academicYear?: string;
  cadreKind: ManagerGrantCadreKind;
  educationalRole: ManagerGrantEducationalRole | null;
  positionCode: string;
  positionLabel: string;
  hostSchoolOrgPath: string;
  assignedByUserId: string;
  meta: Record<string, unknown>;
}, client?: PoolClient): Promise<ManagerGrantMembershipRow> {
  const academicYear = input.academicYear || resolveInternshipAcademicYearKey();
  const r = await runQuery(
    `INSERT INTO internship.manager_granted_cadre_memberships (
       personnel_user_id, national_id, display_name, academic_year, cadre_kind,
       educational_role, position_code, position_label, host_school_org_path, status,
       assigned_by_user_id, acknowledged_at, meta, history
     ) VALUES (
       $1,$2,$3,$4,$5,
       $6,$7,$8,$9,'active',
       $10, NOW(), $11::jsonb, $12::jsonb
     )
     RETURNING ${COLUMNS}`,
    [
      str(input.personnelUserId),
      str(input.nationalId),
      str(input.displayName),
      academicYear,
      input.cadreKind,
      input.educationalRole,
      str(input.positionCode).toUpperCase(),
      str(input.positionLabel),
      str(input.hostSchoolOrgPath),
      str(input.assignedByUserId),
      JSON.stringify(input.meta || {}),
      JSON.stringify(historyOf(input.meta)),
    ],
    client,
  );
  const row = r.rows[0];
  if (!row) throw new Error('ثبت افزودن دستی ناموفق بود');
  return mapRow(row as Record<string, unknown>);
}

export async function updateActiveManagerGrantMeta(input: {
  personnelUserId: string;
  hostSchoolOrgPath: string;
  academicYear: string;
  meta: Record<string, unknown>;
}): Promise<ManagerGrantMembershipRow | null> {
  const r = await query(
    `UPDATE internship.manager_granted_cadre_memberships
     SET meta = $4::jsonb, history = $5::jsonb, updated_at = NOW()
     WHERE personnel_user_id = $1
       AND host_school_org_path = $2
       AND academic_year = $3
       AND status = 'active'
     RETURNING ${COLUMNS}`,
    [
      str(input.personnelUserId),
      str(input.hostSchoolOrgPath),
      str(input.academicYear),
      JSON.stringify(input.meta || {}),
      JSON.stringify(historyOf(input.meta)),
    ],
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

/** ردیف پاک نمی‌شود؛ فقط از فهرست فعال خارج می‌شود تا لاگ و meta بمانند. */
export async function endActiveManagerGrant(input: {
  personnelUserId: string;
  hostSchoolOrgPath: string;
  academicYear: string;
  endedByUserId: string;
  meta: Record<string, unknown>;
}, client?: PoolClient): Promise<ManagerGrantMembershipRow | null> {
  const r = await runQuery(
    `UPDATE internship.manager_granted_cadre_memberships
     SET status = 'ended',
         ended_at = NOW(),
         ended_by_user_id = $4,
         meta = $5::jsonb,
         history = $6::jsonb,
         updated_at = NOW()
     WHERE personnel_user_id = $1
       AND host_school_org_path = $2
       AND academic_year = $3
       AND status = 'active'
     RETURNING ${COLUMNS}`,
    [
      str(input.personnelUserId),
      str(input.hostSchoolOrgPath),
      str(input.academicYear),
      str(input.endedByUserId),
      JSON.stringify(input.meta || {}),
      JSON.stringify(historyOf(input.meta)),
    ],
    client,
  );
  return r.rows[0] ? mapRow(r.rows[0] as Record<string, unknown>) : null;
}

export async function withManagerGrantTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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
