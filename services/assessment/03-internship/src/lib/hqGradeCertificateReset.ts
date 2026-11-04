/**
 * ریست ستاد — فرآیند ثبت نمره و گواهینامه (internship.grade.submission.v1).
 * soft-reset: کلاس و پروفایل حفظ می‌شوند؛ فلو، نمرات، snapshot و گواهی‌های صادرشده پاک می‌شوند.
 */
import { query } from '../db/index.js';
import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  deleteFlowInstance,
} from './hqInternshipReset.js';
import {
  GRADE_SUBMISSION_FLOW_KEY,
  classGradeSubjectId,
} from './classGradeFlowKeys.js';
import { INTERNSHIP_PUBLISHED_FLOW_LABELS } from './internshipPublishedFlowKeys.js';
import {
  appendClassGradeEvent,
  type ClassGradeProfileRow,
} from './classGradeRepo.js';
import { defaultClassGradeExtra, extraToJson } from './classGradeExtra.js';

export const GRADE_CERTIFICATE_FLOW_TITLE_FA =
  INTERNSHIP_PUBLISHED_FLOW_LABELS[GRADE_SUBMISSION_FLOW_KEY] || 'ثبت نمره و گواهینامه';

export { HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT, HQ_RESET_CANDIDATES_PAGE_SIZE_MAX };

/** فقط پروفایل‌هایی که واقعاً چیزی برای ریست دارند */
const GRADE_RESET_CANDIDATE_SQL = `(
  cgp.workflow_status <> 'not_started'
  OR NULLIF(BTRIM(COALESCE(cgp.flow_instance_id, '')), '') IS NOT NULL
  OR cgp.manager_decision <> 'none'
  OR COALESCE(cgp.students_complete_count, 0) > 0
  OR EXISTS (
    SELECT 1 FROM internship.student_internship_certificates sic
    WHERE sic.profile_id = cgp.id
  )
  OR EXISTS (
    SELECT 1 FROM internship.class_grade_finalized_snapshots fs
    WHERE fs.profile_id = cgp.id
  )
  OR EXISTS (
    SELECT 1 FROM internship.class_student_grades csg
    WHERE csg.profile_id = cgp.id
      AND (
        csg.supervisor_tech IS NOT NULL
        OR csg.supervisor_report IS NOT NULL
        OR csg.supervisor_attendance IS NOT NULL
        OR csg.workshop_tech IS NOT NULL
        OR csg.workshop_attendance IS NOT NULL
        OR csg.final_score IS NOT NULL
        OR csg.target_synced_at IS NOT NULL
      )
  )
)`;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type HqGradeCertificateResetFilters = {
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  classQuery: string;
  academicYear: string;
  workflowStatus: string;
  limit: number;
  offset: number;
};

