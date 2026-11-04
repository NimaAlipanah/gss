import { APP_API_BASE } from './config';
import { internshipApiFetch } from './internshipApiFetch';
import { refreshInternshipGatewaySession } from './internshipGatewaySession';
import { withGatewayAccessRetry } from '../utils/gatewayAccessRetry';
import {
  coalesceTimingCasesFetch,
  invalidateTimingCasesCache,
  timingCasesCacheKey,
  timingCasesUserKeyFromWindow,
} from '../legacy/timingCasesCache';
import { iranNationalIdDigitsOnly } from '../utils/nationalIdForm';

export interface PermissionItem {
  id: string;
  state: string;
  currentStage: number;
  isLocked?: boolean;
  periodType: string;
  locationScope: string;
  major?: string;
  majorBranch?: string;
  grade?: string;
  studentGender?: string;
  courseHours?: number;
  operationalPlan?: { title?: string; description?: string; startDate?: string; endDate?: string; totalHours?: number };
  permitNumber?: string | null;
  issuedAt?: string | null;
  [key: string]: unknown;
}

export interface TimingPermissionCase {
  id: string;
  case_title: string;
  case_description: string;
  manager_id: string;
  manager_name: string;
  school: string;
  region: string;
  province: string;
  school_org_path?: string;
  school_stage_type_label?: string | null;
  academic_year: string;
  status: string;
  items: PermissionItem[];
  created_at: string;
  updated_at: string;
  history?: Array<{
    id: string;
    itemId: string | null;
    actorId: string;
    actorRole: string;
    action: string;
    stage: number | null;
    comment: string;
    createdAt: string;
  }>;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  return (await apiWithMeta<T>(path, init)).data;
}

export async function apiWithMeta<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; warning?: string }> {
  const res = await internshipApiFetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    data?: T;
    message?: string;
    warning?: string;
  };
  if (!res.ok || body.ok === false) {
    const msg =
      body.message ||
      (res.status === 502 || res.status === 503 ? 'سرویس در دسترس نیست.' : res.statusText) ||
      'خطا در ارتباط با سرویس کارورزی';
    throw new Error(msg);
  }
  const warning = str(body.warning);
  return {
    data: (body.data ?? (body as unknown)) as T,
    ...(warning ? { warning } : {}),
  };
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function listMyCases(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('mine', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=mine'),
  );
}

export function listKartabl(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl'),
  );
}

export function listKartablOutbox(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', `${timingCasesUserKeyFromWindow()}:outbox`);
  return coalesceTimingCasesFetch(key, () =>
    api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl-outbox'),
  );
}

function mergeTimingCaseRows(
  inbox: TimingPermissionCase[],
  outbox: TimingPermissionCase[],
): TimingPermissionCase[] {
  const byId = new Map<string, TimingPermissionCase>();
  for (const row of [...inbox, ...outbox]) {
    const id = String(row.id);
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, row);
      continue;
    }
    const seen = new Set((existing.items || []).map((it) => String(it.id)));
    const mergedItems = [...(existing.items || [])];
    for (const it of row.items || []) {
      const itemId = String(it.id);
      if (!seen.has(itemId)) {
        mergedItems.push(it);
        seen.add(itemId);
      }
    }
    byId.set(id, { ...existing, ...row, items: mergedItems });
  }
  return [...byId.values()];
}

/** ورودی + خروجی کارشناس — برای legacy store و کارتابل */
export function listExpertKartablMerged(): Promise<TimingPermissionCase[]> {
  const key = timingCasesCacheKey('kartabl', timingCasesUserKeyFromWindow());
  return coalesceTimingCasesFetch(key, async () => {
    const [inbox, outbox] = await Promise.all([
      api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl'),
      api<TimingPermissionCase[]>('/timing-permissions?scope=kartabl-outbox'),
    ]);
    return mergeTimingCaseRows(inbox, outbox);
  });
}

export function getCase(id: string): Promise<TimingPermissionCase> {
  return api<TimingPermissionCase>(`/timing-permissions/${id}`);
}

async function mutateTimingCase<T>(call: () => Promise<T>): Promise<T> {
  const result = await call();
  invalidateTimingCasesCache();
  return result;
}

