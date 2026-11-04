import type { AuthenticatedRequest } from '../middleware/auth.js';
import { buildInternshipCertificateNumber } from './certificateNumber.js';
import {
  assertClassGradeAccess,
  ClassGradeAccessError,
} from './classGradeFlowService.js';
import { isClassGradeFinalLocked } from './classGradeFlowKeys.js';
import {
  appendClassGradeEvent,
  findClassGradeProfileByOperationalClassId,
  listStudentGradesForProfile,
  loadOperationalClassGradeContext,
  type ClassStudentGradeRow,
} from './classGradeRepo.js';
import { assertModuleWriteAccess } from './internshipModuleAccess.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from './schoolRoster.js';
import { evaluateCertificatePrintAccessDecision } from './certificatePrintAccess.js';
import { monitoringActorCoversSchoolOrgPath } from './internshipMonitoringScope.js';

export {
  evaluateCertificatePrintAccessDecision,
  type CertificatePrintAccessDecisionInput,
} from './certificatePrintAccess.js';
import {
  certificateRowToApi,
  countCertificatesByClass,
  findAnyCertificateByNumber,
  findCertificateById,
  findCertificateByProfileStudent,
  getLatestSnapshotVersion,
  insertStudentCertificate,
  isCertificateUniqueViolation,
  listCertificatesByClass,
  listCertificatesByStudent,
  type StudentCertificateRow,
} from './studentCertificateRepo.js';
import {
  prefetchCertificateIssueLookups,
  type CertificateIssueLookupCache,
} from './studentCertificateProfileLookup.js';
import { buildStudentCertificatePrintData } from './studentCertificatePrintData.js';
import { query } from '../db/index.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export class StudentCertificateError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'StudentCertificateError';
    this.status = status;
    this.code = code;
  }
}

export function rethrowCertificateError(err: unknown): never {
  if (err instanceof StudentCertificateError) throw err;
  if (err instanceof Error && err.name === 'ClassGradeAccessError') {
    const e = err as ClassGradeAccessError;
    throw new StudentCertificateError(e.status, 'ACCESS_DENIED', e.message);
  }
  throw err;
}

async function assertManagerIssueAccess(
  req: AuthenticatedRequest,
  operationalClassId: string,
  options?: { moduleId?: 'certificate_issue' | 'grades_management' },
): Promise<{ profileId: string; schoolOrgPath: string }> {
  const moduleId = options?.moduleId ?? 'certificate_issue';
  const writeGate = await assertModuleWriteAccess(req, moduleId);
  if (!writeGate.ok) {
    throw new StudentCertificateError(writeGate.status, 'FORBIDDEN', writeGate.message);
  }
  if (!isSchoolLevelStaffSession(req)) {
    throw new StudentCertificateError(403, 'FORBIDDEN', 'فقط مدیر مدرسه مجاز به صدور گواهی است.');
  }

  const classCtx = await loadOperationalClassGradeContext(operationalClassId);
  if (!classCtx) {
    throw new StudentCertificateError(404, 'CLASS_NOT_FOUND', 'کلاس یافت نشد.');
  }
  assertClassGradeAccess(classCtx, 'manager', str(req.user?.id), activeSchoolOrgPath(req));

  const profile = await findClassGradeProfileByOperationalClassId(operationalClassId);
  if (!profile || !isClassGradeFinalLocked(profile.workflow_status)) {
    throw new StudentCertificateError(
      409,
      'GRADES_NOT_FINAL',
      'صدور گواهی فقط پس از تأیید نهایی نمره کلاس مجاز است.',
    );
  }

  return { profileId: profile.id, schoolOrgPath: classCtx.school_org_path };
}

function assertStudentPass(row: ClassStudentGradeRow): void {
  if (str(row.pass_status) !== 'pass') {
    throw new StudentCertificateError(
      409,
      'STUDENT_NOT_PASSED',
      'گواهی فقط برای هنرجویان قبول‌شده صادر می‌شود.',
    );
  }
}

const CERT_NUMBER_ATTEMPTS = 8;