function buildProfileWhere(filters: HqGradeCertificateResetFilters, startParam = 1): {
  where: string;
  params: unknown[];
  nextParam: number;
} {
  const params: unknown[] = [];
  let p = startParam;
  const clauses: string[] = [
    `oc.status NOT IN ('archived', 'deleted')`,
    `oc.classification_complete = true`,
    GRADE_RESET_CANDIDATE_SQL,
  ];

  if (filters.provincePath) {
    clauses.push(`(
      oc.province ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
      OR cgp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.provincePath);
    p += 1;
  }
  if (filters.regionPath) {
    clauses.push(`(
      oc.region ILIKE $${p} || '%'
      OR oc.school_org_path ILIKE $${p} || '%'
      OR cgp.school_org_path ILIKE $${p} || '%'
    )`);
    params.push(filters.regionPath);
    p += 1;
  }
  if (filters.schoolCode) {
    clauses.push(`(
      oc.school ILIKE '%' || $${p} || '%'
      OR oc.school_org_path ILIKE '%' || $${p} || '%'
      OR oc.school_local_id ILIKE '%' || $${p} || '%'
      OR cgp.school_org_path ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.schoolCode);
    p += 1;
  }
  if (filters.classQuery) {
    clauses.push(`(
      oc.class_name ILIKE '%' || $${p} || '%'
      OR oc.major ILIKE '%' || $${p} || '%'
      OR oc.tracking_code ILIKE '%' || $${p} || '%'
      OR oc.id::text ILIKE '%' || $${p} || '%'
      OR cgp.tracking_code ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.classQuery);
    p += 1;
  }
  if (filters.academicYear) {
    clauses.push(`(
      cgp.academic_year ILIKE '%' || $${p} || '%'
      OR oc.academic_year ILIKE '%' || $${p} || '%'
    )`);
    params.push(filters.academicYear);
    p += 1;
  }
  if (filters.workflowStatus) {
    clauses.push(`cgp.workflow_status = $${p}`);
    params.push(filters.workflowStatus);
    p += 1;
  }

  return { where: `WHERE ${clauses.join(' AND ')}`, params, nextParam: p };
}

export async function listHqGradeCertificateResetCandidates(filters: HqGradeCertificateResetFilters) {
  const { where, params, nextParam } = buildProfileWhere(filters);
  const countR = await query<{ total: string }>(
    `SELECT COUNT(*)::int AS total
     FROM internship.class_grade_profiles cgp
     INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
     ${where}`,
    params,
  );
  const total = parseInt(countR.rows[0]?.total ?? '0', 10) || 0;

  const listParams = [...params, filters.limit, filters.offset];
  const r = await query<Record<string, unknown>>(
    `
    SELECT
      cgp.id AS profile_id,
      cgp.operational_class_id,
      cgp.school_org_path,
      cgp.course_permission_id,
      cgp.academic_year,
      cgp.workflow_status,
      cgp.manager_decision,
      cgp.student_count,
      cgp.students_complete_count,
      cgp.flow_key,
      cgp.flow_instance_id,
      cgp.current_node,
      cgp.flow_business_state,
      cgp.tracking_code,
      cgp.updated_at,
      cgp.created_at,
      oc.class_name,
      oc.school,
      oc.province,
      oc.region,
      oc.major,
      oc.grade,
      oc.location_scope,
      oc.period_type,
      (
        SELECT COUNT(*)::int
        FROM internship.student_internship_certificates sic
        WHERE sic.profile_id = cgp.id AND sic.status = 'issued'
      ) AS certificate_count,
      (
        SELECT COUNT(*)::int
        FROM internship.class_student_grades csg
        WHERE csg.profile_id = cgp.id
      ) AS grade_row_count
    FROM internship.class_grade_profiles cgp
    INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
    ${where}
    ORDER BY cgp.updated_at DESC NULLS LAST
    LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `,
    listParams,
  );

  return {
    filters: {
      provincePath: filters.provincePath || null,
      regionPath: filters.regionPath || null,
      schoolCode: filters.schoolCode || null,
      classQuery: filters.classQuery || null,
      academicYear: filters.academicYear || null,
      workflowStatus: filters.workflowStatus || null,
    },
    classGradeProfiles: r.rows,
    flowKey: GRADE_SUBMISSION_FLOW_KEY,
    flowTitleFa: GRADE_CERTIFICATE_FLOW_TITLE_FA,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      page: filters.limit > 0 ? Math.floor(filters.offset / filters.limit) + 1 : 1,
      totalPages: filters.limit > 0 ? Math.max(1, Math.ceil(total / filters.limit)) : 1,
      total,
    },
  };
}

export async function resetClassGradeProfile(
  profileId: string,
  opts?: { actorUserId?: string | null },
): Promise<{
  profileId: string;
  operationalClassId: string;
  subjectId: string;
  deletedFlowInstance: boolean;
  deletedCertificates: number;
}> {
  const id = str(profileId);
  if (!id) throw new Error('profileId الزامی است');

  const chk = await query<ClassGradeProfileRow>(
    `SELECT * FROM internship.class_grade_profiles WHERE id = $1::uuid`,
    [id],
  );
  const row = chk.rows[0];
  if (!row) throw new Error('پروفایل ثبت نمره یافت نشد');

  const flowKey = str(row.flow_key);
  if (flowKey && flowKey !== GRADE_SUBMISSION_FLOW_KEY) {
    throw new Error('این ردیف از فرآیند ثبت نمره و گواهینامه نیست');
  }

  const operationalClassId = str(row.operational_class_id);
  const subjectId = classGradeSubjectId(operationalClassId) || `cgp:${operationalClassId}`;
  const instanceId = str(row.flow_instance_id);
  let deletedFlowInstance = false;
  if (instanceId) {
    const flowDel = await deleteFlowInstance(instanceId);
    if (!flowDel.ok) {
      throw new Error('حذف نمونهٔ فلو ناموفق بود؛ ردیف دامنه دست‌نخورده است');
    }
    deletedFlowInstance = true;
  }

  const fromStatus = str(row.workflow_status);
  const defaultExtra = extraToJson(defaultClassGradeExtra());

  const certDel = await query<{ c: number }>(
    `WITH deleted AS (
       DELETE FROM internship.student_internship_certificates
       WHERE profile_id = $1::uuid
       RETURNING 1
     )
     SELECT COUNT(*)::int AS c FROM deleted`,
    [id],
  );
  const deletedCertificates = certDel.rows[0]?.c ?? 0;

  await query(`DELETE FROM internship.class_grade_finalized_snapshots WHERE profile_id = $1::uuid`, [id]);

  await query(
    `UPDATE internship.class_student_grades SET
       supervisor_tech = NULL,
       supervisor_report = NULL,
       supervisor_attendance = NULL,
       workshop_tech = NULL,
       workshop_attendance = NULL,
       competency_attained = TRUE,
       supervisor_score = NULL,
       workshop_score = NULL,
       continuous_score = NULL,
       final_score = NULL,
       pass_status = NULL,
       target_synced_at = NULL,
       updated_at = NOW()
     WHERE profile_id = $1::uuid`,
    [id],
  );

  const gradeCount = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM internship.class_student_grades WHERE profile_id = $1::uuid`,
    [id],
  );
  const studentCount = gradeCount.rows[0]?.c ?? 0;

  await query(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = 'not_started',
       manager_decision = 'none',
       manager_comment = '',
       manager_user_id = NULL,
       manager_decided_at = NULL,
       student_count = $2,
       students_complete_count = 0,
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       flow_business_state = NULL,
       tracking_code = NULL,
       extra = $3::jsonb,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [id, studentCount, JSON.stringify(defaultExtra)],
  );

  await appendClassGradeEvent({
    profileId: id,
    operationalClassId,
    action: 'hq_soft_reset',
    actorUserId: opts?.actorUserId ? str(opts.actorUserId) : undefined,
    actorRole: 'hq',
    fromStatus,
    toStatus: 'not_started',
    comment: 'ریست ستاد — soft-reset فرآیند ثبت نمره و گواهینامه',
    meta: {
      subjectId,
      deletedFlowInstance,
      deletedCertificates,
      previousFlowInstanceId: instanceId || null,
      noteFa: 'کلاس‌بندی و کلاس عملیاتی حذف نمی‌شوند',
    },
  });

  return {
    profileId: id,
    operationalClassId,
    subjectId,
    deletedFlowInstance,
    deletedCertificates,
  };
}

export async function resetClassGradeProfilesBulk(
  profileIds: string[],
  opts?: { actorUserId?: string | null },
): Promise<{
  reset: number;
  failed: Array<{ profileId: string; message: string }>;
}> {
  const ids = [...new Set(profileIds.map((v) => str(v)).filter(Boolean))];
  let reset = 0;
  const failed: Array<{ profileId: string; message: string }> = [];
  for (const id of ids) {
    try {
      await resetClassGradeProfile(id, opts);
      reset += 1;
    } catch (e) {
      failed.push({
        profileId: id,
        message: e instanceof Error ? e.message : 'خطای ناشناخته',
      });
    }
  }
  return { reset, failed };
}
