/**
 * پیش‌نمایش و ارسال نمرهٔ تأییدشده به سیدا.
 * نمره، هویت و کد درس از دیتابیس خوانده می‌شود.
 */
import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import { pushKaramoziScoreToSida } from '../integrations/meduSida/pushKaramoziScore.js';
import { appendClassGradeEvent, findClassGradeProfileByOperationalClassId } from './classGradeRepo.js';
import { parseClassGradeExtra } from './classGradeExtra.js';
import {
  applyStudentGradeSidaPlan,
  loadStudentGradeSidaSources,
} from './classStudentGradeSidaIdentity.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolveSidaGradeExportParams,
  type SidaGradeExportParams,
} from './internshipRuntimePolicies.js';
import { fetchOrganLocalIdsByPaths } from './entityContactLookup.js';
import { provincePathFromOrgPath } from './orgPath.js';
import { resolveStudentMajorCodes } from './sidaStudentMajorResolve.js';
import {
  buildSidaGradeExportPlan,
  type SidaGradeExportPlan,
  type SidaGradeExportStudentInput,
  type SidaKaramoziPushOutcome,
} from './sidaGradeExportPlan.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function loadSidaGradeExportPolicy(): Promise<SidaGradeExportParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolveSidaGradeExportParams(mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data));
  } catch {
    return resolveSidaGradeExportParams({});
  }
}