function isSkippableCertificateIssueError(err: unknown): boolean {
  return (
    err instanceof StudentCertificateError &&
    (err.code === 'STUDENT_NOT_PASSED' ||
      err.code === 'CERTIFICATE_EXISTS' ||
      err.code === 'CERTIFICATE_NUMBER_CONFLICT')
  );
}

async function insertIssuedCertificateRow(input: {
  studentUserId: string;
  operationalClassId: string;
  profileId: string;
  snapshotVersion: number;
  issuedByUserId: string;
  schoolOrgPath: string;
  meta: Record<string, unknown>;
}): Promise<StudentCertificateRow> {
  for (let attempt = 0; attempt < CERT_NUMBER_ATTEMPTS; attempt += 1) {
    const certificateNumber = buildInternshipCertificateNumber(
      input.profileId,
      input.studentUserId,
      attempt,
    );
    try {
      return await insertStudentCertificate({
        ...input,
        certificateNumber,
      });
    } catch (err) {
      if (!isCertificateUniqueViolation(err)) throw err;

      const raced = await findCertificateByProfileStudent(input.profileId, input.studentUserId);
      if (raced?.status === 'issued') return raced;
      if (raced) {
        throw new StudentCertificateError(
          409,
          'CERTIFICATE_EXISTS',
          'برای این هنرجو قبلاً ردیف گواهی ثبت شده است.',
        );
      }

      const occupant = await findAnyCertificateByNumber(certificateNumber);
      if (
        occupant &&
        occupant.student_user_id === input.studentUserId &&
        occupant.profile_id === input.profileId
      ) {
        if (occupant.status === 'issued') return occupant;
        throw new StudentCertificateError(
          409,
          'CERTIFICATE_EXISTS',
          'برای این هنرجو قبلاً ردیف گواهی ثبت شده است.',
        );
      }
    }
  }

  throw new StudentCertificateError(
    409,
    'CERTIFICATE_NUMBER_CONFLICT',
    'صدور گواهی به‌خاطر تداخل شماره ناموفق بود. دوباره تلاش کنید.',
  );
}

function buildIssueMetaFromCache(
  req: AuthenticatedRequest,
  studentUserId: string,
  gradeRow: ClassStudentGradeRow,
  lookupCache: CertificateIssueLookupCache,
): Record<string, unknown> {
  const profileHint = lookupCache.profilesByStudentId.get(str(studentUserId));
  return {
    studentName: gradeRow.student_name,
    nationalId: str(profileHint?.nationalId || profileHint?.natCode),
    fatherName: str(profileHint?.fatherName || profileHint?.studentFatherName),
    birthDate: str(profileHint?.birthDate || profileHint?.birthday),
    schoolLocalId: lookupCache.schoolLocalId,
    managerName: str(req.headers['x-user-name']),
    issuedAtIso: new Date().toISOString(),
  };
}

export async function issueStudentCertificate(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  studentUserId: string;
  /** وقتی از مسیر تأیید نهایی نمره / صدور گروهی صدا زده می‌شود */
  issueAccess?: { profileId: string; schoolOrgPath: string };
  /** از قبل لود شده — جلوگیری از تکرار query در حلقه گروهی */
  gradeRow?: ClassStudentGradeRow;
  snapshotVersion?: number;
  lookupCache?: CertificateIssueLookupCache;
}): Promise<StudentCertificateRow> {
  const { profileId, schoolOrgPath } =
    input.issueAccess ??
    (await assertManagerIssueAccess(input.req, input.operationalClassId));

  const existing = await findCertificateByProfileStudent(profileId, input.studentUserId);
  if (existing?.status === 'issued') return existing;
  if (existing) {
    throw new StudentCertificateError(
      409,
      'CERTIFICATE_EXISTS',
      'برای این هنرجو قبلاً ردیف گواهی ثبت شده است.',
    );
  }

  const snapshotVersion =
    input.snapshotVersion ?? (await getLatestSnapshotVersion(profileId));
  if (!snapshotVersion) {
    throw new StudentCertificateError(409, 'SNAPSHOT_MISSING', 'snapshot نمره نهایی یافت نشد.');
  }

  let gradeRow = input.gradeRow;
  if (!gradeRow || gradeRow.student_user_id !== input.studentUserId) {
    const grades = await listStudentGradesForProfile(profileId);
    gradeRow = grades.find((g) => g.student_user_id === input.studentUserId);
  }
  if (!gradeRow) {
    throw new StudentCertificateError(404, 'STUDENT_GRADE_NOT_FOUND', 'نمره هنرجو یافت نشد.');
  }
  assertStudentPass(gradeRow);

  const lookupCache =
    input.lookupCache ??
    (await prefetchCertificateIssueLookups(input.req, schoolOrgPath, [input.studentUserId]));
  const meta = buildIssueMetaFromCache(input.req, input.studentUserId, gradeRow, lookupCache);
  const row = await insertIssuedCertificateRow({
    studentUserId: input.studentUserId,
    operationalClassId: input.operationalClassId,
    profileId,
    snapshotVersion,
    issuedByUserId: str(input.req.user?.id),
    schoolOrgPath,
    meta,
  });

  await appendClassGradeEvent({
    profileId,
    operationalClassId: input.operationalClassId,
    action: 'certificate_issued',
    actorUserId: str(input.req.user?.id),
    actorRole: 'manager',
    meta: {
      certificateId: row.id,
      certificateNumber: row.certificate_number,
      studentUserId: input.studentUserId,
      snapshotVersion,
    },
  });

  return row;
}