export function saveCase(payload: Record<string, unknown>): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>('/timing-permissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  );
}

export function cancelCase(id: string, reason?: string): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>(`/timing-permissions/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  );
}

export function deleteCase(id: string): Promise<{ id: string }> {
  return mutateTimingCase(() => api<{ id: string }>(`/timing-permissions/${id}`, { method: 'DELETE' }));
}

export function decideItem(
  caseId: string,
  itemId: string,
  decision: 'approve' | 'reject' | 'return',
  comment?: string,
  formData?: Record<string, unknown>,
): Promise<TimingPermissionCase> {
  return mutateTimingCase(() =>
    api<TimingPermissionCase>(`/timing-permissions/${caseId}/items/${itemId}/${decision}`, {
      method: 'POST',
      body: JSON.stringify({ comment, formData }),
    }),
  );
}

export type PostCompletionActions = {
  lifecycle: string;
  coursePermissionId: string;
  canRequestRevision: {
    allowed: boolean;
    code?: string;
    message: string;
    requiresCascadeConfirm?: boolean;
  };
  canRevoke: {
    allowed: boolean;
    code?: string;
    message: string;
    requiresCascadeConfirm?: boolean;
  };
  dependencySummary: {
    draftClassCount: number;
    confirmedClassCount: number;
    hasHourAllocation: boolean;
    hasGradeActivity: boolean;
    hasGradesFinalized: boolean;
    classNames: string[];
  };
  guidance: { edit: string; revoke: string };
};

export function getPermitItemPostCompletionActions(
  caseId: string,
  itemId: string,
): Promise<PostCompletionActions> {
  return api<PostCompletionActions>(
    `/timing-permissions/${caseId}/items/${encodeURIComponent(itemId)}/post-completion-actions`,
  );
}

export async function requestPermitItemRevision(
  caseId: string,
  itemId: string,
  reason: string,
): Promise<{ case: TimingPermissionCase | null; message?: string }> {
  return mutateTimingCase(async () => {
    const res = await internshipApiFetch(
      `/timing-permissions/${caseId}/items/${encodeURIComponent(itemId)}/request-revision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      code?: string;
      data?: {
        case: TimingPermissionCase | null;
        itemId: string;
        actions?: PostCompletionActions;
      };
    };
    if (!res.ok || body.ok === false) {
      const err = new Error(body.message || 'درخواست ویرایش ناموفق بود') as Error & {
        code?: string;
        actions?: PostCompletionActions | null;
      };
      err.code = body.code;
      err.actions = body.data ?? null;
      throw err;
    }
    return {
      case: body.data?.case ?? null,
      message: body.message,
    };
  });
}

export async function revokePermitItem(
  caseId: string,
  itemId: string,
  reason: string,
  confirmCascade = false,
): Promise<{ case: TimingPermissionCase | null; message?: string; cascadedClassIds?: string[] }> {
  return mutateTimingCase(async () => {
    const res = await internshipApiFetch(
      `/timing-permissions/${caseId}/items/${encodeURIComponent(itemId)}/revoke`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, confirmCascade }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      code?: string;
      data?: {
        case: TimingPermissionCase | null;
        itemId: string;
        cascadedClassIds?: string[];
        actions?: PostCompletionActions;
      };
    };
    if (!res.ok || body.ok === false) {
      const err = new Error(body.message || 'ابطال مجوز ناموفق بود') as Error & {
        code?: string;
        actions?: PostCompletionActions;
      };
      err.code = body.code;
      err.actions = body.data ?? undefined;
      throw err;
    }
    return {
      case: body.data?.case ?? null,
      message: body.message,
      cascadedClassIds: body.data?.cascadedClassIds,
    };
  });
}

export interface LocationRegistrationRecord {
  id: string;
  studentId: string;
  studentName: string;
  status: string;
  workflow?: LocationRegistrationEventsData | null;
  [key: string]: unknown;
}

export function listMyLocations(): Promise<LocationRegistrationRecord[]> {
  return api<LocationRegistrationRecord[]>('/location-registrations?scope=mine');
}

export function listSchoolLocations(): Promise<LocationRegistrationRecord[]> {
  return api<LocationRegistrationRecord[]>('/location-registrations?scope=school');
}

