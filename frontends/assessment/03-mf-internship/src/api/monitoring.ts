import { APP_API_BASE } from './config';
import type { CourseStaffAssignmentTimelineData } from './internship';

export type InternshipMonitoringScopeDto = {
  actor: 'hq' | 'region_tree' | 'school';
  orgToken: string | null;
  orgTokenName?: string | null;
  orgTokenLocalId?: string | null;
  canGeoFilter: boolean;
  allowSchoolCodeLookup: boolean;
};

export type InternshipMonitoringTerritoryTree = {
  provincePath: string;
  provinceName?: string | null;
  provinceLocalId?: string | null;
  total: number;
  byStatus: Record<string, number>;
  regions: Array<{
    regionPath: string;
    regionName?: string | null;
    regionLocalId?: string | null;
    total: number;
    byStatus: Record<string, number>;
    schoolCount?: number;
    schools: Array<{
      schoolKey: string;
      schoolName?: string | null;
      schoolLocalId?: string | null;
      total: number;
      byStatus: Record<string, number>;
    }>;
  }>;
};

export type InternshipMonitoringSummaryData = {
  generatedAt: string;
  scope: InternshipMonitoringScopeDto;
  permitCases: {
    totals: { submitted: number; byStatus: Record<string, number> };
    byProvince: InternshipMonitoringTerritoryTree[];
  };
  locationCases?: {
    totals: { submitted: number; byStatus: Record<string, number> };
    byProvince: InternshipMonitoringTerritoryTree[];
  };
};

export type InternshipMonitoringCaseRow = {
  instanceId: string;
  flowKey: string;
  status: string;
  currentNode: string | null;
  submittedAt: string | null;
  updatedAt: string;
  trackingCode: string | null;
  caseId: string | null;
  itemId: string | null;
  caseTitle: string | null;
  schoolName: string | null;
  schoolKey: string;
  schoolLocalId: string | null;
  provinceName?: string | null;
  regionName?: string | null;
  schoolStageTypeLabel?: string | null;
  grade: string | null;
  major: string | null;
  majorBranch: string | null;
  planTitle: string | null;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  courseRoute: string | null;
  regionDecision: string | null;
  provinceDecision: string | null;
  hqDecision: string | null;
  issuedAt: string | null;
};

export type InternshipMonitoringLookupOutcome = 'found' | 'not_found' | 'outside_scope';

export type InternshipMonitoringCaseDetail = {
  instanceId: string;
  flowKey: string;
  status: string;
  currentNode: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
  createdAt: string | null;
  trackingCode: string | null;
  issuedAt: string | null;
  caseId: string | null;
  itemId: string | null;
  participants?: InternshipMonitoringParticipants;
  actionHistory?: InternshipMonitoringActionHistoryRow[];
  formData: Record<string, unknown>;
  periodType: string | null;
  locationScope: string | null;
  courseRoute: string | null;
  summary: {
    caseTitle: unknown;
    schoolName: unknown;
    schoolLocalId: unknown;
    schoolOrgPath: unknown;
    provinceName: unknown;
    regionName: unknown;
    schoolStageTypeLabel: unknown;
    grade: unknown;
    major: unknown;
    majorBranch: unknown;
    planTitle: unknown;
    academicYear: unknown;
    studentCount?: unknown;
    classificationComplete?: unknown;
    flowBusinessState?: unknown;
    wizardStep?: unknown;
    classStaffStatus?: unknown;
    supervisorName?: unknown;
    workshopExpertName?: unknown;
    permitNumber?: unknown;
  };
  decisions: {
    region: { decision: string | null; comment: string | null; decidedAt: string | null };
    province: { decision: string | null; comment: string | null; decidedAt: string | null };
    hq: { decision: string | null; comment: string | null; decidedAt: string | null };
  };
};

export type InternshipMonitoringFlowTimelineData = {
  instanceId: string;
  source: 'flow_internal' | 'domain_events' | 'unavailable';
  flowKey: string | null;
  flowVersion?: number | null;
  status?: string | null;
  currentNode: string | null;
  currentNodeInfo: unknown;
  history: Array<{
    id?: string;
    fromNode?: string | null;
    toNode?: string | null;
    action?: string | null;
    actionFa?: string | null;
    actorId?: string | null;
    actorRole?: string | null;
    actorDisplayFa?: string | null;
    createdAt?: string;
    data?: unknown;
  }>;
};