async function issueEligibleCertificatesForClass(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
  issueAccess: { profileId: string; schoolOrgPath: string };
}): Promise<{ issued: StudentCertificateRow[]; skipped: number }> {
  const { profileId, schoolOrgPath } = input.issueAccess;
  const profile = await findClassGradeProfileByOperationalClassId(input.operationalClassId);
  if (!profile || profile.id !== profileId) {
    throw new StudentCertificateError(404, 'PROFILE_NOT_FOUND', 'پروفایل نمره یافت نشد.');
  }

  const [grades, existing, snapshotVersion] = await Promise.all([
    listStudentGradesForProfile(profileId),
    listCertificatesByClass(input.operationalClassId),
    getLatestSnapshotVersion(profileId),
  ]);
  if (!snapshotVersion) {
    throw new StudentCertificateError(409, 'SNAPSHOT_MISSING', 'snapshot نمره نهایی یافت نشد.');
  }

  const existingIds = new Set(existing.map((c) => c.student_user_id));
  const eligible: ClassStudentGradeRow[] = [];
  let skipped = 0;
  for (const gradeRow of grades) {
    if (str(gradeRow.pass_status) !== 'pass') {
      skipped += 1;
      continue;
    }
    if (existingIds.has(gradeRow.student_user_id)) {
      skipped += 1;
      continue;
    }
    eligible.push(gradeRow);
  }

  const lookupCache = await prefetchCertificateIssueLookups(
    input.req,
    schoolOrgPath,
    eligible.map((g) => g.student_user_id),
  );

  const issued: StudentCertificateRow[] = [];
  for (const gradeRow of eligible) {
    try {
      const row = await issueStudentCertificate({
        req: input.req,
        operationalClassId: input.operationalClassId,
        studentUserId: gradeRow.student_user_id,
        issueAccess: input.issueAccess,
        gradeRow,
        snapshotVersion,
        lookupCache,
      });
      issued.push(row);
      existingIds.add(row.student_user_id);
    } catch (err) {
      if (isSkippableCertificateIssueError(err)) {
        skipped += 1;
        continue;
      }
      throw err;
    }
  }

  return { issued, skipped };
}

export async function issueAllEligibleCertificates(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
}): Promise<{ issued: StudentCertificateRow[]; skipped: number }> {
  const issueAccess = await assertManagerIssueAccess(input.req, input.operationalClassId);
  return issueEligibleCertificatesForClass({
    req: input.req,
    operationalClassId: input.operationalClassId,
    issueAccess,
  });
}

/** پس از تأیید نهایی نمره — صدور خودکار برای هنرجویان قبول‌شده */
export async function autoIssueCertificatesAfterManagerApproval(input: {
  req: AuthenticatedRequest;
  operationalClassId: string;
}): Promise<{ issued: StudentCertificateRow[]; skipped: number }> {
  const issueAccess = await assertManagerIssueAccess(input.req, input.operationalClassId, {
    moduleId: 'grades_management',
  });
  return issueEligibleCertificatesForClass({
    req: input.req,
    operationalClassId: input.operationalClassId,
    issueAccess,
  });
}