export function listSchoolStudents(): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>('/school-students');
}

export function inquireGuestStudent(nationalId: string): Promise<Record<string, unknown>> {
  const qs = new URLSearchParams({ nationalId: iranNationalIdDigitsOnly(nationalId).slice(0, 10) });
  return api<Record<string, unknown>>(`/guest-students/inquiry?${qs.toString()}`);
}

export function fetchGuestStudentPolicy(): Promise<{ enabled: boolean; disabledMessageFa?: string }> {
  return api<{ enabled: boolean; disabledMessageFa?: string }>('/guest-students/policy');
}

export function assignGuestStudent(
  nationalId: string,
  opts?: { legalProcessAcknowledged?: boolean },
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>('/guest-students/assign', {
    method: 'POST',
    body: JSON.stringify({
      nationalId: iranNationalIdDigitsOnly(nationalId).slice(0, 10),
      legalProcessAcknowledged: opts?.legalProcessAcknowledged === true,
    }),
  });
}

export function endGuestStudent(
  membershipId: string,
  reason: string,
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(`/guest-students/${encodeURIComponent(membershipId)}/end`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function listGuestStudentEvents(membershipId: string): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>(`/guest-students/${encodeURIComponent(membershipId)}/events`);
}

export function listSchoolOperationalClasses(): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>('/operational-classes?scope=school');
}

export function listApprovedCoursesForClassification(): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>('/courses/approved-for-class-creation');
}

export function listEligibleStudentsForClassification(
  coursePermissionId: string,
  options?: { excludeClassId?: string },
): Promise<Record<string, unknown>[]> {
  const params = new URLSearchParams({ coursePermissionId });
  if (options?.excludeClassId) {
    params.set('excludeClassId', options.excludeClassId);
  }
  return api<Record<string, unknown>[]>(`/classes/eligible-students?${params.toString()}`);
}

export function listEducationalPersonnel(): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>('/personnel/educational');
}

export function listAdministrativePersonnel(): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>('/personnel/administrative');
}

export function listCourseStaffProfiles(
  coursePermissionId?: string,
): Promise<Record<string, unknown>[]> {
  const q = coursePermissionId
    ? `?coursePermissionId=${encodeURIComponent(coursePermissionId)}`
    : '';
  return api<Record<string, unknown>[]>(`/course-staff-profiles${q}`);
}

export function ensureCourseStaffProfile(
  coursePermissionId: string,
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>('/course-staff-profiles/ensure', {
    method: 'POST',
    body: JSON.stringify({ coursePermissionId }),
  });
}

export function fetchCourseStaffProfile(profileId: string): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(`/course-staff-profiles/${encodeURIComponent(profileId)}`);
}

export function fetchCourseStaffProfileSummary(profileId: string): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/summary`,
  );
}

export function fetchCourseStaffClassReadiness(
  profileId: string,
): Promise<Record<string, unknown>[]> {
  return api<Record<string, unknown>[]>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/class-readiness`,
  );
}

export function saveCourseStaffProfile(
  profileId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/save`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export function submitCourseStaffProfileToRegion(
  profileId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/submit-region`,
    { method: 'POST', body: JSON.stringify(payload) },
  );
}

