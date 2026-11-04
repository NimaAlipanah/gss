import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

function fdRecord(row: LocationRegistrationRow): Record<string, unknown> {
  return row.form_data && typeof row.form_data === 'object'
    ? (row.form_data as Record<string, unknown>)
    : {};
}

export function isOutsideSchoolApprovedRegistration(row: LocationRegistrationRow): boolean {
  if (row.status !== 'approved') return false;
  const scope = fdStr(row, 'workplaceLocationScope');
  if (scope === 'inside_school') return false;
  if (fdStr(row, 'placementMode') === 'inside_school_classify') return false;
  return scope === 'outside_school' || fdStr(row, 'placementMode') === 'standard' || !scope;
}

/** ابطال متادیتای معرفینامه/QR قبلی (ویرایش پس از تأیید) */
export function clearIntroductionLetterFields(fd: Record<string, unknown>): void {
  delete fd.introductionLetterIssuedAt;
  delete fd.introductionLetterNumber;
  delete fd.introductionLetterTrackingCode;
}

/** دادهٔ استعلام سرپرست کهنه پس از تعویض محل */
export function clearStaleSupervisorInquiryFields(fd: Record<string, unknown>): void {
  delete fd.supervisorInquiryAt;
  delete fd.supervisorInquiryOutcome;
  delete fd.supervisorInquirySnapshot;
  delete fd.workshopExpertPersonnelId;
}

/** پاک‌سازی فیلدهای مسیر داخل هنگام سوئیچ به خارج */
export function clearInsideSchoolLocationFields(fd: Record<string, unknown>): void {
  delete fd.insideSchoolCoursePermissionId;
  delete fd.insideSchoolPermitTitle;
  delete fd.classifiedInsideSchoolAt;
  delete fd.consentNotRequired;
  delete fd.consentWaivedReason;
  delete fd.studentSubmittedSnapshot;
}

/** پاک‌سازی فیلدهای مسیر خارج هنگام سوئیچ به داخل */
export function clearOutsideSchoolLocationFields(fd: Record<string, unknown>): void {
  clearIntroductionLetterFields(fd);
  delete fd.orgIdentifier;
  delete fd.mapLink;
  delete fd.mapLat;
  delete fd.mapLng;
  delete fd.placeId;
}

/** هنگام تأیید محل خارجی — متادیتای معرفینامه در form_data */
export function patchIntroductionLetterOnOutsideApproval(
  approvalPatch: Record<string, unknown>,
  row: LocationRegistrationRow,
  opts?: { forceReissue?: boolean },
): void {
  if (approvalPatch.workplaceLocationScope !== 'outside_school') return;
  const prev = fdRecord(row);
  const nowIso = new Date().toISOString();
  const dayKey = nowIso.slice(0, 10).replace(/-/g, '');
  const shortId = row.id.replace(/-/g, '').slice(0, 6).toUpperCase();
  const force = opts?.forceReissue === true;
  if (force || !str(prev.introductionLetterIssuedAt)) {
    approvalPatch.introductionLetterIssuedAt = nowIso;
  }
  if (force || !str(prev.introductionLetterNumber)) {
    approvalPatch.introductionLetterNumber = `INT-${dayKey.slice(2)}-${shortId}`;
  }
  if (force || !str(prev.introductionLetterTrackingCode)) {
    approvalPatch.introductionLetterTrackingCode = `${shortId}-${dayKey}`;
  }
}

export type IntroductionLetterPrintData = {
  registrationId: string;
  letterNumber: string;
  letterDate: string;
  trackingCode: string;
  issuedAt: string;
  addresseeHonorific: string;
  addresseeName: string;
  addresseeOrgName: string;
  studentFullName: string;
  studentFatherName: string;
  nationalId: string;
  studentNumber: string;
  grade: string;
  major: string;
  majorBranch: string;
  schoolName: string;
  courseHours: string;
  internshipStartDate: string;
  internshipEndDate: string;
  orgName: string;
  orgAddress: string;
  schoolManagerName: string;
  regionExpertLabel: string;
  workplaceManagerName: string;
  qrPayload: string;
};

export function buildIntroductionLetterPrintData(
  row: LocationRegistrationRow,
): IntroductionLetterPrintData | null {
  if (!isOutsideSchoolApprovedRegistration(row)) return null;

  const fd = fdRecord(row);
  const supervisorName = [fdStr(row, 'supervisorFirstName'), fdStr(row, 'supervisorLastName')]
    .filter(Boolean)
    .join(' ');
  const issuedAt =
    normalizeInternshipInstant(fd.introductionLetterIssuedAt) ||
    normalizeInternshipInstant(row.manager_decision_at) ||
    normalizeInternshipInstant(fd.approvedAt) ||
    normalizeInternshipInstant(row.updated_at) ||
    '';

  const letterNumber =
    fdStr(row, 'introductionLetterNumber') ||
    fdStr(row, 'approvalCode') ||
    `INT-${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const trackingCode =
    fdStr(row, 'introductionLetterTrackingCode') ||
    fdStr(row, 'trackingCode') ||
    letterNumber;

  const orgAddressRaw = fdStr(row, 'orgAddress');
  const orgAddress =
    orgAddressRaw.length > 280 || /Error:|removeChild|node_modules/i.test(orgAddressRaw)
      ? '—'
      : orgAddressRaw;

  const supervisorRole = fdStr(row, 'supervisorRole') || 'مدیر محترم';
  const honorific = supervisorRole.indexOf('خانم') >= 0 ? 'سرکار خانم' : 'جناب آقای';

  return {
    registrationId: row.id,
    letterNumber,
    letterDate: issuedAt,
    trackingCode,
    issuedAt,
    addresseeHonorific: honorific,
    addresseeName: supervisorName || '—',
    addresseeOrgName: row.org_name || fdStr(row, 'orgName') || '—',
    studentFullName: row.student_name,
    studentFatherName: fdStr(row, 'studentFatherName') || fdStr(row, 'fatherName') || '—',
    nationalId: fdStr(row, 'nationalId') || fdStr(row, 'natCode'),
    studentNumber: fdStr(row, 'studentNumber') || fdStr(row, 'sidaStudentId') || '—',
    grade: fdStr(row, 'grade'),
    major: fdStr(row, 'major'),
    majorBranch: fdStr(row, 'majorBranch') || fdStr(row, 'activityField') || fdStr(row, 'major'),
    schoolName: row.school || fdStr(row, 'school'),
    courseHours: fdStr(row, 'courseHours'),
    internshipStartDate: fdStr(row, 'internshipStartDate') || fdStr(row, 'courseStartDate') || '',
    internshipEndDate: fdStr(row, 'internshipEndDate') || fdStr(row, 'courseEndDate') || '',
    orgName: row.org_name || fdStr(row, 'orgName'),
    orgAddress,
    schoolManagerName: fdStr(row, 'managerName') || fdStr(row, 'schoolPrincipalName') || '—',
    regionExpertLabel: row.region ? `کارشناس آموزش ${row.region}` : 'کارشناس آموزش ناحیه',
    workplaceManagerName: supervisorName || '—',
    qrPayload: JSON.stringify({
      type: 'internship_introduction_letter',
      id: row.id,
      code: trackingCode,
    }),
  };
}