export async function listCertificateClassesForManager(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
) {
  const r = await query<{
    operational_class_id: string;
    class_name: string;
    workflow_status: string;
    student_count: string;
    pass_count: string;
    cert_count: string;
    course_display_name: string;
    major: string;
    grade: string;
  }>(
    `SELECT oc.id AS operational_class_id,
            oc.class_name,
            cgp.workflow_status,
            COUNT(DISTINCT csg.student_user_id)::text AS student_count,
            COUNT(DISTINCT csg.student_user_id) FILTER (WHERE csg.pass_status = 'pass')::text AS pass_count,
            COUNT(DISTINCT sic.id)::text AS cert_count,
            COALESCE(NULLIF(BTRIM(oc.form_data->>'courseDisplayName'), ''), '') AS course_display_name,
            oc.major,
            oc.grade
     FROM internship.operational_classes oc
     INNER JOIN internship.class_grade_profiles cgp ON cgp.operational_class_id = oc.id
     LEFT JOIN internship.class_student_grades csg ON csg.profile_id = cgp.id
     LEFT JOIN internship.student_internship_certificates sic
       ON sic.operational_class_id = oc.id AND sic.status = 'issued'
     WHERE oc.school_org_path = $1
       AND cgp.workflow_status = 'manager_approved'
     GROUP BY oc.id, oc.class_name, cgp.workflow_status, oc.form_data, oc.major, oc.grade
     ORDER BY oc.class_name`,
    [schoolOrgPath],
  );

  return r.rows.map((row) => ({
    operationalClassId: row.operational_class_id,
    className: row.class_name,
    workflowStatus: row.workflow_status,
    studentCount: Number(row.student_count || 0),
    passCount: Number(row.pass_count || 0),
    certificateCount: Number(row.cert_count || 0),
    courseDisplayName: row.course_display_name,
    major: row.major,
    grade: row.grade,
  }));
}

export async function listCertificateStudentsForClass(
  req: AuthenticatedRequest,
  operationalClassId: string,
) {
  await assertManagerIssueAccess(req, operationalClassId);
  const profile = await findClassGradeProfileByOperationalClassId(operationalClassId);
  if (!profile) {
    throw new StudentCertificateError(404, 'PROFILE_NOT_FOUND', 'پروفایل نمره یافت نشد.');
  }

  const [grades, certs] = await Promise.all([
    listStudentGradesForProfile(profile.id),
    listCertificatesByClass(operationalClassId),
  ]);
  const certByStudent = new Map(certs.map((c) => [c.student_user_id, c]));

  return grades.map((g) => {
    const cert = certByStudent.get(g.student_user_id);
    return {
      studentUserId: g.student_user_id,
      studentName: g.student_name,
      finalScore: g.final_score,
      passStatus: g.pass_status,
      certificate: cert ? certificateRowToApi(cert) : null,
    };
  });
}

export async function listMyCertificates(req: AuthenticatedRequest) {
  const userId = str(req.user?.id);
  if (!userId) {
    throw new StudentCertificateError(401, 'UNAUTHENTICATED', 'عدم احراز هویت');
  }
  const rows = await listCertificatesByStudent(userId);
  const certificates = rows.map(certificateRowToApi);
  const outcome = await loadStudentGradeOutcome(userId);
  return { certificates, outcome };
}

export type StudentGradeOutcome = {
  operationalClassId: string;
  className: string;
  courseDisplayName: string;
  major: string;
  grade: string;
  finalScore: number | null;
  passStatus: string | null;
  workflowStatus: string;
  isFinalized: boolean;
};

