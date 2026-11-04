import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  fetchOrganLocalIdsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchOrganDetailsByPathsMap,
  fetchPersonFullByRandId,
} from './baseEntityClient.js';
import { resolveCoursePermissionContext } from './classClassificationRepo.js';
import { rowToApiStudentGrade, type ClassStudentGradeRow } from './classGradeRepo.js';
import {
  buildCertificateIntegrityPublic,
  buildCertificateSealCanonical,
  type CertificateIntegrityPublic,
} from './certificateIntegritySeal.js';
import {
  buildCertificateQrPayload,
  buildOpenBadgeAssertionUrl,
  buildPublicCertificateInquiryUrl,
  encodeCertificateQrPayload,
  PUBLIC_CERTIFICATE_INQUIRY_PATH,
  resolvePublicOrigin,
} from './certificateVerification.js';
import { findOperationalClassById } from './operationalClassesRepo.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from './orgPath.js';
import { resolveMajorDisplaysByIds, applyMajorDisplay } from './majorDisplay.js';
import type { StudentCertificateRow } from './studentCertificateRepo.js';
import { fetchStudentProfileForSchool, resolveSchoolLocalId } from './studentCertificateProfileLookup.js';
import {
  buildPortraitLookupFallback,
  resolveInternshipStudentPortrait,
  type InternshipPortraitLookupParams,
} from './internshipStudentPortraitResolver.js';
import { formatCertificateInternshipLocation } from './internshipFormDataNormalize.js';
import { pickFirstNonEmpty, resolveIssuePlaceFromBirthMeta } from './personHomoIssuePlace.js';
import { fetchSidaStudentIdentity } from './sidaStudentIdentity.js';
import {
  extractBirthYearFromDateString,
  resolveBirthYearFromPersonHomo,
} from './personHomoBirthYear.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeTenDigitNationalId(value: unknown): string {
  const digits = str(value)
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(0, 10);
  if (digits.length >= 8) return digits.padStart(10, '0');
  return '';
}

function gradeFa(grade: string | null | undefined): string {
  const g = str(grade);
  if (g === '11') return 'پایه یازدهم';
  if (g === '12') return 'پایه دوازدهم';
  return g ? `پایه ${g}` : '—';
}

function passFa(passStatus: string | null | undefined): string {
  if (passStatus === 'pass') return 'قبول';
  if (passStatus === 'fail') return 'مردود';
  return '—';
}

function competencyFa(value: boolean | null | undefined): string {
  if (value === true) return 'کسب شده';
  if (value === false) return 'کسب نشده';
  return '—';
}

export type StudentCertificatePrintData = {
  certificateId: string;
  certificateNumber: string;
  issuedAt: string;
  studentUserId: string;
  studentName: string;
  fatherName: string;
  nationalId: string;
  birthDate: string;
  major: string;
  grade: string;
  gradeFa: string;
  courseTitle: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  managerName: string;
  supervisor: {
    technicalActivity: number | null;
    reportQuality: number | null;
    attendance: number | null;
    score: number | null;
  };
  workshop: {
    technicalActivity: number | null;
    attendance: number | null;
    score: number | null;
  };
  competencyAttained: boolean | null;
  competencyFa: string;
  finalScore: number | null;
  passStatus: string | null;
  passStatusFa: string;
  qrPayload: string;
  verifyPagePath: string;
  /** مهر یکپارچگی ضدجعل — مثل کارنامه */
  integrity: CertificateIntegrityPublic | null;
  operationalClassId: string;
  className: string;
  /** عکس پرسنلی — file-get fava، data URL، یا پروکسی سیدا */
  photoUrl: string | null;
  photoProxyPath?: string | null;
  /** متای عکس — همان الگوی portrait-meta پیش‌ثبت‌نام */
  portrait?: {
    url: string;
    mimeType: string;
    source: 'fava' | 'base64' | 'sida';
  } | null;
  /** کد ملی + کد مدرسه برای استعلام عکس سیدا (همیشه در print-data) */
  portraitLookup?: InternshipPortraitLookupParams | null;
  /** فیلدهای تکمیلی قالب کشوری */
  majorBranch?: string;
  courseHours?: string;
  internshipStartDate?: string;
  internshipLocation?: string;
  idIssuePlace?: string;
};

