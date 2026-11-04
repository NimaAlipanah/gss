import { internshipApiFetch } from './internshipApiFetch';
import type { ClassGradeTimelineData } from './internship';
import type { InternshipMonitoringTerritoryTree } from './monitoring';

/** مسیر نسبی — internshipApiFetch خودش APP_API_BASE را اضافه می‌کند */
const BASE = '/certificates';
const VERIFY_BASE = '/certificate-receipts';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await internshipApiFetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    data?: T;
    message?: string;
  };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس');
  }
  return body.data as T;
}

export type StudentCertificateSummary = {
  id: string;
  studentUserId: string;
  operationalClassId: string;
  profileId: string;
  snapshotVersion: number;
  certificateNumber: string;
  issuedAt: string;
  issuedByUserId: string;
  schoolOrgPath: string;
  status: string;
  meta?: Record<string, unknown>;
};

export type CertificateClassRow = {
  operationalClassId: string;
  className: string;
  workflowStatus: string;
  studentCount: number;
  passCount: number;
  certificateCount: number;
  courseDisplayName: string;
  major: string;
  grade: string;
};

export type CertificateStudentRow = {
  studentUserId: string;
  studentName: string;
  finalScore: number | null;
  passStatus: string | null;
  certificate: StudentCertificateSummary | null;
};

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
  integrity?: {
    publicCode: string;
    contentHash: string;
    issuedAt: string;
  } | null;
  operationalClassId: string;
  className: string;
  photoUrl?: string | null;
  photoProxyPath?: string | null;
  portrait?: {
    url: string;
    mimeType: string;
    source: 'fava' | 'base64' | 'sida';
  } | null;
  /** کد ملی + کد مدرسه برای عکس سیدا */
  portraitLookup?: {
    nationalCode: string;
    schoolLocalId: string;
    sidaUpstreamUrl?: string | null;
  } | null;
  majorBranch?: string;
  courseHours?: string;
  internshipStartDate?: string;
  internshipLocation?: string;
  idIssuePlace?: string;
};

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

export type MyCertificatesResponse = {
  certificates: StudentCertificateSummary[];
  outcome: StudentGradeOutcome | null;
};

export function fetchMyCertificates() {
  return fetchJson<MyCertificatesResponse>(`${BASE}/me`);
}

export function fetchCertificateClasses() {
  return fetchJson<{ classes: CertificateClassRow[] }>(`${BASE}/classes`);
}

export function fetchCertificateClassStudents(classId: string) {
  return fetchJson<{ students: CertificateStudentRow[] }>(
    `${BASE}/classes/${encodeURIComponent(classId)}/students`,
  );
}

export function issueStudentCertificate(classId: string, studentUserId: string) {
  return fetchJson<{ certificate: StudentCertificateSummary }>(
    `${BASE}/classes/${encodeURIComponent(classId)}/students/${encodeURIComponent(studentUserId)}/issue`,
    { method: 'POST' },
  );
}

export function issueAllClassCertificates(classId: string) {
  return fetchJson<{ issued: StudentCertificateSummary[]; skipped: number }>(
    `${BASE}/classes/${encodeURIComponent(classId)}/issue-all`,
    { method: 'POST' },
  );
}

export function fetchCertificatePrintData(certificateId: string) {
  return fetchJson<StudentCertificatePrintData>(
    `${BASE}/${encodeURIComponent(certificateId)}/print-data`,
  );
}

