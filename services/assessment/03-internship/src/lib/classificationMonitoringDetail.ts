import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import type { MonitoringScopeOk } from './internshipMonitoringScope.js';
import {
  findOperationalClassById,
  rowToLegacyPrototypeEnriched,
} from './operationalClassesRepo.js';
import { buildClassifiedStudentsSnapshot } from './classClassificationRepo.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from './majorDisplay.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type ClassificationMonitoringStudentRow = {
  id: string;
  fullName: string;
  nationalCode: string;
  grade: string | null;
  major: string;
  majorGroup: string;
  majorGroupLabel: string;
};

export type ClassificationMonitoringCaseDetail = {
  operationalClassId: string;
  flowKey: string;
  flowInstanceId: string | null;
  status: string;
  flowBusinessState: string | null;
  currentNode: string | null;
  trackingCode: string | null;
  className: string;
  schoolName: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  majorGroup: string;
  majorGroupLabel: string;
  academicYear: string;
  periodType: string;
  locationScope: string;
  coursePermissionId: string;
  permitNumber: string;
  courseDisplayName: string;
  planTitle: string;
  totalHours: number | null;
  maxStudents: number | null;
  supervisorName: string;
  supervisorNationalId: string;
  workshopExpertName: string;
  workshopExpertNationalId: string;
  studentCount: number;
  classificationComplete: boolean;
  classStaffStatus: string;
  createdAt: string;
  updatedAt: string;
  students: ClassificationMonitoringStudentRow[];
};

function mapSnapshotStudent(raw: unknown): ClassificationMonitoringStudentRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    fullName: str(r.fullName) || str(r.name) || '—',
    nationalCode: str(r.nationalCode) || str(r.nationalId) || '',
    grade: r.grade != null && str(r.grade) ? str(r.grade) : null,
    major: str(r.major) || str(r.majorCode) || '',
    majorGroup: str(r.majorGroup) || str(r.professionalGroupKey) || '',
    majorGroupLabel: str(r.majorGroupLabel) || str(r.majorGroup) || '',
  };
}

export async function classificationMonitoringCaseInScope(
  operationalClassId: string,
  scope: MonitoringScopeOk,
): Promise<boolean> {
  const id = str(operationalClassId);
  if (!id) return false;
  const checkParams = [...scope.params, id];
  const check = await query<{ c: number }>(
    `SELECT COUNT(*)::int AS c
     FROM internship.operational_classes oc
     WHERE oc.id = $${scope.params.length + 1}::uuid
       AND oc.status NOT IN ('archived', 'deleted') ${scope.extraWhereSql}`,
    checkParams,
  );
  return (check.rows[0]?.c ?? 0) > 0;
}

export async function buildClassificationMonitoringCaseDetail(
  req: AuthenticatedRequest,
  operationalClassId: string,
): Promise<ClassificationMonitoringCaseDetail | null> {
  const row = await findOperationalClassById(operationalClassId);
  if (!row) return null;

  const proto = await rowToLegacyPrototypeEnriched(row);
  const studentIds = Array.isArray(proto.studentIds) ? (proto.studentIds as string[]) : [];

  let students: ClassificationMonitoringStudentRow[] = [];
  const snapshotRaw = Array.isArray(proto.classifiedStudents) ? proto.classifiedStudents : [];
  if (snapshotRaw.length) {
    students = snapshotRaw
      .map(mapSnapshotStudent)
      .filter((s): s is ClassificationMonitoringStudentRow => s != null);
  } else if (studentIds.length) {
    const snap = await buildClassifiedStudentsSnapshot(
      req,
      studentIds,
      str(proto.coursePermissionId),
    );
    students = snap.map((s) => ({
      id: s.id,
      fullName: s.fullName || s.id,
      nationalCode: s.nationalCode,
      grade: s.grade != null && str(s.grade) ? str(s.grade) : null,
      major: str(s.major) || str(s.majorCode) || '',
      majorGroup: str(s.majorGroup) || str(s.professionalGroupKey) || '',
      majorGroupLabel: str(s.majorGroupLabel) || str(s.majorGroup) || '',
    }));
  }

  const rawMajor = str(proto.major);
  const majorDisplays = await resolveMajorDisplaysByIds([rawMajor]);
  const majorDisplay = applyMajorDisplay(rawMajor, majorDisplays);

  const totalHoursRaw = Number(proto.totalHours);
  const maxStudentsRaw = Number(proto.maxStudents);

  return {
    operationalClassId: row.id,
    flowKey: str(proto.flowKey) || 'internship.classification.v1',
    flowInstanceId: str(proto.flowInstanceId) || null,
    status: str(proto.status) || row.status,
    flowBusinessState: str(proto.flowBusinessState) || row.flow_business_state || null,
    currentNode: str(proto.currentNode) || row.current_node || null,
    trackingCode: str(proto.trackingCode) || row.tracking_code || null,
    className: str(proto.className) || row.class_name,
    schoolName: str(proto.school) || row.school,
    province: str(proto.province) || row.province,
    region: str(proto.region) || row.region,
    grade: str(proto.grade) || row.grade,
    major: majorDisplay || rawMajor,
    majorGroup: str(proto.majorGroup) || row.major_group,
    majorGroupLabel: str(proto.majorGroupLabel) || str(proto.majorGroup) || row.major_group,
    academicYear: str(proto.academicYear) || row.academic_year,
    periodType: str(proto.periodType) || row.period_type,
    locationScope: str(proto.locationScope) || row.location_scope,
    coursePermissionId: str(proto.coursePermissionId) || row.course_permission_id,
    permitNumber: str(proto.permitNumber),
    courseDisplayName: str(proto.courseDisplayName) || str(proto.planTitle),
    planTitle: str(proto.planTitle) || str(proto.courseDisplayName),
    totalHours: Number.isFinite(totalHoursRaw) && totalHoursRaw > 0 ? totalHoursRaw : null,
    maxStudents: Number.isFinite(maxStudentsRaw) && maxStudentsRaw > 0 ? maxStudentsRaw : null,
    supervisorName: str(proto.internalMentorName),
    supervisorNationalId: str(proto.internalMentorNationalId),
    workshopExpertName: str(proto.workshopExpertName),
    workshopExpertNationalId: str(proto.workshopExpertNationalId),
    studentCount: students.length || studentIds.length,
    classificationComplete: Boolean(proto.classificationComplete),
    classStaffStatus: str(proto.classStaffStatus) || row.class_staff_status,
    createdAt: normalizeInternshipInstant(row.created_at) || '',
    updatedAt: normalizeInternshipInstant(row.updated_at) || '',
    students,
  };
}