async function loadStudentGradeOutcome(studentUserId: string): Promise<StudentGradeOutcome | null> {
  const r = await query<{
    operational_class_id: string;
    class_name: string;
    course_display_name: string;
    major: string;
    school_grade: string;
    final_score: number | null;
    pass_status: string | null;
    workflow_status: string;
  }>(
    `SELECT oc.id AS operational_class_id,
            oc.class_name,
            COALESCE(NULLIF(BTRIM(oc.form_data->>'courseDisplayName'), ''), oc.class_name) AS course_display_name,
            COALESCE(oc.major, '') AS major,
            COALESCE(oc.grade, '') AS school_grade,
            csg.final_score,
            csg.pass_status,
            cgp.workflow_status
     FROM internship.class_student_grades csg
     INNER JOIN internship.class_grade_profiles cgp ON cgp.id = csg.profile_id
     INNER JOIN internship.operational_classes oc ON oc.id = cgp.operational_class_id
     INNER JOIN internship.operational_class_students ocs
       ON ocs.operational_class_id = oc.id
      AND ocs.student_user_id = csg.student_user_id
      AND ocs.status = 'active'
     WHERE csg.student_user_id = $1
     ORDER BY
       CASE WHEN cgp.workflow_status = 'manager_approved' THEN 0 ELSE 1 END,
       cgp.updated_at DESC NULLS LAST,
       csg.updated_at DESC NULLS LAST
     LIMIT 1`,
    [studentUserId],
  );
  const row = r.rows[0];
  if (!row) return null;
  const workflowStatus = str(row.workflow_status);
  return {
    operationalClassId: row.operational_class_id,
    className: str(row.class_name),
    courseDisplayName: str(row.course_display_name),
    major: str(row.major),
    grade: str(row.school_grade),
    finalScore: row.final_score != null ? Number(row.final_score) : null,
    passStatus: str(row.pass_status) || null,
    workflowStatus,
    isFinalized: isClassGradeFinalLocked(workflowStatus),
  };
}

export async function assertCertificatePrintAccess(
  req: AuthenticatedRequest,
  certificate: StudentCertificateRow,
): Promise<void> {
  const userId = str(req.user?.id);
  const isSchoolStaff = isSchoolLevelStaffSession(req);
  const schoolPath = isSchoolStaff ? activeSchoolOrgPath(req) : '';
  const decision = evaluateCertificatePrintAccessDecision({
    userId,
    certificateStudentUserId: str(certificate.student_user_id),
    certificateStatus: str(certificate.status),
    isSchoolStaff,
    activeSchoolOrgPath: schoolPath,
    certificateSchoolOrgPath: str(certificate.school_org_path),
    monitoringCoversSchool: monitoringActorCoversSchoolOrgPath(req, certificate.school_org_path),
  });
  if (!decision.ok) {
    throw new StudentCertificateError(decision.status, decision.code, decision.message);
  }
}

export async function getCertificatePrintData(
  req: AuthenticatedRequest,
  certificateId: string,
) {
  const certificate = await findCertificateById(certificateId);
  if (!certificate) {
    throw new StudentCertificateError(404, 'NOT_FOUND', 'گواهی یافت نشد.');
  }
  await assertCertificatePrintAccess(req, certificate);

  const grades = await listStudentGradesForProfile(certificate.profile_id);
  const gradeRow = grades.find((g) => g.student_user_id === certificate.student_user_id);
  if (!gradeRow) {
    throw new StudentCertificateError(404, 'GRADE_NOT_FOUND', 'نمره هنرجو یافت نشد.');
  }

  return buildStudentCertificatePrintData(req, certificate, gradeRow);
}

/**
 * قبل از چاپ: دوباره از سرور تأیید می‌کند گواهی هنوز issued است و snapshot تازه برمی‌گرداند.
 * دستکاری DOM پیش‌نمایش با این پاسخ جایگزین می‌شود.
 */
export async function confirmCertificatePrint(
  req: AuthenticatedRequest,
  certificateId: string,
) {
  const data = await getCertificatePrintData(req, certificateId);
  if (!data.integrity?.publicCode) {
    throw new StudentCertificateError(
      503,
      'SEAL_UNAVAILABLE',
      'مهر یکپارچگی گواهی پیکربندی نشده است. INTERNSHIP_CERTIFICATE_QR_SECRET را تنظیم کنید.',
    );
  }
  return {
    ok: true as const,
    confirmedAt: new Date().toISOString(),
    printData: data,
  };
}

export async function getClassCertificateCounts(operationalClassId: string) {
  return countCertificatesByClass(operationalClassId);
}