/** قبل از چاپ — بازخوانی authoritative از سرور (ضد دستکاری DOM) */
export function confirmCertificatePrint(certificateId: string) {
  return fetchJson<{
    confirmedAt: string;
    printData: StudentCertificatePrintData;
  }>(`${BASE}/${encodeURIComponent(certificateId)}/confirm-print`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

/** پیش‌نمایش/چاپ گواهی — همان الگوی مجوز (InternshipPermitPrintHost) */
export function openInternshipCertificatePrint(certificateId: string) {
  const id = String(certificateId || '').trim();
  if (!id || typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('internship:open-certificate-print', { detail: { certificateId: id } }),
  );
}

export type CertificateVerifyResult = {
  verificationStatus: string;
  documentType: string;
  certificate?: {
    id: string;
    certificateNumber: string;
    issuedAt: string;
    studentUserId: string;
  };
  printSummary?: {
    studentName: string;
    nationalId: string;
    school: string;
    region: string;
    province: string;
    finalScore: number | null;
    passStatusFa: string;
  };
  qrValid?: boolean;
  qrMatches?: boolean;
  assertionUrl?: string;
  confirmationFa?: string;
};

export function verifyCertificate(input: { certificateNumber?: string; qrPayload?: string }) {
  return fetchJson<CertificateVerifyResult>(`${VERIFY_BASE}/verify`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchCertificateVerifyHistory(limit = 20) {
  return fetchJson<{
    items: Array<{
      id: string;
      queryType: string;
      certificateNumber: string | null;
      resultStatus: string;
      createdAt: string;
      documentType: string;
    }>;
  }>(`${VERIFY_BASE}/verify/history?limit=${limit}`);
}

export type GradeCertificateMonitoringCaseRow = {
  operationalClassId: string;
  className: string;
  schoolName: string;
  schoolKey: string;
  province: string;
  region: string;
  major: string;
  grade: string;
  workflowStatus: string;
  studentCount: number;
  passCount: number;
  certificateCount: number;
  updatedAt: string;
};

export type GradeCertificateMonitoringDetail = {
  operationalClassId: string;
  className: string;
  schoolName: string;
  schoolKey: string;
  province: string;
  region: string;
  major: string;
  grade: string;
  workflowStatus: string;
  studentCount: number;
  passCount: number;
  certificateCount: number;
  students: Array<{
    studentUserId: string;
    studentName: string;
    finalScore: number | null;
    passStatus: string | null;
    certificate: StudentCertificateSummary | null;
  }>;
};

export function fetchGradeCertificateMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  workflowStatus?: string;
}) {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
  const q = sp.toString();
  return fetchJson<{ items: GradeCertificateMonitoringCaseRow[]; total: number; page: number; pageSize: number }>(
    `/hq/monitoring/grade-certificate-cases${q ? `?${q}` : ''}`,
  );
}

export function fetchGradeCertificateMonitoringDetail(operationalClassId: string) {
  return fetchJson<GradeCertificateMonitoringDetail>(
    `/hq/monitoring/grade-certificate-cases/${encodeURIComponent(operationalClassId)}/detail`,
  );
}

export function fetchGradeCertificateMonitoringTimeline(operationalClassId: string) {
  return fetchJson<ClassGradeTimelineData>(
    `/hq/monitoring/grade-certificate-cases/${encodeURIComponent(operationalClassId)}/timeline`,
  );
}

export function fetchGradeCertificateMonitoringSummary(params: {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}) {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  const q = sp.toString();
  return fetchJson<{
    gradeCertificateCases: {
      totals: { submitted: number; byStatus: Record<string, number> };
      byProvince: InternshipMonitoringTerritoryTree[];
    };
  }>(`/hq/monitoring/grade-certificate-summary${q ? `?${q}` : ''}`);
}

export function normalizeCertificateNumberInput(input: string): string {
  return String(input || '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .trim()
    .toUpperCase();
}

export function isCertificateNumber(code: string): boolean {
  return /^CERT-\d{4}-/i.test(normalizeCertificateNumberInput(code));
}

const OPEN_BADGE_ASSERTION_RE =
  /\/open-badges\/(?:v|assertions)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function isCertificateQrPayload(raw: string): boolean {
  const text = String(raw || '').trim();
  if (OPEN_BADGE_ASSERTION_RE.test(text)) return true;
  if (!text.startsWith('{')) return false;
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    const type = String(obj.type ?? obj.نوع ?? '').trim();
    const context = String(obj['@context'] ?? '');
    if (type === 'Assertion' || context.includes('openbadges')) return true;
    if (type === 'internship_certificate' || type === 'گواهی_کارورزی') return true;
    return Boolean(obj.certificateNumber || obj.شماره);
  } catch {
    return false;
  }
}
