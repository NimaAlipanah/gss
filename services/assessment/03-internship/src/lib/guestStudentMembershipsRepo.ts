import { query, type InternshipQueryable } from '../db/index.js';
import { resolveInternshipAcademicYearKey } from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function db(client?: InternshipQueryable): InternshipQueryable {
  return client ?? { query };
}

export type GuestStudentMembershipStatus = 'active' | 'ended';

export type GuestStudentMembershipRow = {
  id: string;
  student_user_id: string;
  national_id: string;
  academic_year: string;
  origin_school_org_path: string;
  origin_school_name: string;
  origin_province_name: string;
  origin_region_name: string;
  host_school_org_path: string;
  host_school_name: string;
  host_province_name: string;
  host_region_name: string;
  status: GuestStudentMembershipStatus;
  assigned_by_user_id: string;
  assigned_at: string;
  ended_at: string | null;
  ended_by_user_id: string | null;
  end_reason: string | null;
  meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type InsertGuestStudentMembershipInput = {
  studentUserId: string;
  nationalId: string;
  academicYear?: string;
  originSchoolOrgPath: string;
  originSchoolName: string;
  originProvinceName: string;
  originRegionName: string;
  hostSchoolOrgPath: string;
  hostSchoolName: string;
  hostProvinceName: string;
  hostRegionName: string;
  assignedByUserId: string;
  meta?: Record<string, unknown>;
};

export async function findGuestMembershipById(
  membershipId: string,
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipRow | null> {
  const id = str(membershipId);
  if (!id) return null;
  const r = await db(client).query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships WHERE id = $1::uuid LIMIT 1`,
    [id],
  );
  return r.rows[0] ?? null;
}

export async function findGuestMembershipByIdForUpdate(
  membershipId: string,
  client: InternshipQueryable,
): Promise<GuestStudentMembershipRow | null> {
  const id = str(membershipId);
  if (!id) return null;
  const r = await client.query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships WHERE id = $1::uuid FOR UPDATE`,
    [id],
  );
  return r.rows[0] ?? null;
}

export async function findActiveGuestMembershipForStudent(
  studentUserId: string,
  academicYear = resolveInternshipAcademicYearKey(),
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipRow | null> {
  const sid = str(studentUserId);
  const year = str(academicYear);
  if (!sid || !year) return null;
  const r = await db(client).query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships
     WHERE student_user_id = $1 AND academic_year = $2 AND status = 'active'
     LIMIT 1`,
    [sid, year],
  );
  return r.rows[0] ?? null;
}

export async function listActiveGuestMembershipsForOrigin(
  originSchoolOrgPath: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<GuestStudentMembershipRow[]> {
  const origin = str(originSchoolOrgPath);
  const year = str(academicYear);
  if (!origin || !year) return [];
  const r = await query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships
     WHERE origin_school_org_path = $1 AND academic_year = $2 AND status = 'active'
     ORDER BY assigned_at DESC`,
    [origin, year],
  );
  return r.rows;
}

export async function listActiveGuestMembershipsForStudents(
  studentUserIds: string[],
  academicYear = resolveInternshipAcademicYearKey(),
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipRow[]> {
  const ids = [...new Set(studentUserIds.map((id) => str(id)).filter(Boolean))];
  const year = str(academicYear);
  if (!ids.length || !year) return [];
  const r = await db(client).query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships
     WHERE academic_year = $1 AND status = 'active' AND student_user_id = ANY($2::text[])`,
    [year, ids],
  );
  return r.rows;
}

/** برای SchoolId سیدا: فقط مهمان همین مدرسهٔ میزبان. عضویت فعال و سال کلاس ترجیح دارد. */
export async function listGuestMembershipsForGradeIdentity(
  studentUserIds: string[],
  academicYear = resolveInternshipAcademicYearKey(),
  hostSchoolOrgPath = '',
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipRow[]> {
  const ids = [...new Set(studentUserIds.map((id) => str(id)).filter(Boolean))];
  const year = str(academicYear);
  const host = str(hostSchoolOrgPath);
  if (!ids.length || !host) return [];
  const r = await db(client).query<GuestStudentMembershipRow>(
    `SELECT DISTINCT ON (student_user_id) *
     FROM internship.guest_student_memberships
     WHERE student_user_id = ANY($1::text[])
       AND host_school_org_path = $3
     ORDER BY student_user_id,
       CASE WHEN $2 <> '' AND academic_year = $2 THEN 0 ELSE 1 END,
       CASE WHEN status = 'active' THEN 0 ELSE 1 END,
       assigned_at DESC`,
    [ids, year, host],
  );
  return r.rows;
}

export async function listActiveGuestMembershipsForHost(
  hostSchoolOrgPath: string,
  academicYear = resolveInternshipAcademicYearKey(),
): Promise<GuestStudentMembershipRow[]> {
  const host = str(hostSchoolOrgPath);
  const year = str(academicYear);
  if (!host || !year) return [];
  const r = await query<GuestStudentMembershipRow>(
    `SELECT * FROM internship.guest_student_memberships
     WHERE host_school_org_path = $1 AND academic_year = $2 AND status = 'active'
     ORDER BY assigned_at DESC`,
    [host, year],
  );
  return r.rows;
}

export async function insertGuestStudentMembership(
  input: InsertGuestStudentMembershipInput,
  client?: InternshipQueryable,
): Promise<GuestStudentMembershipRow> {
  const year = str(input.academicYear) || resolveInternshipAcademicYearKey();
  const r = await db(client).query<GuestStudentMembershipRow>(
    `INSERT INTO internship.guest_student_memberships (
       student_user_id, national_id, academic_year,
       origin_school_org_path, origin_school_name, origin_province_name, origin_region_name,
       host_school_org_path, host_school_name, host_province_name, host_region_name,
       status, assigned_by_user_id, meta
     ) VALUES (
       $1, $2, $3,
       $4, $5, $6, $7,
       $8, $9, $10, $11,
       'active', $12, $13::jsonb
     )
     RETURNING *`,
    [
      str(input.studentUserId),
      str(input.nationalId),
      year,
      str(input.originSchoolOrgPath),
      str(input.originSchoolName),
      str(input.originProvinceName),
      str(input.originRegionName),
      str(input.hostSchoolOrgPath),
      str(input.hostSchoolName),
      str(input.hostProvinceName),
      str(input.hostRegionName),
      str(input.assignedByUserId),
      JSON.stringify(input.meta && typeof input.meta === 'object' ? input.meta : {}),
    ],
  );
  const row = r.rows[0];
  if (!row) throw new Error('ثبت عضویت هنرجوی مهمان ناموفق بود');
  return row;
}

export async function endGuestStudentMembership(
  input: { membershipId: string; endedByUserId: string; endReason: string },
  client: InternshipQueryable,
): Promise<GuestStudentMembershipRow | null> {
  const id = str(input.membershipId);
  if (!id) return null;
  const r = await client.query<GuestStudentMembershipRow>(
    `UPDATE internship.guest_student_memberships
     SET status = 'ended',
         ended_at = NOW(),
         ended_by_user_id = $2,
         end_reason = $3,
         updated_at = NOW()
     WHERE id = $1::uuid AND status = 'active'
     RETURNING *`,
    [id, str(input.endedByUserId), str(input.endReason)],
  );
  return r.rows[0] ?? null;
}
