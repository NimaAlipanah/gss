import { query } from '../db/index.js';
import type { MonitoringScopeOk } from './internshipMonitoringScope.js';
import {
  buildPermitTerritoryShells,
  type PermitAggRow,
} from './internshipMonitoringAggregate.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';
import {
  findClassGradeProfileByOperationalClassId,
  listStudentGradesForProfile,
  rowToApiStudentGrade,
} from './classGradeRepo.js';
import { findOperationalClassById } from './operationalClassesRepo.js';
import { listCertificatesByClass, certificateRowToApi } from './studentCertificateRepo.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from './majorDisplay.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export async function queryGradeCertificateMonitoringAggRows(
  scope: MonitoringScopeOk,
): Promise<PermitAggRow[]> {
  const aggSql = `
    SELECT
      COALESCE(NULLIF(BTRIM(oc.school_org_path), ''), 'نامشخص') AS school_key,
      COALESCE(NULLIF(BTRIM(cgp.workflow_status), ''), 'unknown') AS status,
      COUNT(*)::int AS c
    FROM internship.operational_classes oc
    INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
    WHERE oc.status = 'active'
    ${scope.extraWhereSql}
    GROUP BY 1, 2
  `;
  const agg = await query<PermitAggRow>(aggSql, scope.params);
  return agg.rows;
}

export function buildGradeCertificateTerritoryTree(aggRows: PermitAggRow[]) {
  const { allTracks } = buildPermitTerritoryShells(aggRows);
  const statusTotals: Record<string, number> = {};
  let allSubmitted = 0;
  for (const r of aggRows) {
    allSubmitted += r.c;
    statusTotals[r.status] = (statusTotals[r.status] ?? 0) + r.c;
  }
  return {
    totals: { submitted: allSubmitted, byStatus: statusTotals },
    byProvince: allTracks,
  };
}

export async function listGradeCertificateMonitoringCases(input: {
  scope: MonitoringScopeOk;
  page: number;
  pageSize: number;
  schoolKey?: string | null;
  workflowStatus?: string | null;
}) {
  const params = [...input.scope.params];
  let where = `oc.status = 'active' ${input.scope.extraWhereSql.replace(/^ AND /, ' AND ')}`;
  if (input.schoolKey) {
    params.push(input.schoolKey);
    where += ` AND oc.school_org_path = $${params.length}`;
  }
  if (input.workflowStatus) {
    params.push(input.workflowStatus);
    where += ` AND cgp.workflow_status = $${params.length}`;
  }

  const countRes = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n
     FROM internship.operational_classes oc
     INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
     WHERE ${where}`,
    params,
  );
  const total = parseInt(countRes.rows[0]?.n || '0', 10) || 0;
  const offset = (input.page - 1) * input.pageSize;
  params.push(input.pageSize, offset);

  const listRes = await query<{
    id: string;
    class_name: string;
    school: string;
    school_org_path: string;
    province: string;
    region: string;
    major: string;
    grade: string;
    workflow_status: string;
    student_count: string;
    pass_count: string;
    cert_count: string;
    updated_at: string;
  }>(
    `SELECT oc.id, oc.class_name, oc.school, oc.school_org_path, oc.province, oc.region,
            oc.major, oc.grade, cgp.workflow_status,
            COUNT(DISTINCT csg.student_user_id)::text AS student_count,
            COUNT(DISTINCT csg.student_user_id) FILTER (WHERE csg.pass_status = 'pass')::text AS pass_count,
            COUNT(DISTINCT sic.id)::text AS cert_count,
            GREATEST(oc.updated_at, cgp.updated_at)::text AS updated_at
     FROM internship.operational_classes oc
     INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
     LEFT JOIN internship.class_student_grades csg ON csg.profile_id = cgp.id
     LEFT JOIN internship.student_internship_certificates sic
       ON sic.operational_class_id = oc.id AND sic.status = 'issued'
     WHERE ${where}
     GROUP BY oc.id, oc.class_name, oc.school, oc.school_org_path, oc.province, oc.region,
              oc.major, oc.grade, cgp.workflow_status, oc.updated_at, cgp.updated_at
     ORDER BY updated_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return {
    total,
    items: listRes.rows.map((r) => ({
      operationalClassId: r.id,
      className: r.class_name,
      schoolName: r.school,
      schoolKey: r.school_org_path,
      province: r.province,
      region: r.region,
      major: r.major,
      grade: r.grade,
      workflowStatus: r.workflow_status,
      studentCount: Number(r.student_count || 0),
      passCount: Number(r.pass_count || 0),
      certificateCount: Number(r.cert_count || 0),
      updatedAt: normalizeInternshipInstant(r.updated_at) || '',
    })),
  };
}

export async function gradeCertificateCaseInScope(
  operationalClassId: string,
  scope: MonitoringScopeOk,
): Promise<boolean> {
  const id = str(operationalClassId);
  if (!id) return false;
  const checkParams = [...scope.params, id];
  const check = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n
     FROM internship.operational_classes oc
     INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
     WHERE oc.id = $${scope.params.length + 1}::uuid
       AND oc.status = 'active' ${scope.extraWhereSql}`,
    checkParams,
  );
  return (parseInt(check.rows[0]?.n || '0', 10) || 0) > 0;
}

export async function buildGradeCertificateMonitoringCaseDetail(
  operationalClassId: string,
) {
  const oc = await findOperationalClassById(operationalClassId);
  if (!oc) return null;
  const profile = await findClassGradeProfileByOperationalClassId(operationalClassId);
  if (!profile) return null;

  const [grades, certs] = await Promise.all([
    listStudentGradesForProfile(profile.id),
    listCertificatesByClass(operationalClassId),
  ]);
  const certByStudent = new Map(certs.map((c) => [c.student_user_id, c]));
  const majorDisplays = await resolveMajorDisplaysByIds([str(oc.major)]);

  return {
    operationalClassId: oc.id,
    className: oc.class_name,
    schoolName: oc.school,
    schoolKey: oc.school_org_path,
    province: oc.province,
    region: oc.region,
    major: applyMajorDisplay(str(oc.major), majorDisplays),
    grade: oc.grade,
    workflowStatus: profile.workflow_status,
    studentCount: grades.length,
    passCount: grades.filter((g) => g.pass_status === 'pass').length,
    certificateCount: certs.length,
    students: grades.map((g) => ({
      ...rowToApiStudentGrade(g),
      certificate: certByStudent.get(g.student_user_id)
        ? certificateRowToApi(certByStudent.get(g.student_user_id)!)
        : null,
    })),
  };
}
