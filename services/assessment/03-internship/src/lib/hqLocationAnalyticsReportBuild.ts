/**
 * نگاشت خروجی خام تجمیع ثبت محل → شکل API گزارش
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { fetchOrganLocalIdsByPathsMap, fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import { getMajorLabelsByIds } from './majorInternshipCatalogRepo.js';
import {
  resolveTerritoryReportScope,
  type TerritoryReportScopeMeta,
} from './internshipTerritoryReportAccess.js';
import { fetchHqOverviewSidaGradeExportStats } from './hqOverviewAnalytics.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  return Number(v) || 0;
}

export function mapLocationStatusCounts(r: Record<string, unknown>) {
  const registrations = num(r.n);
  const approved = num(r.approved);
  const rejected = num(r.rejected);
  const returned = num(r.returned);
  const submittedPending = num(r.submitted_pending);
  const managerAssigned = num(r.manager_assigned);
  return {
    registrations,
    approved,
    rejected,
    returned,
    submittedPending,
    inReview: submittedPending + returned,
    managerAssigned,
    studentSelf: Math.max(0, registrations - managerAssigned),
  };
}

export function orgTypeLabelFa(key: string): string {
  if (key === 'private') return 'خصوصی';
  if (key === 'governmental') return 'دولتی';
  return 'نامشخص';
}

export function locationReportMeta(territoryScope: TerritoryReportScopeMeta) {
  return {
    territoryScope: {
      actor: territoryScope.actor,
      orgPrefix: territoryScope.orgPrefix,
      provincePath: territoryScope.provincePath,
      regionPath: territoryScope.regionPath,
    },
    notesFa: [
      'آمار ثبت محل کارورزی فقط درخواست‌های غیرپیش‌نویس با مدرسهٔ شناخته‌شده را شامل می‌شود.',
      'تعیین محل توسط مدیر در شمارنده «توسط مدیر» منظور می‌شود.',
      'نوع دوره، محل اجرا و جنسیت مشمولین: از form_data ثبت محل (registrantGender / studentGender) استخراج می‌شود.',
      'پایهٔ «انتخاب واحد سیدا» = هنرجویان فعال کلاس‌بندی‌شده؛ درصد مشارکت نسبت به همین پایه محاسبه می‌شود.',
    ],
  };
}

export function mapLocationSummaryApi(s0: Record<string, number>) {
  return {
    cohortRegistrations: num(s0.cohort_total),
    approved: num(s0.approved),
    rejected: num(s0.rejected),
    returned: num(s0.returned),
    submittedPending: num(s0.submitted_pending),
    managerAssigned: num(s0.manager_assigned),
    studentSelf: num(s0.student_self),
    grade10: num(s0.grade_10),
    grade11: num(s0.grade_11),
    grade12: num(s0.grade_12),
    gradeOther: num(s0.grade_other),
    locationInside: num(s0.loc_inside),
    locationOutside: num(s0.loc_outside),
    locationUnknown: num(s0.loc_unknown),
    orgPrivate: num(s0.org_private),
    orgGovernmental: num(s0.org_governmental),
    orgUnknown: num(s0.org_unknown),
    periodSummer: num(s0.period_summer),
    periodDuringYear: num(s0.period_during_year),
    periodUnknown: num(s0.period_unknown),
    genderMale: num(s0.gender_male),
    genderFemale: num(s0.gender_female),
    genderBoth: num(s0.gender_both),
    genderUnknown: num(s0.gender_unknown),
    approvalInside: num(s0.approval_inside),
    approvalOutside: num(s0.approval_outside),
    approvalUnknown: num(s0.approval_unknown),
    registrationsTotal: num(s0.registrations_total),
  };
}

export function mapLocationParticipation(
  s0: Record<string, number>,
  sidaBaseStudents: number,
) {
  const locationRequests = num(s0.cohort_total);
  const locationApproved = num(s0.approved);
  const pctOfBase = (part: number) =>
    sidaBaseStudents > 0 ? Math.round((10000 * part) / sidaBaseStudents) / 100 : 0;
  return {
    sidaBaseStudents,
    locationRequests,
    locationApproved,
    notYetPlaced: Math.max(0, sidaBaseStudents - locationApproved),
    requestsOfBasePct: pctOfBase(locationRequests),
    approvedOfBasePct: pctOfBase(locationApproved),
  };
}

export async function fetchSidaBaseForLocationFilters(
  req: AuthenticatedRequest,
  filters: {
    academicYear: string | null;
    locationScope: string | null;
    periodType: string | null;
    grade: string | null;
    majorId: string | null;
  },
): Promise<number> {
  const territoryScope = resolveTerritoryReportScope(req);
  try {
    const sida = await fetchHqOverviewSidaGradeExportStats({
      territoryOrgPrefix: territoryScope.orgPrefix,
      academicYear: filters.academicYear,
      locationScope: filters.locationScope,
      periodType: filters.periodType,
      grade: filters.grade,
      majorId: filters.majorId,
    });
    return num(sida.baseStudents);
  } catch {
    return 0;
  }
}

export async function mapLocationProvincesApi(
  req: AuthenticatedRequest,
  provinces: Array<Record<string, number | string>>,
  provincesByGrade: Array<Record<string, number | string>>,
) {
  const paths = provinces.map((r) => str(r.province_path)).filter((p) => p && p !== 'نامشخص');
  const organPaths = [...new Set(paths)];
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, organPaths),
    fetchOrganLocalIdsByPathsMap(req, organPaths),
  ]);

  const provGradeMap: Record<
    string,
    Record<string, { registrations: number; approved: number; rejected: number }>
  > = {};
  for (const r of provincesByGrade) {
    const key = str(r.province_path);
    if (!provGradeMap[key]) provGradeMap[key] = {};
    const gradeKey = str(r.grade);
    if (!gradeKey || gradeKey === 'OTHER') continue;
    provGradeMap[key][gradeKey] = {
      registrations: num(r.n),
      approved: num(r.approved),
      rejected: num(r.rejected),
    };
  }

  return provinces.map((r) => ({
    provincePath: str(r.province_path),
    provinceName: nameByPath[str(r.province_path)] || null,
    provinceLocalId: localIdByPath[str(r.province_path)] ?? null,
    ...mapLocationStatusCounts(r as Record<string, unknown>),
    grade11: num(r.grade_11),
    grade11Approved: num(r.grade_11_approved),
    grade11Rejected: num(r.grade_11_rejected),
    grade12: num(r.grade_12),
    grade12Approved: num(r.grade_12_approved),
    grade12Rejected: num(r.grade_12_rejected),
    byGrade: provGradeMap[str(r.province_path)] ?? {},
  }));
}

export function mapLocationOrgTypesApi(rows: Array<Record<string, number | string>>) {
  return rows.map((r) => {
    const key = str(r.org_type_bucket);
    return {
      orgType: key,
      orgTypeTitle: orgTypeLabelFa(key),
      registrations: num(r.n),
      approved: num(r.approved),
      rejected: num(r.rejected),
      submittedPending: num(r.submitted_pending),
    };
  });
}

export function mapLocationAcademicYearsApi(rows: Array<Record<string, number | string>>) {
  return rows.map((r) => ({
    academicYear: str(r.academic_year_key),
    registrations: num(r.n),
    approved: num(r.approved),
    rejected: num(r.rejected),
  }));
}

export async function mapLocationMajorsApi(rows: Array<Record<string, number | string>>) {
  const majorIds = rows.map((r) => str(r.major_key)).filter((id) => id && id !== 'UNKNOWN');
  const majorLabels = await getMajorLabelsByIds(majorIds);
  return rows.map((r) => {
    const majorIdKey = str(r.major_key);
    return {
      majorId: majorIdKey,
      majorTitle: majorLabels[majorIdKey] || (/^\d+$/.test(majorIdKey) ? `رشته ${majorIdKey}` : majorIdKey),
      registrations: num(r.n),
      approved: num(r.approved),
      rejected: num(r.rejected),
      submittedPending: num(r.submitted_pending),
    };
  });
}

export function mapLocationActivityFieldsApi(rows: Array<Record<string, number | string>>) {
  return rows.map((r) => ({
    activityField: str(r.activity_field_key),
    registrations: num(r.n),
    approved: num(r.approved),
    rejected: num(r.rejected),
    submittedPending: num(r.submitted_pending),
  }));
}

export function locationFilterCacheTokens(filters: {
  academicYear: string | null;
  locationScope: string | null;
  orgType: string | null;
  grade: string | null;
  assignedByManager: boolean | null;
  periodType: string | null;
  studentGender: string | null;
  majorId: string | null;
  activityField: string | null;
  approvalPath: string | null;
}) {
  const assignedToken =
    filters.assignedByManager === true
      ? 'manager'
      : filters.assignedByManager === false
        ? 'student'
        : '';
  return {
    academicYear: filters.academicYear,
    locationScope: filters.locationScope,
    orgType: filters.orgType,
    grade: filters.grade,
    assignedByManager: assignedToken,
    periodType: filters.periodType,
    studentGender: filters.studentGender,
    majorId: filters.majorId,
    activityField: filters.activityField,
    approvalPath: filters.approvalPath,
  };
}