export async function countSidaSentGradeRows(operationalClassId: string): Promise<number> {
  const r = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n
     FROM internship.class_student_grades
     WHERE operational_class_id = $1::uuid
       AND sida_sent_at IS NOT NULL`,
    [operationalClassId],
  );
  return Number(r.rows[0]?.n || 0) || 0;
}

export const SIDA_EDIT_LOCKED_FA =
  'نمرات این کلاس به سیدا ارسال شده و قابل ویرایش نیست.';

/** کد درس کارآموزی برای هر رشتهٔ هنرجو (کلید = همان کد رشتهٔ ورودی). */
async function resolveCourseIdsByMajor(majorCodes: string[]): Promise<Map<string, string>> {
  const majors = [...new Set(majorCodes.map((m) => str(m)).filter(Boolean))];
  const out = new Map<string, string>();
  if (!majors.length) return out;
  const r = await query<{ major: string; sida_course_id: string }>(
    `SELECT DISTINCT ON (m.major) m.major, c.sida_course_id
     FROM unnest($1::text[]) AS m(major)
     JOIN internship.internship_course_catalog c
       ON c.sida_major_id = m.major
       OR (
         LTRIM(c.sida_major_id, '0') <> ''
         AND LTRIM(c.sida_major_id, '0') = LTRIM(m.major, '0')
       )
     ORDER BY m.major, CASE WHEN c.sida_major_id = m.major THEN 0 ELSE 1 END`,
    [majors],
  );
  for (const row of r.rows) out.set(str(row.major), str(row.sida_course_id));
  return out;
}

async function resolveStateId(schoolOrgPath: string): Promise<string> {
  const province = provincePathFromOrgPath(schoolOrgPath);
  if (!province) return '';
  try {
    const map = await fetchOrganLocalIdsByPaths([province]);
    const id = str(map.get(province));
    return /^\d+$/.test(id) ? id : '';
  } catch {
    return '';
  }
}

type GradeJoinRow = {
  student_user_id: string;
  student_name: string;
  student_national_id: string;
  sida_school_local_id: string;
  sida_sent_at: string | null;
  supervisor_tech: number | null;
  supervisor_report: number | null;
  supervisor_attendance: number | null;
  workshop_tech: number | null;
  workshop_attendance: number | null;
  competency_attained: boolean | null;
  final_score: string | number | null;
};

export async function buildSidaGradeExportPreview(operationalClassId: string): Promise<SidaGradeExportPlan | null> {
  const classId = str(operationalClassId);
  const oc = await query<{
    school_org_path: string;
    school_local_id: string;
    classification_complete: boolean;
    major: string;
    grade: string;
    academic_year: string;
    period_type: string;
  }>(
    `SELECT school_org_path, school_local_id, classification_complete,
            major, grade, academic_year, period_type
     FROM internship.operational_classes
     WHERE id = $1::uuid`,
    [classId],
  );
  const classRow = oc.rows[0];
  if (!classRow) return null;

  const profile = await findClassGradeProfileByOperationalClassId(classId);
  if (!profile) return null;

  const active = await query<{ student_user_id: string; student_name: string }>(
    `SELECT ocs.student_user_id,
            COALESCE(NULLIF(BTRIM(g.student_name), ''), ocs.student_user_id) AS student_name
     FROM internship.operational_class_students ocs
     LEFT JOIN internship.class_student_grades g
       ON g.operational_class_id = ocs.operational_class_id
      AND g.student_user_id = ocs.student_user_id
     WHERE ocs.operational_class_id = $1::uuid
       AND ocs.status = 'active'
     ORDER BY student_name ASC, ocs.student_user_id ASC`,
    [classId],
  );

  const sidaPlan = await loadStudentGradeSidaSources({
    profileId: profile.id,
    operationalClassId: classId,
    studentUserIds: active.rows.map((row) => row.student_user_id),
  });
  await applyStudentGradeSidaPlan({ profileId: profile.id, plan: sidaPlan });

  const grades = await query<GradeJoinRow>(
    `SELECT g.student_user_id, g.student_name, g.student_national_id, g.sida_school_local_id,
            g.sida_sent_at, g.supervisor_tech, g.supervisor_report, g.supervisor_attendance,
            g.workshop_tech, g.workshop_attendance, g.competency_attained, g.final_score
     FROM internship.class_student_grades g
     LEFT JOIN internship.operational_class_students ocs
       ON ocs.operational_class_id = g.operational_class_id
      AND ocs.student_user_id = g.student_user_id
      AND ocs.status = 'active'
     WHERE g.profile_id = $1::uuid`,
    [profile.id],
  );
  const gradeByStudent = new Map(grades.rows.map((row) => [str(row.student_user_id), row]));
  const extra = parseClassGradeExtra(profile.extra);

  const unsentIds = active.rows
    .map((row) => str(row.student_user_id))
    .filter((id) => !gradeByStudent.get(id)?.sida_sent_at);
  const [policy, majorByStudent, stateId] = await Promise.all([
    loadSidaGradeExportPolicy(),
    resolveStudentMajorCodes({
      studentUserIds: unsentIds,
      academicYear: str(profile.academic_year) || str(classRow.academic_year),
      schoolOrgPath: str(classRow.school_org_path),
    }),
    resolveStateId(classRow.school_org_path),
  ]);
  const courseIdByMajor = await resolveCourseIdsByMajor([...majorByStudent.values()]);

  const students: SidaGradeExportStudentInput[] = [];
  for (const row of active.rows) {
    const grade = gradeByStudent.get(str(row.student_user_id));
    const finalRaw = grade?.final_score;
    const finalScore = finalRaw == null || finalRaw === '' ? null : Number(finalRaw);
    const majorCode = str(majorByStudent.get(str(row.student_user_id)));
    students.push({
      studentUserId: row.student_user_id,
      studentName: str(grade?.student_name) || str(row.student_name),
      nationalId: str(grade?.student_national_id),
      schoolLocalId: str(grade?.sida_school_local_id),
      majorCode,
      courseId: majorCode ? str(courseIdByMajor.get(majorCode)) : '',
      alreadySent: !!grade?.sida_sent_at,
      grade: {
        supervisorTech: grade?.supervisor_tech ?? null,
        supervisorReport: grade?.supervisor_report ?? null,
        supervisorAttendance: grade?.supervisor_attendance ?? null,
        workshopTech: grade?.workshop_tech ?? null,
        workshopAttendance: grade?.workshop_attendance ?? null,
        competencyAttained: grade ? grade.competency_attained : null,
        finalScore: finalScore != null && Number.isFinite(finalScore) ? finalScore : null,
      },
    });
    if (!grade) {
      students[students.length - 1]!.grade.finalScore = null;
    }
  }

  return buildSidaGradeExportPlan({
    policy,
    classInfo: {
      classificationComplete: classRow.classification_complete === true,
      workflowStatus: profile.workflow_status,
      revisionActive: !!extra.postApprovalRevision?.active,
      rosterStale: extra.classificationRosterStale?.active === true,
      academicYear: str(profile.academic_year) || str(classRow.academic_year),
      periodType: str(classRow.period_type),
      gradeLabel: str(classRow.grade),
      hostSchoolLocalId: str(classRow.school_local_id),
      stateId,
      activeStudentCount: active.rows.length,
    },
    students,
  });
}

export function sidaGradeExportPlanToApi(plan: SidaGradeExportPlan) {
  return {
    canSend: plan.canSend,
    exportStatus: plan.exportStatus,
    locked: plan.locked,
    blockRevision: plan.blockRevision,
    summaryFa: plan.summaryFa,
    pendingCount: plan.pendingCount,
    sentCount: plan.sentCount,
    failedCount: plan.failedCount,
    classIssues: plan.classIssues,
    zeroScoreStudents: plan.zeroScoreStudents,
    students: plan.students.map((student) => ({
      studentUserId: student.studentUserId,
      studentName: student.studentName,
      alreadySent: student.alreadySent,
      competencyFailed: student.competencyFailed,
      ready: !!student.payload,
      issues: student.issues,
    })),
  };
}

async function refreshProfileSidaStatus(profileId: string, client?: PoolClient): Promise<'none' | 'partial' | 'sent'> {
  const q = client ? client.query.bind(client) : query;
  const r = await q<{ active_n: string; sent_n: string }>(
    `SELECT
       COUNT(ocs.student_user_id)::text AS active_n,
       COUNT(ocs.student_user_id) FILTER (WHERE g.sida_sent_at IS NOT NULL)::text AS sent_n
     FROM internship.class_student_grades g
     INNER JOIN internship.operational_class_students ocs
       ON ocs.operational_class_id = g.operational_class_id
      AND ocs.student_user_id = g.student_user_id
      AND ocs.status = 'active'
     WHERE g.profile_id = $1::uuid`,
    [profileId],
  );
  const activeN = Number(r.rows[0]?.active_n || 0) || 0;
  const sentN = Number(r.rows[0]?.sent_n || 0) || 0;
  const status: 'none' | 'partial' | 'sent' =
    sentN <= 0 ? 'none' : activeN > 0 && sentN >= activeN ? 'sent' : 'partial';
  await q(
    `UPDATE internship.class_grade_profiles SET
       sida_export_status = $2,
       sida_sent_at = CASE WHEN $2 = 'sent' THEN COALESCE(sida_sent_at, NOW()) ELSE NULL END,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId, status],
  );
  return status;
}