export async function buildStudentCertificatePrintData(
  req: AuthenticatedRequest,
  certificate: StudentCertificateRow,
  gradeRow: ClassStudentGradeRow,
  managerName?: string,
): Promise<StudentCertificatePrintData> {
  const oc = await findOperationalClassById(certificate.operational_class_id);
  const fd =
    oc?.form_data && typeof oc.form_data === 'object'
      ? (oc.form_data as Record<string, unknown>)
      : {};
  const schoolOrgPath = str(certificate.school_org_path || oc?.school_org_path);
  const provincePath = schoolOrgPath ? provincePathFromOrgPath(schoolOrgPath) : null;
  const regionPath = schoolOrgPath ? regionPathFromOrgPath(schoolOrgPath) : null;
  const namePaths = [schoolOrgPath, provincePath, regionPath].filter(Boolean) as string[];
  const [names, localIds] = await Promise.all([
    fetchOrganNamesByPathsMap(req, namePaths),
    fetchOrganLocalIdsByPathsMap(req, schoolOrgPath ? [schoolOrgPath] : []),
  ]);

  const meta =
    certificate.meta && typeof certificate.meta === 'object'
      ? (certificate.meta as Record<string, unknown>)
      : {};
  let fatherName = str(meta.fatherName);
  let birthDate = str(meta.birthDate);
  let nationalId = pickFirstNonEmpty(meta.nationalId, gradeRow.student_national_id);
  let studentNameFromPerson = '';
  let idIssuePlace = pickFirstNonEmpty(meta.idIssuePlace, meta.birthPlace);
  let birthYear = '';

  const rawMajor = str(oc?.major);

  // موازی: person + محل کارورزی + رشتهٔ رشته + جزئیات organ (به‌جای زنجیرهٔ سریالی)
  const [personFull, lrRow, majorDisplays, organDetails] = await Promise.all([
    fetchPersonFullByRandId(req, certificate.student_user_id),
    query<{
      form_data: Record<string, unknown> | null;
      org_name: string | null;
      org_type: string | null;
      school: string | null;
    }>(
      `SELECT lr.form_data, lr.org_name, lr.org_type, lr.school
       FROM internship.location_registrations lr
       WHERE lr.student_user_id = $1
         AND lr.school_org_path = $2
       ORDER BY lr.updated_at DESC NULLS LAST
       LIMIT 1`,
      [certificate.student_user_id, schoolOrgPath],
    ),
    resolveMajorDisplaysByIds([rawMajor]),
    schoolOrgPath
      ? fetchOrganDetailsByPathsMap(req, [schoolOrgPath])
      : Promise.resolve({} as Record<string, Record<string, unknown>>),
  ]);

  if (personFull) {
    fatherName = pickFirstNonEmpty(personFull.fatherName, fatherName);
    nationalId = pickFirstNonEmpty(personFull.nationalCode, nationalId);
    studentNameFromPerson = str(personFull.displayName);
    birthDate = pickFirstNonEmpty(personFull.birthDate, birthDate);
    idIssuePlace = pickFirstNonEmpty(
      resolveIssuePlaceFromBirthMeta(personFull.birthMeta),
      idIssuePlace,
    );
    birthYear = resolveBirthYearFromPersonHomo(personFull.birthDate, personFull.birthMeta);
  }

  const lrFd =
    lrRow.rows[0]?.form_data && typeof lrRow.rows[0].form_data === 'object'
      ? lrRow.rows[0].form_data
      : {};
  fatherName = pickFirstNonEmpty(
    fatherName,
    lrFd.fatherName,
    lrFd.studentFatherName,
    lrFd.parentName,
  );
  birthDate =
    birthDate ||
    str(lrFd.birthDate || lrFd.birthday || lrFd.dateOfBirth || lrFd.birth_date);
  nationalId = pickFirstNonEmpty(
    nationalId,
    gradeRow.student_national_id,
    lrFd.nationalCode,
    lrFd.natCode,
    lrFd.nationalId,
    lrFd.national_id,
  );

  // فقط اگر هنوز دادهٔ هویتی کم است — لیست کامل هنرجویان مدرسه خیلی سنگین است
  const needsSchoolRosterFallback = !fatherName || !nationalId || !birthDate;
  if (needsSchoolRosterFallback && schoolOrgPath) {
    const profile = await fetchStudentProfileForSchool(
      req,
      certificate.student_user_id,
      schoolOrgPath,
    );
    if (profile) {
      fatherName = pickFirstNonEmpty(fatherName, profile.fatherName, profile.studentFatherName);
      birthDate = birthDate || str(profile.birthDate || profile.birthday);
      nationalId = pickFirstNonEmpty(nationalId, profile.nationalId, profile.natCode);
    }
  }

  const majorDisplay = applyMajorDisplay(rawMajor, majorDisplays);

  const gradeApi = rowToApiStudentGrade(gradeRow);
  const organ = schoolOrgPath ? organDetails[schoolOrgPath] : undefined;
  const organLocalId = str(organ?.localId ?? organ?.local_id);
  let schoolLocalId =
    str(localIds[schoolOrgPath]) ||
    str(meta.schoolLocalId) ||
    organLocalId ||
    str(fd.schoolLocalId) ||
    str(lrFd.schoolLocalId);
  if (!schoolLocalId && schoolOrgPath) {
    schoolLocalId = await resolveSchoolLocalId(req, schoolOrgPath);
  }

  const resolvedNationalId = normalizeTenDigitNationalId(nationalId);
  // سیدا برای گواهی اختیاری است؛ اگر person/meta کافی باشد یا سیدا کند باشد، چاپ را معطل نکن.
  const needsSidaEnrichment = Boolean(
    resolvedNationalId && (!birthDate || !idIssuePlace || !birthYear),
  );
  const portraitSchoolLocalIdsSeed = [
    str(meta.schoolLocalId),
    schoolLocalId,
    organLocalId,
    str(fd.schoolLocalId),
    str(lrFd.schoolLocalId),
  ].filter((id): id is string => Boolean(id));

  const softMs = Math.max(
    500,
    Number.parseInt(String(process.env.INTERNSHIP_CERTIFICATE_SIDA_SOFT_TIMEOUT_MS || '1500'), 10) ||
      1500,
  );

  const sidaPromise = needsSidaEnrichment
    ? Promise.race([
        fetchSidaStudentIdentity(
          resolvedNationalId,
          oc?.academic_year,
          fd.academicYear,
          lrFd.academicYear,
        ).catch(() => null),
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), softMs);
        }),
      ])
    : Promise.resolve(null);

  const portraitPromise = resolvedNationalId
    ? resolveInternshipStudentPortrait(req, {
        studentUserId: certificate.student_user_id,
        nationalCode: resolvedNationalId,
        schoolLocalIds: portraitSchoolLocalIdsSeed,
        photoFileKeys: [''],
      }).catch(() => null)
    : Promise.resolve(null);

  const [sidaIdentity, portraitSeed] = await Promise.all([sidaPromise, portraitPromise]);
  if (sidaIdentity) {
    birthDate = pickFirstNonEmpty(sidaIdentity.birthDateJalali, birthDate);
    birthYear = pickFirstNonEmpty(sidaIdentity.birthYear, birthYear);
    idIssuePlace = pickFirstNonEmpty(sidaIdentity.certificatePlace, idIssuePlace);
  }

  let portraitResolved = portraitSeed;
  // اگر سیدا schoolId بهتری داد و هنوز عکس نداریم، یک بار دیگر با همان id امتحان کن
  if (
    resolvedNationalId &&
    !portraitResolved &&
    sidaIdentity?.schoolId &&
    !portraitSchoolLocalIdsSeed.includes(sidaIdentity.schoolId)
  ) {
    portraitResolved = await resolveInternshipStudentPortrait(req, {
      studentUserId: certificate.student_user_id,
      nationalCode: resolvedNationalId,
      schoolLocalIds: [sidaIdentity.schoolId, ...portraitSchoolLocalIdsSeed],
      photoFileKeys: [sidaIdentity.studentId || ''],
    }).catch(() => null);
  }

  const portraitSchoolLocalIds = [
    sidaIdentity?.schoolId,
    ...portraitSchoolLocalIdsSeed,
  ].filter((id): id is string => Boolean(id));
  const photoUrlFinal = portraitResolved?.photoUrl ?? null;
  const photoProxyPath = portraitResolved?.photoProxyPath ?? null;
  const portraitLookup =
    portraitResolved?.lookup ??
    (resolvedNationalId ? buildPortraitLookupFallback(resolvedNationalId, portraitSchoolLocalIds) : null);

  birthYear = pickFirstNonEmpty(
    birthYear,
    extractBirthYearFromDateString(birthDate),
    extractBirthYearFromDateString(meta.birthDate),
  );

  const publicOrigin = resolvePublicOrigin(req);
  const assertionUrl = buildOpenBadgeAssertionUrl({
    origin: publicOrigin,
    certificateId: certificate.id,
  });
  const inquiryUrl = publicOrigin
    ? buildPublicCertificateInquiryUrl({
        origin: publicOrigin,
        certificateNumber: certificate.certificate_number,
      })
    : '';
  // اگر امضای عمومی ساخته نشد، QR به صفحهٔ استعلام بدون ورود می‌رود — نه به سامانه کارورزی.
  const legacyQrPayload = encodeCertificateQrPayload(
    buildCertificateQrPayload({
      certificateId: certificate.id,
      certificateNumber: certificate.certificate_number,
      studentUserId: certificate.student_user_id,
      schoolLocalId,
    }),
  );
  const qrPayload = assertionUrl || inquiryUrl || legacyQrPayload;

  const courseTitle =
    str(fd.courseDisplayName) ||
    str(fd.planTitle) ||
    str(oc?.class_name) ||
    '—';

  const majorBranch =
    str(fd.majorBranch) ||
    str(fd.majorGroupLabel) ||
    str(fd.activityField) ||
    '';
  const courseHoursRaw = str(fd.courseHours || fd.totalHours);
  let internshipStartDate = str(fd.startDate || fd.planStartDate || (oc as { startDate?: unknown })?.startDate);
  let courseHours = courseHoursRaw;
  const coursePermissionId = str(oc?.course_permission_id);
  if (coursePermissionId) {
    const courseCtx = await resolveCoursePermissionContext(req, coursePermissionId);
    if (courseCtx) {
      if (!internshipStartDate) internshipStartDate = str(courseCtx.startDate);
      if (!courseHours && courseCtx.totalHours) courseHours = String(courseCtx.totalHours);
    }
  }
  const schoolName = str(names[schoolOrgPath] || oc?.school);
  const locationRow = lrRow.rows[0];
  const internshipLocation = formatCertificateInternshipLocation({
    workplaceLocationScope: lrFd.workplaceLocationScope,
    placementMode: lrFd.placementMode,
    orgType: locationRow?.org_type || lrFd.orgType,
    orgName: str(locationRow?.org_name) || str(lrFd.orgName),
    schoolName: schoolName || str(locationRow?.school) || str(lrFd.school),
    classLocationScope: str(fd.locationScope) || str(fd.classType),
  });

  const studentName =
    str(gradeRow.student_name) || str(meta.studentName) || studentNameFromPerson || '—';
  const nationalIdFinal = resolvedNationalId || nationalId || '—';
  const schoolFinal = schoolName || '—';
  const provinceFinal = str(names[provincePath || ''] || oc?.province) || '—';
  const regionFinal = str(names[regionPath || ''] || oc?.region) || '—';
  const issuedAtFinal = normalizeInternshipInstant(certificate.issued_at) || certificate.issued_at;
  const integrity = buildCertificateIntegrityPublic(
    buildCertificateSealCanonical({
      certificateId: certificate.id,
      certificateNumber: certificate.certificate_number,
      studentUserId: certificate.student_user_id,
      studentName,
      nationalId: nationalIdFinal,
      school: schoolFinal,
      schoolLocalId,
      province: provinceFinal,
      region: regionFinal,
      courseTitle,
      finalScore: gradeRow.final_score,
      passStatus: gradeRow.pass_status,
      issuedAt: issuedAtFinal,
    }),
  );

  return {
    certificateId: certificate.id,
    certificateNumber: certificate.certificate_number,
    issuedAt: issuedAtFinal,
    studentUserId: certificate.student_user_id,
    studentName,
    fatherName: fatherName || '—',
    nationalId: nationalIdFinal,
    birthDate: pickFirstNonEmpty(sidaIdentity?.birthDateJalali, birthYear) || '—',
    major: majorDisplay || rawMajor || '—',
    grade: str(oc?.grade),
    gradeFa: gradeFa(oc?.grade),
    courseTitle,
    school: schoolFinal,
    schoolLocalId,
    province: provinceFinal,
    region: regionFinal,
    managerName: managerName || str(meta.managerName) || '—',
    supervisor: {
      technicalActivity: gradeRow.supervisor_tech,
      reportQuality: gradeRow.supervisor_report,
      attendance: gradeRow.supervisor_attendance,
      score: gradeRow.supervisor_score,
    },
    workshop: {
      technicalActivity: gradeRow.workshop_tech,
      attendance: gradeRow.workshop_attendance,
      score: gradeRow.workshop_score,
    },
    competencyAttained: gradeRow.competency_attained,
    competencyFa: competencyFa(gradeRow.competency_attained),
    finalScore: gradeRow.final_score,
    passStatus: gradeRow.pass_status,
    passStatusFa: passFa(gradeRow.pass_status),
    qrPayload,
    verifyPagePath: assertionUrl || inquiryUrl || PUBLIC_CERTIFICATE_INQUIRY_PATH,
    integrity,
    operationalClassId: certificate.operational_class_id,
    className: str(oc?.class_name) || '—',
    photoUrl: photoUrlFinal,
    photoProxyPath,
    portrait: portraitResolved?.portrait ?? null,
    portraitLookup,
    majorBranch,
    courseHours,
    internshipStartDate,
    internshipLocation,
    idIssuePlace: idIssuePlace || '—',
  };
}
