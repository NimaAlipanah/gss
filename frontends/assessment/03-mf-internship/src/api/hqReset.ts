import { APP_API_BASE } from './config';

const HQ_BASE = `${APP_API_BASE}/hq`;

export type HqInternshipResetCandidatesData = {
  academicYearId: string;
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    kind: 'permits' | 'cases';
  };
  permitRequests: Array<Record<string, unknown>>;
  timingCases: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    permitTotal: number;
    caseTotal: number;
    total: number;
  };
};

export const HQ_INTERNSHIP_RESET_PAGE_SIZE = 50;

async function hqJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${HQ_BASE}${path}`, {
    cache: 'no-store',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store',
      Pragma: 'no-cache',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در ارتباط با سرویس کارورزی');
  }
  return body.data as T;
}

export async function fetchHqInternshipResetCandidates(params: {
  academicYearId?: string;
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  kind?: 'permits' | 'cases';
  limit?: number;
  offset?: number;
}): Promise<HqInternshipResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.academicYearId) sp.set('academicYearId', params.academicYearId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.kind) sp.set('kind', params.kind);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  sp.set('_', String(Date.now()));
  const q = sp.toString();
  return hqJson<HqInternshipResetCandidatesData>(`/reset/candidates${q ? `?${q}` : ''}`);
}

export async function hqResetInternshipPermitInstance(instanceId: string): Promise<{ instanceId: string }> {
  return hqJson<{ instanceId: string }>('/reset/permit-instance', {
    method: 'POST',
    body: JSON.stringify({ instanceId }),
  });
}

export async function hqResetInternshipCase(caseId: string): Promise<{ caseId: string; deletedInstances: number }> {
  return hqJson<{ caseId: string; deletedInstances: number }>('/reset/case', {
    method: 'POST',
    body: JSON.stringify({ caseId }),
  });
}

export async function hqResetInternshipCasesBulk(
  caseIds: string[],
): Promise<{ reset: number; failed: Array<{ caseId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ caseId: string; message: string }> }>('/reset/cases-bulk', {
    method: 'POST',
    body: JSON.stringify({ caseIds }),
  });
}

export type HqLocationResetCandidatesData = {
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    studentQuery: string | null;
  };
  locationRegistrations: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    total: number;
  };
};

export async function fetchHqLocationResetCandidates(params: {
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  studentQuery?: string;
  limit?: number;
  offset?: number;
}): Promise<HqLocationResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.studentQuery) sp.set('studentQuery', params.studentQuery);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  sp.set('_', String(Date.now()));
  const q = sp.toString();
  return hqJson<HqLocationResetCandidatesData>(`/reset/location-candidates${q ? `?${q}` : ''}`);
}

export async function hqResetLocationRegistration(
  registrationId: string,
): Promise<{ registrationId: string; deletedFlowInstance: boolean }> {
  return hqJson<{ registrationId: string; deletedFlowInstance: boolean }>('/reset/location-registration', {
    method: 'POST',
    body: JSON.stringify({ registrationId }),
  });
}

export async function hqResetLocationRegistrationsBulk(
  registrationIds: string[],
): Promise<{ reset: number; failed: Array<{ registrationId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ registrationId: string; message: string }> }>(
    '/reset/location-registrations-bulk',
    {
      method: 'POST',
      body: JSON.stringify({ registrationIds }),
    },
  );
}

export type HqClassificationResetCandidatesData = {
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    classQuery: string | null;
  };
  operationalClasses: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    total: number;
  };
};

export async function fetchHqClassificationResetCandidates(params: {
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  classQuery?: string;
  limit?: number;
  offset?: number;
}): Promise<HqClassificationResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.classQuery) sp.set('classQuery', params.classQuery);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  sp.set('_', String(Date.now()));
  const q = sp.toString();
  return hqJson<HqClassificationResetCandidatesData>(`/reset/classification-candidates${q ? `?${q}` : ''}`);
}

export async function hqResetOperationalClass(
  operationalClassId: string,
): Promise<{ operationalClassId: string; deletedFlowInstance: boolean }> {
  return hqJson<{ operationalClassId: string; deletedFlowInstance: boolean }>('/reset/operational-class', {
    method: 'POST',
    body: JSON.stringify({ operationalClassId }),
  });
}

export async function hqResetOperationalClassesBulk(
  operationalClassIds: string[],
): Promise<{ reset: number; failed: Array<{ operationalClassId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ operationalClassId: string; message: string }> }>(
    '/reset/operational-classes-bulk',
    {
      method: 'POST',
      body: JSON.stringify({ operationalClassIds }),
    },
  );
}

export type HqStaffAssignmentResetCandidatesData = {
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    academicYear: string | null;
    workflowStatus: string | null;
  };
  courseStaffProfiles: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    total: number;
  };
};

export async function fetchHqStaffAssignmentResetCandidates(params: {
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  academicYear?: string;
  workflowStatus?: string;
  limit?: number;
  offset?: number;
}): Promise<HqStaffAssignmentResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  sp.set('_', String(Date.now()));
  const q = sp.toString();
  return hqJson<HqStaffAssignmentResetCandidatesData>(
    `/reset/staff-assignment-candidates${q ? `?${q}` : ''}`,
  );
}

export async function hqResetCourseStaffProfile(
  profileId: string,
): Promise<{
  profileId: string;
  subjectId: string;
  deletedFlowInstance: boolean;
  initialWorkflowStatus: string;
}> {
  return hqJson<{
    profileId: string;
    subjectId: string;
    deletedFlowInstance: boolean;
    initialWorkflowStatus: string;
  }>('/reset/course-staff-profile', {
    method: 'POST',
    body: JSON.stringify({ profileId }),
  });
}

export async function hqResetCourseStaffProfilesBulk(
  profileIds: string[],
): Promise<{ reset: number; failed: Array<{ profileId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ profileId: string; message: string }> }>(
    '/reset/course-staff-profiles-bulk',
    {
      method: 'POST',
      body: JSON.stringify({ profileIds }),
    },
  );
}

export type HqGradeCertificateResetCandidatesData = {
  filters: {
    provincePath: string | null;
    regionPath: string | null;
    schoolCode: string | null;
    classQuery: string | null;
    academicYear: string | null;
    workflowStatus: string | null;
  };
  classGradeProfiles: Array<Record<string, unknown>>;
  flowKey: string;
  flowTitleFa: string;
  pagination: {
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    total: number;
  };
};

export async function fetchHqGradeCertificateResetCandidates(params: {
  provincePath?: string;
  regionPath?: string;
  schoolCode?: string;
  classQuery?: string;
  academicYear?: string;
  workflowStatus?: string;
  limit?: number;
  offset?: number;
}): Promise<HqGradeCertificateResetCandidatesData> {
  const sp = new URLSearchParams();
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolCode) sp.set('schoolCode', params.schoolCode);
  if (params.classQuery) sp.set('classQuery', params.classQuery);
  if (params.academicYear) sp.set('academicYear', params.academicYear);
  if (params.workflowStatus) sp.set('workflowStatus', params.workflowStatus);
  if (params.limit != null) sp.set('limit', String(params.limit));
  if (params.offset != null) sp.set('offset', String(params.offset));
  sp.set('_', String(Date.now()));
  const q = sp.toString();
  return hqJson<HqGradeCertificateResetCandidatesData>(
    `/reset/grade-certificate-candidates${q ? `?${q}` : ''}`,
  );
}

export async function hqResetClassGradeProfile(
  profileId: string,
): Promise<{
  profileId: string;
  operationalClassId: string;
  subjectId: string;
  deletedFlowInstance: boolean;
  deletedCertificates: number;
}> {
  return hqJson<{
    profileId: string;
    operationalClassId: string;
    subjectId: string;
    deletedFlowInstance: boolean;
    deletedCertificates: number;
  }>('/reset/class-grade-profile', {
    method: 'POST',
    body: JSON.stringify({ profileId }),
  });
}

export async function hqResetClassGradeProfilesBulk(
  profileIds: string[],
): Promise<{ reset: number; failed: Array<{ profileId: string; message: string }> }> {
  return hqJson<{ reset: number; failed: Array<{ profileId: string; message: string }> }>(
    '/reset/class-grade-profiles-bulk',
    {
      method: 'POST',
      body: JSON.stringify({ profileIds }),
    },
  );
}
