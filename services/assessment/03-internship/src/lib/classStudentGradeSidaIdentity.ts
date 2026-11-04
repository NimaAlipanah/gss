import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import { fetchPersonBriefsByRandIds } from './entityContactLookup.js';
import { listGuestMembershipsForGradeIdentity } from './guestStudentMembershipsRepo.js';
import { nationalIdFromFormData } from './locationRegistrantGender.js';
import { normalizeOrgPath } from './orgPath.js';
import {
  guestOriginSchoolLocalIdFromMeta,
  pickStudentNationalId,
  resolveSchoolLocalIdsByPathsInternal,
  nextSidaSchoolLocalId,
  sidaSchoolLocalIdForStudent,
} from './schoolLocalIdSnapshot.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

type Queryable = { query: PoolClient['query'] };

function dbOf(client?: PoolClient): Queryable {
  return client ?? { query: query as unknown as PoolClient['query'] };
}

export type StudentGradeSidaExisting = {
  nationalId: string;
  sidaSchoolLocalId: string;
};

export type StudentGradeSidaUpdate = {
  studentUserId: string;
  nationalId: string;
  sidaSchoolLocalId: string;
};

export type StudentGradeSidaPlan = {
  classSchoolLocalId: string;
  updates: StudentGradeSidaUpdate[];
};

export function studentsNeedingGradeSidaFill(
  studentUserIds: string[],
  existingByStudent: Map<string, StudentGradeSidaExisting>,
): string[] {
  return studentUserIds.filter((id) => {
    const row = existingByStudent.get(id);
    if (!row) return true;
    return !str(row.nationalId) || !str(row.sidaSchoolLocalId);
  });
}

export function buildStudentGradeSidaUpdate(input: {
  studentUserId: string;
  existing?: StudentGradeSidaExisting;
  classSchoolLocalId: string;
  isGuest: boolean;
  guestOriginSchoolLocalId: string;
  nationalCandidates: unknown[];
}): StudentGradeSidaUpdate | null {
  const existingNational = str(input.existing?.nationalId);
  const existingSida = str(input.existing?.sidaSchoolLocalId);
  const proposedSida = sidaSchoolLocalIdForStudent({
    classSchoolLocalId: input.classSchoolLocalId,
    guestOriginSchoolLocalId: input.guestOriginSchoolLocalId,
    isGuest: input.isGuest,
  });
  const sidaSchoolLocalId = nextSidaSchoolLocalId({
    existing: existingSida,
    next: proposedSida,
    hostSchoolLocalId: input.classSchoolLocalId,
  });
  const nationalId = existingNational || pickStudentNationalId(...input.nationalCandidates);
  if (nationalId === existingNational && sidaSchoolLocalId === existingSida) return null;
  if (!nationalId && !sidaSchoolLocalId) return null;
  return {
    studentUserId: input.studentUserId,
    nationalId,
    sidaSchoolLocalId,
  };
}

async function loadExistingByStudent(
  q: Queryable,
  profileId: string,
  ids: string[],
): Promise<Map<string, StudentGradeSidaExisting>> {
  const existingRes = await q.query<{
    student_user_id: string;
    student_national_id: string;
    sida_school_local_id: string;
  }>(
    `SELECT student_user_id, student_national_id, sida_school_local_id
     FROM internship.class_student_grades
     WHERE profile_id = $1::uuid AND student_user_id = ANY($2::text[])`,
    [profileId, ids],
  );
  return new Map(
    existingRes.rows.map((row) => [
      str(row.student_user_id),
      {
        nationalId: str(row.student_national_id),
        sidaSchoolLocalId: str(row.sida_school_local_id),
      },
    ]),
  );
}

/**
 * منبع هویت سیدا را می‌خواند (شامل HTTP). قبل از قفل/تراکنش صدا بزن.
 * اگر همهٔ ردیف‌ها پر باشند هیچ درخواست خارجی نمی‌زند.
 */