export async function clearSidaExportMarks(profileId: string): Promise<void> {
  await query(
    `UPDATE internship.class_student_grades
     SET sida_sent_at = NULL, sida_last_error = '', sida_response = NULL, updated_at = NOW()
     WHERE profile_id = $1::uuid`,
    [profileId],
  );
  await query(
    `UPDATE internship.class_grade_profiles
     SET sida_export_status = 'none', sida_sent_at = NULL, updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId],
  );
}

export type SidaGradeExportSendResult = {
  plan: ReturnType<typeof sidaGradeExportPlanToApi>;
  results: Array<{
    studentUserId: string;
    studentName: string;
    ok: boolean;
    message: string;
  }>;
  sentNow: number;
  failedNow: number;
  exportStatus: 'none' | 'partial' | 'sent';
  locked: boolean;
  summaryFa: string;
};

export async function sendClassGradesToSida(input: {
  operationalClassId: string;
  actorUserId: string;
}): Promise<
  | { ok: true; data: SidaGradeExportSendResult }
  | { ok: false; status: number; message: string; plan?: ReturnType<typeof sidaGradeExportPlanToApi> }
> {
  const preview = await buildSidaGradeExportPreview(input.operationalClassId);
  if (!preview) {
    return { ok: false, status: 404, message: 'کلاس یا پروفایل نمره یافت نشد.' };
  }
  const planApi = sidaGradeExportPlanToApi(preview);
  if (!preview.canSend) {
    return { ok: false, status: 409, message: preview.summaryFa, plan: planApi };
  }

  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile) return { ok: false, status: 404, message: 'پروفایل نمره یافت نشد.' };

  const results: SidaGradeExportSendResult['results'] = [];
  let sentNow = 0;
  let failedNow = 0;

  for (const student of preview.students) {
    if (!student.payload || student.alreadySent) continue;
    let outcome: SidaKaramoziPushOutcome;
    try {
      outcome = await pushKaramoziScoreToSida(student.payload);
    } catch {
      outcome = { ok: false, code: 'SIDA_UNREACHABLE', message: 'ارتباط با سیدا قطع است.' };
    }
    if (outcome.ok) {
      sentNow += 1;
      await query(
        `UPDATE internship.class_student_grades SET
           sida_sent_at = NOW(),
           sida_last_error = '',
           sida_response = $3::jsonb,
           updated_at = NOW()
         WHERE profile_id = $1::uuid AND student_user_id = $2`,
        [
          profile.id,
          student.studentUserId,
          JSON.stringify({
            courseId: student.payload.CourseScore.CourseId,
            majorCode: student.majorCode,
            response: outcome.response ?? {},
          }),
        ],
      );
      results.push({
        studentUserId: student.studentUserId,
        studentName: student.studentName,
        ok: true,
        message: 'نمره در سیدا ثبت شد.',
      });
    } else {
      failedNow += 1;
      await query(
        `UPDATE internship.class_student_grades SET
           sida_last_error = $3,
           sida_response = $4::jsonb,
           updated_at = NOW()
         WHERE profile_id = $1::uuid AND student_user_id = $2 AND sida_sent_at IS NULL`,
        [
          profile.id,
          student.studentUserId,
          outcome.message,
          JSON.stringify({
            code: outcome.code,
            courseId: student.payload.CourseScore.CourseId,
            majorCode: student.majorCode,
            response: outcome.response ?? null,
          }),
        ],
      );
      results.push({
        studentUserId: student.studentUserId,
        studentName: student.studentName,
        ok: false,
        message: `${student.studentName} ثبت نشد. ${outcome.message}`,
      });
    }
  }

  const exportStatus = await refreshProfileSidaStatus(profile.id);
  const policy = await loadSidaGradeExportPolicy();
  const locked = exportStatus === 'sent' && policy.lockEditingAfterSuccess;
  const summaryFa =
    failedNow === 0
      ? `${sentNow} نفر در سیدا ثبت شد.`
      : `${sentNow} نفر ثبت شد، ${failedNow} نفر ثبت نشد.`;

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId: input.operationalClassId,
    action: 'sida_exported',
    actorUserId: input.actorUserId,
    actorRole: 'manager',
    fromStatus: profile.workflow_status,
    toStatus: profile.workflow_status,
    comment: summaryFa,
    meta: { sentNow, failedNow, exportStatus, locked },
  });

  const after = await buildSidaGradeExportPreview(input.operationalClassId);
  return {
    ok: true,
    data: {
      plan: after ? sidaGradeExportPlanToApi(after) : planApi,
      results,
      sentNow,
      failedNow,
      exportStatus,
      locked,
      summaryFa,
    },
  };
}