export type InternshipMonitoringActionHistoryRow = {
  actorId: string;
  actorRole: string;
  action: string;
  actionFa?: string | null;
  actorDisplayFa?: string | null;
  stage: number | null;
  comment: string | null;
  createdAt: string | null;
  meta?: Record<string, unknown>;
};

export type InternshipMonitoringParticipants = {
  managerName: string | null;
  managerId: string | null;
};

const BASE = `${APP_API_BASE}/hq/monitoring`;

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: 'GET', credentials: 'include', cache: 'no-store' });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || body.ok === false) {
    throw new Error(body.message || res.statusText || 'خطا در دریافت داده');
  }
  return body.data as T;
}

export async function fetchInternshipMonitoringSummary(params?: {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<InternshipMonitoringSummaryData> {
  const sp = new URLSearchParams();
  if (params?.provincePath) sp.set('provincePath', params.provincePath);
  if (params?.regionPath) sp.set('regionPath', params.regionPath);
  if (params?.schoolKey) sp.set('schoolKey', params.schoolKey);
  const q = sp.toString();
  return fetchJson(`${BASE}/summary${q ? `?${q}` : ''}`);
}

export async function fetchInternshipMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  schoolLocalId?: string;
  status?: string;
  currentNode?: string;
}): Promise<{
  scope: InternshipMonitoringScopeDto;
  page: number;
  pageSize: number;
  total: number;
  items: InternshipMonitoringCaseRow[];
}> {
  const sp = new URLSearchParams();
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.schoolLocalId) sp.set('schoolLocalId', params.schoolLocalId);
  if (params.status) sp.set('status', params.status);
  if (params.currentNode) sp.set('currentNode', params.currentNode);
  const q = sp.toString();
  return fetchJson(`${BASE}/cases${q ? `?${q}` : ''}`);
}

export async function lookupInternshipMonitoringBySchoolCode(params: {
  schoolLocalId: string;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<{
  items: InternshipMonitoringCaseRow[];
  outcome: InternshipMonitoringLookupOutcome;
  message?: string;
}> {
  const sp = new URLSearchParams();
  sp.set('schoolLocalId', params.schoolLocalId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  return fetchJson(`${BASE}/lookup-by-school-code?${sp.toString()}`);
}

export async function fetchInternshipMonitoringGeoSchools(params: {
  provincePath: string;
  regionPath?: string;
  q?: string;
}): Promise<{ items: Array<{ schoolKey: string; schoolName: string | null; schoolLocalId: string | null }>; total: number }> {
  const sp = new URLSearchParams();
  sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.q?.trim()) sp.set('q', params.q.trim());
  return fetchJson(`${BASE}/geo-schools?${sp.toString()}`);
}

export type InternshipMonitoringTerritoryProcess =
  | 'permit'
  | 'location'
  | 'classification'
  | 'staff_assignment'
  | 'grade_certificate';

export async function fetchInternshipMonitoringTerritorySchools(params: {
  territoryRegionPath: string;
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  process?: InternshipMonitoringTerritoryProcess;
}): Promise<{
  regionPath: string;
  page: number;
  pageSize: number;
  total: number;
  items: Array<{
    schoolKey: string;
    schoolName?: string | null;
    schoolLocalId?: string | null;
    total: number;
    byStatus: Record<string, number>;
  }>;
}> {
  const sp = new URLSearchParams();
  sp.set('territoryRegionPath', params.territoryRegionPath);
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.process && params.process !== 'permit') sp.set('process', params.process);
  return fetchJson(`${BASE}/territory-schools?${sp.toString()}`);
}

export async function fetchInternshipMonitoringFlowTimeline(
  instanceId: string,
): Promise<InternshipMonitoringFlowTimelineData> {
  return fetchJson(`${BASE}/${encodeURIComponent(instanceId)}/flow-timeline`);
}

export async function fetchInternshipMonitoringCaseDetail(
  instanceId: string,
): Promise<InternshipMonitoringCaseDetail> {
  return fetchJson(`${BASE}/${encodeURIComponent(instanceId)}/case-detail`);
}

export type InternshipMonitoringProcessDefinition = {
  processKey: string;
  flowKey: string;
  tabLabel: string;
  enabled: boolean;
  dataSource:
    | 'permit_requests'
    | 'location_registrations'
    | 'operational_classes'
    | 'course_staff_assignment_profiles';
  lookup?: {
    kind: 'school_local_id' | 'student_national_id';
    label: string;
    minDigits?: number;
  };
  treeEnabled: boolean;
};

export type InternshipLocationMonitoringCaseRow = {
  registrationId: string;
  flowKey: string;
  flowInstanceId: string | null;
  currentNode: string | null;
  studentUserId: string;
  studentName: string;
  nationalId: string | null;
  schoolName: string;
  schoolKey: string;
  province: string;
  region: string;
  orgName: string;
  orgType: string;
  activityField: string | null;
  grade: string | null;
  major: string | null;
  status: string;
  assignedByManager: boolean;
  managerDecisionAt: string | null;
  updatedAt: string;
  createdAt: string;
};

export type InternshipLocationWorkflowSummary = {
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  orgName: string;
  orgType: string;
  orgTypeFa: string;
  activityField: string;
  assignedByManager: boolean;
  approvalCode: string;
  trackingCode: string;
  createdAt: string | null;
  updatedAt: string | null;
  managerDecisionAt: string | null;
};

export type InternshipLocationMonitoringTimelineData = {
  registrationId: string;
  flowKey: string;
  status: string;
  source: string;
  summary: InternshipLocationWorkflowSummary;
  history: Array<{
    id: string;
    action: string;
    actionFa: string;
    actorId: string | null;
    actorRole: string;
    fromStatus: string | null;
    toStatus: string | null;
    comment: string;
    createdAt: string | null;
  }>;
};

export async function fetchInternshipMonitoringProcessConfig(): Promise<{
  processes: InternshipMonitoringProcessDefinition[];
}> {
  return fetchJson(`${BASE}/process-config`);
}

export async function fetchInternshipLocationMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  nationalId?: string;
  status?: string;
}): Promise<{ page: number; pageSize: number; total: number; items: InternshipLocationMonitoringCaseRow[] }> {
  const sp = new URLSearchParams();
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.nationalId) sp.set('nationalId', params.nationalId);
  if (params.status) sp.set('status', params.status);
  const q = sp.toString();
  return fetchJson(`${BASE}/location-cases${q ? `?${q}` : ''}`);
}