export async function loadStudentGradeSidaSources(input: {
  profileId: string;
  operationalClassId: string;
  studentUserIds: string[];
  client?: PoolClient;
}): Promise<StudentGradeSidaPlan> {
  const ids = [...new Set(input.studentUserIds.map((id) => str(id)).filter(Boolean))];
  const empty: StudentGradeSidaPlan = { classSchoolLocalId: '', updates: [] };
  if (!ids.length) return empty;
  const q = dbOf(input.client);

  const existingByStudent = await loadExistingByStudent(q, input.profileId, ids);
  const needing = studentsNeedingGradeSidaFill(ids, existingByStudent);
  if (!needing.length) return empty;

  const classRes = await q.query<{ school_org_path: string; school_local_id: string; academic_year: string }>(
    `SELECT school_org_path, school_local_id, academic_year
     FROM internship.operational_classes WHERE id = $1::uuid`,
    [input.operationalClassId],
  );
  const cls = classRes.rows[0];
  if (!cls) return empty;
  const schoolOrgPath = str(cls.school_org_path);
  const academicYear = str(cls.academic_year);
  let classSchoolLocalId = str(cls.school_local_id);
  const needsSida = needing.some((id) => !str(existingByStudent.get(id)?.sidaSchoolLocalId));
  if (!classSchoolLocalId && schoolOrgPath && needsSida) {
    const classMap = await resolveSchoolLocalIdsByPathsInternal([schoolOrgPath]);
    classSchoolLocalId = str(classMap.get(normalizeOrgPath(schoolOrgPath)));
  }

  const guests = await listGuestMembershipsForGradeIdentity(
    needing,
    academicYear,
    schoolOrgPath,
    input.client,
  );
  const guestByStudent = new Map(guests.map((g) => [str(g.student_user_id), g]));

  const originPaths = guests
    .filter((g) => !guestOriginSchoolLocalIdFromMeta(g.meta as Record<string, unknown>))
    .map((g) => str(g.origin_school_org_path))
    .filter(Boolean);
  const originMap = originPaths.length
    ? await resolveSchoolLocalIdsByPathsInternal(originPaths)
    : new Map<string, string>();

  const locRes = schoolOrgPath
    ? await q.query<{ student_user_id: string; form_data: Record<string, unknown> | null }>(
        `SELECT DISTINCT ON (lr.student_user_id)
            lr.student_user_id,
            lr.form_data
         FROM internship.location_registrations lr
         WHERE lr.student_user_id = ANY($1::text[])
           AND lr.school_org_path = $2
         ORDER BY lr.student_user_id, lr.updated_at DESC NULLS LAST`,
        [needing, schoolOrgPath],
      )
    : { rows: [] as Array<{ student_user_id: string; form_data: Record<string, unknown> | null }> };
  const locByStudent = new Map(
    locRes.rows.map((row) => [
      str(row.student_user_id),
      row.form_data && typeof row.form_data === 'object' ? row.form_data : {},
    ]),
  );

  const needBriefs = needing.filter((id) => {
    if (str(existingByStudent.get(id)?.nationalId)) return false;
    const guest = guestByStudent.get(id);
    if (pickStudentNationalId(guest?.national_id)) return false;
    const loc = locByStudent.get(id);
    if (
      loc &&
      pickStudentNationalId(
        nationalIdFromFormData(loc),
        loc.studentForeignerCode,
        loc.foreignerCode,
        loc.uniqueCode,
      )
    ) {
      return false;
    }
    return true;
  });
  let briefs = new Map<string, { nationalCode?: string }>();
  if (needBriefs.length) {
    try {
      briefs = await fetchPersonBriefsByRandIds(needBriefs);
    } catch (err) {
      console.warn('[grade-sida-identity] person briefs failed', {
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const updates: StudentGradeSidaUpdate[] = [];
  for (const studentUserId of needing) {
    const guest = guestByStudent.get(studentUserId);
    const originFromMeta = guest
      ? guestOriginSchoolLocalIdFromMeta(guest.meta as Record<string, unknown>)
      : '';
    const originFromPath = guest
      ? str(originMap.get(normalizeOrgPath(guest.origin_school_org_path)))
      : '';
    const loc = locByStudent.get(studentUserId);
    const brief = briefs.get(studentUserId);
    const next = buildStudentGradeSidaUpdate({
      studentUserId,
      existing: existingByStudent.get(studentUserId),
      classSchoolLocalId,
      isGuest: Boolean(guest),
      guestOriginSchoolLocalId: originFromMeta || originFromPath,
      nationalCandidates: [
        guest?.national_id,
        loc ? nationalIdFromFormData(loc) : '',
        loc?.studentForeignerCode,
        loc?.foreignerCode,
        loc?.uniqueCode,
        brief?.nationalCode,
      ],
    });
    if (next) updates.push(next);
  }
  return { classSchoolLocalId, updates };
}

/** فقط DB — بعد از قفل/تراکنش. HTTP ندارد. */
export async function applyStudentGradeSidaPlan(input: {
  profileId: string;
  plan: StudentGradeSidaPlan | null | undefined;
  client?: PoolClient;
}): Promise<void> {
  const updates = input.plan?.updates ?? [];
  if (!updates.length) return;
  const q = dbOf(input.client);
  const host = str(input.plan?.classSchoolLocalId);
  await q.query(
    `UPDATE internship.class_student_grades AS g
     SET student_national_id = CASE
           WHEN BTRIM(g.student_national_id) <> '' THEN g.student_national_id
           ELSE v.national_id
         END,
         sida_school_local_id = CASE
           WHEN BTRIM(COALESCE(v.sida, '')) = '' THEN g.sida_school_local_id
           WHEN BTRIM(COALESCE(g.sida_school_local_id, '')) = '' THEN v.sida
           WHEN BTRIM(COALESCE($5, '')) <> '' AND v.sida = $5 THEN g.sida_school_local_id
           ELSE v.sida
         END,
         updated_at = NOW()
     FROM unnest($2::text[], $3::text[], $4::text[]) AS v(student_user_id, national_id, sida)
     WHERE g.profile_id = $1::uuid
       AND g.student_user_id = v.student_user_id`,
    [
      input.profileId,
      updates.map((u) => u.studentUserId),
      updates.map((u) => u.nationalId),
      updates.map((u) => u.sidaSchoolLocalId),
      host,
    ],
  );
}

/**
 * کد ملی و SchoolId سیدا را روی ردیف نمره پر می‌کند.
 * مهمان: فقط مبدأ. اگر مبدأ پیدا نشد خالی می‌ماند و با میزبان پر/عوض نمی‌شود.
 * کد ملی / شناسه یکتای اتباع خالی را پر می‌کند و بازنویسی نمی‌کند.
 * HTTP را قبل از APPLY انجام می‌دهد؛ اگر همه پر باشند از تابع خارج می‌شود.
 */
export async function fillStudentGradeSidaIdentity(input: {
  profileId: string;
  operationalClassId: string;
  studentUserIds: string[];
  client?: PoolClient;
}): Promise<void> {
  const plan = await loadStudentGradeSidaSources({
    profileId: input.profileId,
    operationalClassId: input.operationalClassId,
    studentUserIds: input.studentUserIds,
  });
  await applyStudentGradeSidaPlan({
    profileId: input.profileId,
    plan,
    client: input.client,
  });
}