export function requestStaffAssignmentRevision(
  profileId: string,
  reason: string,
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/request-revision`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export type CourseStaffAssignmentTimelineEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId: string | null;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string | null;
  meta?: Record<string, unknown>;
};

export type CourseStaffAssignmentTimelineData = {
  profileId: string;
  flowKey: string | null;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  source: string;
  summary: Record<string, unknown>;
  events: CourseStaffAssignmentTimelineEvent[];
};

export function fetchCourseStaffAssignmentTimeline(
  profileId: string,
): Promise<CourseStaffAssignmentTimelineData> {
  return api<CourseStaffAssignmentTimelineData>(
    `/course-staff-profiles/${encodeURIComponent(profileId)}/timeline`,
  );
}

export type ClassGradeTimelineEvent = {
  id: string;
  action: string;
  actionFa: string;
  actionLabel?: string;
  actorUserId: string | null;
  actorRole: string;
  actorRoleFa?: string;
  fromStatus: string | null;
  toStatus: string | null;
  fromStatusLabel?: string;
  toStatusLabel?: string;
  comment: string;
  createdAt: string | null;
  meta?: Record<string, unknown>;
};

export type ClassGradeTimelineData = {
  operationalClassId: string;
  profileId: string | null;
  flowKey: string | null;
  flowInstanceId: string | null;
  currentNode: string | null;
  status: string;
  statusLabel: string;
  source: string;
  summary: Record<string, unknown>;
  events: ClassGradeTimelineEvent[];
};

export function fetchClassGradeTimeline(classId: string): Promise<ClassGradeTimelineData> {
  return api<ClassGradeTimelineData>(`/class-grades/${encodeURIComponent(classId)}/timeline`);
}

export function fetchOperationalClassById(classId: string): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(`/operational-classes/${encodeURIComponent(classId)}`);
}

export function fetchOperationalClassTimeline(classId: string): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>(`/operational-classes/${encodeURIComponent(classId)}/timeline`);
}

export function saveOperationalClass(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>('/operational-classes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteOperationalClass(id: string): Promise<{
  id: string;
  mode?: 'hard_draft' | 'soft_deleted';
  status?: string;
}> {
  return api<{ id: string; mode?: 'hard_draft' | 'soft_deleted'; status?: string }>(
    `/operational-classes/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

/** @deprecated از deleteOperationalClass استفاده کنید */
export function deleteOperationalClassDraft(id: string): Promise<{ id: string }> {
  return deleteOperationalClass(id);
}

export function ensureClassificationWorkspace(
  payload: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>('/operational-classes/workspace', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMyStudentProfile(): Promise<Record<string, unknown>> {
  return api<Record<string, unknown>>('/student-profile/me');
}

export function saveLocation(
  payload: Record<string, unknown>,
): Promise<{ record: LocationRegistrationRecord; warning?: string }> {
  const persist = () =>
    apiWithMeta<LocationRegistrationRecord>('/location-registrations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then(({ data, warning }) => ({ record: data, ...(warning ? { warning } : {}) }));

  return withGatewayAccessRetry(persist, () => refreshInternshipGatewaySession({ force: true }));
}

export function assignLocationByManager(
  payload: Record<string, unknown>,
): Promise<LocationRegistrationRecord> {
  return api<LocationRegistrationRecord>('/location-registrations/assign', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type LocationPostCompletionActions = {
  lifecycle: 'not_approved' | 'approved';
  policy: { enabled: boolean; requireReason: boolean };
  hasGradesFinalized: boolean;
  canRevise: { allowed: boolean; code?: string; message: string };
  guidance: { edit: string };
};

export function fetchLocationPostCompletionActions(
  registrationId: string,
): Promise<LocationPostCompletionActions> {
  return api<LocationPostCompletionActions>(
    `/location-registrations/${encodeURIComponent(registrationId)}/post-completion-actions`,
  );
}

export function reviseApprovedLocationByManager(
  registrationId: string,
  payload: Record<string, unknown>,
): Promise<LocationRegistrationRecord> {
  return api<LocationRegistrationRecord>(
    `/location-registrations/${encodeURIComponent(registrationId)}/post-approval-revise`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function decideLocation(
  id: string,
  status: 'approved' | 'returned' | 'rejected',
  options?: {
    note?: string;
    decisionMode?: 'standard' | 'inside_school_classify';
    addToLocationBank?: boolean;
    supervisorInquiryOutcome?: string;
    workshopExpertPersonnelId?: string;
    supervisorInquiryAt?: string;
    supervisorInquirySnapshot?: Record<string, unknown>;
  },
): Promise<LocationRegistrationRecord> {
  const payload = {
    status,
    note: options?.note,
    decisionMode: options?.decisionMode || 'standard',
    addToLocationBank: options?.addToLocationBank === true,
    supervisorInquiryOutcome: options?.supervisorInquiryOutcome,
    workshopExpertPersonnelId: options?.workshopExpertPersonnelId,
    supervisorInquiryAt: options?.supervisorInquiryAt,
    supervisorInquirySnapshot: options?.supervisorInquirySnapshot,
  };
  return api<LocationRegistrationRecord>(`/location-registrations/${id}/decision`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type LocationRegistrationEvent = {
  id: string;
  action: string;
  actionFa: string;
  actorUserId: string | null;
  actorRole: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string;
  createdAt: string;
};

export type LocationRegistrationEventsData = {
  registrationId: string;
  flowKey: string;
  flowInstanceId?: string | null;
  currentNode?: string | null;
  status: string;
  source?: 'flow_internal' | 'domain_events' | 'merged';
  summary: {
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
  events: LocationRegistrationEvent[];
};

const LOCATION_REGISTRATION_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isLocationRegistrationUuid(id: string): boolean {
  return LOCATION_REGISTRATION_UUID_RE.test(String(id || '').trim());
}

export function fetchLocationEvents(registrationId: string): Promise<LocationRegistrationEventsData> {
  const id = String(registrationId || '').trim();
  if (!isLocationRegistrationUuid(id)) {
    return Promise.reject(new Error('شناسه درخواست هنوز در سرور ثبت نشده است'));
  }
  return api<LocationRegistrationEventsData>(`/location-registrations/${encodeURIComponent(id)}/events`);
}

export type LocationApprovalPrintData = {
  registrationId: string;
  approvalCode: string;
  status: string;
  issuedAt: string;
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  courseHours: string;
  orgName: string;
  orgType: string;
  orgTypeFa: string;
  orgAddress: string;
  activityField: string;
  supervisorName: string;
  supervisorRole: string;
  managerName: string;
  managerDecisionAt: string;
  statusFa: string;
  workplaceLocationScope: string;
  approvalModeFa: string;
  qrPayload: string;
  verifyPagePath: string;
  workflowEvents: Array<{
    action: string;
    actionFa: string;
    actorRole: string;
    comment: string;
    createdAt: string;
  }>;
};

export function fetchLocationPrintData(registrationId: string): Promise<LocationApprovalPrintData> {
  return api<LocationApprovalPrintData>(`/location-registrations/${registrationId}/print-data`);
}

export function openInternshipLocationPrint(registrationId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('internship:open-location-print', { detail: { registrationId } }),
  );
}

export type LocationRegistrationDetailPrintSection = {
  title: string;
  rows: Array<{ label: string; value: string }>;
};

export type LocationRegistrationDetailPrintPayload = {
  title: string;
  subtitle?: string;
  studentName: string;
  statusFa: string;
  school: string;
  province: string;
  region: string;
  sections: LocationRegistrationDetailPrintSection[];
};

export function openInternshipLocationDetailPrint(printData: LocationRegistrationDetailPrintPayload): void {
  if (typeof window === 'undefined' || !printData) return;
  window.dispatchEvent(
    new CustomEvent('internship:open-location-detail-print', { detail: { printData } }),
  );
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

export function fetchIntroductionLetterPrintData(
  registrationId: string,
): Promise<IntroductionLetterPrintData> {
  return api<IntroductionLetterPrintData>(
    `/location-registrations/${registrationId}/introduction-letter-print-data`,
  );
}

export function openInternshipIntroductionLetterPrint(registrationId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('internship:open-introduction-letter-print', {
      detail: { registrationId: String(registrationId) },
    }),
  );
}

export type LegacyStageKey = 'region' | 'province' | 'hq';

export interface InternshipReviewStageDto {
  nodeId: string;
  flowRole: string;
  label: string;
  formKey?: string;
  iamRoleSpecs: string[];
  legacyKey?: LegacyStageKey;
  stageNumber: number;
  reviewPolicyKey?: string;
  kartablModuleId?: string;
}

export interface InternshipFlowCatalogDto {
  flowKey: string;
  flowVersion: number;
  flowName: string;
  iamRoleBindings: Record<string, string>;
  roleLabels: Record<string, string>;
  reviewStages: InternshipReviewStageDto[];
  managerNodeIds: string[];
  terminalNodeIds: string[];
}

export function getFlowCatalog(): Promise<{ ok: boolean; data: InternshipFlowCatalogDto }> {
  return internshipApiFetch('/flow-catalog').then(async (res) => {
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: InternshipFlowCatalogDto;
      message?: string;
    };
    if (!res.ok || body.ok === false) {
      throw new Error(body.message || res.statusText || 'flow-catalog unavailable');
    }
    return body as { ok: boolean; data: InternshipFlowCatalogDto };
  });
}