export async function lookupInternshipLocationByNationalId(params: {
  nationalId: string;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<{
  items: InternshipLocationMonitoringCaseRow[];
  outcome: InternshipMonitoringLookupOutcome;
  message?: string | null;
}> {
  const sp = new URLSearchParams();
  sp.set('nationalId', params.nationalId);
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  return fetchJson(`${BASE}/lookup-location-by-national-id?${sp.toString()}`);
}

export async function fetchInternshipLocationMonitoringTimeline(
  registrationId: string,
): Promise<InternshipLocationMonitoringTimelineData> {
  return fetchJson(`${BASE}/location-cases/${encodeURIComponent(registrationId)}/timeline`);
}

export type InternshipLocationMonitoringCaseDetail = {
  registrationId: string;
  flowKey: string;
  status: string;
  studentName: string;
  school: string;
  orgName: string;
  formData: Record<string, unknown>;
  events: Array<{
    id: string;
    action: string;
    actionFa: string;
    actorRole: string;
    comment: string;
    createdAt: string;
  }>;
};

export async function fetchInternshipLocationMonitoringDetail(
  registrationId: string,
): Promise<InternshipLocationMonitoringCaseDetail> {
  return fetchJson(`${BASE}/location-cases/${encodeURIComponent(registrationId)}/detail`);
}

export type InternshipClassificationMonitoringCaseRow = {
  operationalClassId: string;
  flowKey: string;
  flowInstanceId: string | null;
  currentNode: string | null;
  flowBusinessState: string | null;
  trackingCode: string | null;
  className: string;
  schoolName: string;
  schoolKey: string;
  province: string;
  region: string;
  major: string;
  grade: string;
  coursePermissionId: string;
  locationScope: string;
  periodType: string;
  academicYear: string;
  studentCount: number;
  status: string;
  classificationComplete: boolean;
  classStaffStatus: string;
  staffAssignmentStatus: string;
  updatedAt: string;
  createdAt: string;
};

export type InternshipClassificationMonitoringSummaryData = {
  generatedAt: string;
  scope: InternshipMonitoringScopeDto;
  classificationCases: {
    totals: { submitted: number; byStatus: Record<string, number> };
    byProvince: InternshipMonitoringTerritoryTree[];
  };
};

export async function fetchInternshipClassificationMonitoringSummary(params?: {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<InternshipClassificationMonitoringSummaryData> {
  const sp = new URLSearchParams();
  if (params?.provincePath) sp.set('provincePath', params.provincePath);
  if (params?.regionPath) sp.set('regionPath', params.regionPath);
  if (params?.schoolKey) sp.set('schoolKey', params.schoolKey);
  const q = sp.toString();
  return fetchJson(`${BASE}/classification-summary${q ? `?${q}` : ''}`);
}

export async function fetchInternshipClassificationMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  status?: string;
  currentNode?: string;
}): Promise<{ page: number; pageSize: number; total: number; items: InternshipClassificationMonitoringCaseRow[] }> {
  const sp = new URLSearchParams();
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.status) sp.set('status', params.status);
  if (params.currentNode) sp.set('currentNode', params.currentNode);
  const q = sp.toString();
  return fetchJson(`${BASE}/classification-cases${q ? `?${q}` : ''}`);
}

export type InternshipClassificationMonitoringStudentRow = {
  id: string;
  fullName: string;
  nationalCode: string;
  grade: string | null;
  major: string;
  majorGroup: string;
  majorGroupLabel: string;
};

export type InternshipClassificationMonitoringCaseDetail = {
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
  students: InternshipClassificationMonitoringStudentRow[];
};

export async function fetchInternshipClassificationMonitoringDetail(
  operationalClassId: string,
): Promise<InternshipClassificationMonitoringCaseDetail> {
  return fetchJson(
    `${BASE}/classification-cases/${encodeURIComponent(operationalClassId)}/detail`,
  );
}

export type InternshipStaffAssignmentMonitoringCaseRow = {
  profileId: string;
  flowKey: string;
  flowInstanceId: string | null;
  currentNode: string | null;
  flowBusinessState: string | null;
  trackingCode: string | null;
  coursePermissionId: string;
  schoolName: string;
  schoolKey: string;
  province: string;
  region: string;
  academicYear: string;
  timingPermissionId: string;
  workflowStatus: string;
  status: string;
  regionStatus: string;
  hrmStatus: string;
  hourCapTotal: number;
  hourCapAllocated: number;
  updatedAt: string;
  createdAt: string;
};

export type InternshipStaffAssignmentMonitoringSummaryData = {
  generatedAt: string;
  scope: InternshipMonitoringScopeDto;
  staffAssignmentCases: {
    totals: { submitted: number; byStatus: Record<string, number> };
    byProvince: InternshipMonitoringTerritoryTree[];
  };
};

export async function fetchInternshipStaffAssignmentMonitoringSummary(params?: {
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
}): Promise<InternshipStaffAssignmentMonitoringSummaryData> {
  const sp = new URLSearchParams();
  if (params?.provincePath) sp.set('provincePath', params.provincePath);
  if (params?.regionPath) sp.set('regionPath', params.regionPath);
  if (params?.schoolKey) sp.set('schoolKey', params.schoolKey);
  const q = sp.toString();
  return fetchJson(`${BASE}/staff-assignment-summary${q ? `?${q}` : ''}`);
}

export async function fetchInternshipStaffAssignmentMonitoringCases(params: {
  page?: number;
  pageSize?: number;
  provincePath?: string;
  regionPath?: string;
  schoolKey?: string;
  status?: string;
  currentNode?: string;
}): Promise<{ page: number; pageSize: number; total: number; items: InternshipStaffAssignmentMonitoringCaseRow[] }> {
  const sp = new URLSearchParams();
  if (params.page != null) sp.set('page', String(params.page));
  if (params.pageSize != null) sp.set('pageSize', String(params.pageSize));
  if (params.provincePath) sp.set('provincePath', params.provincePath);
  if (params.regionPath) sp.set('regionPath', params.regionPath);
  if (params.schoolKey) sp.set('schoolKey', params.schoolKey);
  if (params.status) sp.set('status', params.status);
  if (params.currentNode) sp.set('currentNode', params.currentNode);
  const q = sp.toString();
  return fetchJson(`${BASE}/staff-assignment-cases${q ? `?${q}` : ''}`);
}

export async function fetchInternshipStaffAssignmentMonitoringTimeline(
  profileId: string,
): Promise<CourseStaffAssignmentTimelineData> {
  return fetchJson(
    `${BASE}/staff-assignment-cases/${encodeURIComponent(profileId)}/timeline`,
  );
}

export function locationRegistrationStatusFa(status: string): string {
  const map: Record<string, string> = {
    draft: 'پیش‌نویس',
    submitted: 'ارسال شده به مدیر',
    returned: 'بازگشت جهت اصلاح',
    approved: 'تایید شده',
    rejected: 'رد شده',
  };
  return map[String(status || '').toLowerCase()] || status || '—';
}
