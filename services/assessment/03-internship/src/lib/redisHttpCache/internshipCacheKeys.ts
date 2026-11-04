import { createHash } from 'node:crypto';
import { redisDelByPrefix, redisDelKeys } from './cache.js';

const HTTP_CACHE_VERSION = 'v1';
const PREFIX = `int:${HTTP_CACHE_VERSION}`;

function hashPart(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 20);
}

function sortedIds(ids: string[]): string {
  return [...new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))].sort().join(',');
}

function sortedPaths(paths: string[]): string {
  return [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))].sort().join(',');
}

export function sidaSchoolCapacityCacheKey(input: {
  schoolId: number;
  timeYearTypeId: number;
  timeDoreTypeId: number;
}): string {
  return `${PREFIX}:sida-capacity:${input.schoolId}:${input.timeYearTypeId}:${input.timeDoreTypeId}`;
}

export function hqInternshipAnalyticsCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
}): string {
  /** v2: جنسیت از نوع مدرسه (base-entity) به‌جای form_data خالی */
  return `${PREFIX}:hq-analytics:v2:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

/** cache جدا per section برای گزارش مجوز */
export function hqInternshipAnalyticsSectionCacheKey(input: {
  section: 'summary' | 'distributions' | 'provinces' | 'time-series' | 'details';
  from: string | null;
  to: string | null;
  bucket?: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  detailsKind?: string;
  detailsLimit?: string;
}): string {
  const bucket = input.bucket ?? '';
  const kind = input.detailsKind ?? '';
  const lim = input.detailsLimit ?? '';
  return `${PREFIX}:hq-analytics-permit-sec:${input.section}:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${bucket}:${kind}:${lim}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

/** cache جدا per section برای گزارش کلاس‌بندی */
export function hqClassificationAnalyticsSectionCacheKey(input: {
  section: 'summary' | 'distributions' | 'provinces' | 'time-series' | 'details';
  from: string | null;
  to: string | null;
  bucket?: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  detailsKind?: string;
  detailsLimit?: string;
}): string {
  const bucket = input.bucket ?? '';
  const kind = input.detailsKind ?? '';
  const lim = input.detailsLimit ?? '';
  return `${PREFIX}:hq-analytics-classification-sec:${input.section}:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${bucket}:${kind}:${lim}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqClassificationNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
}): string {
  return `${PREFIX}:hq-analytics-classification-nationwide:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

/** cache جدا per section برای گزارش تخصیص نیروی اداری */
export function hqStaffAssignmentAnalyticsSectionCacheKey(input: {
  section: 'summary' | 'distributions' | 'provinces' | 'time-series';
  from: string | null;
  to: string | null;
  bucket?: string;
  territoryToken: string;
  academicYear: string | null;
  workflowStatus: string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
}): string {
  const bucket = input.bucket ?? '';
  return `${PREFIX}:hq-analytics-staff-assignment-sec:${input.section}:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${bucket}:${input.academicYear ?? ''}:${input.workflowStatus ?? ''}:${input.provincePath ?? ''}:${input.regionPath ?? ''}:${input.schoolCode ?? ''}`;
}

export function hqStaffAssignmentNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  workflowStatus: string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
}): string {
  return `${PREFIX}:hq-analytics-staff-assignment-nationwide:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.workflowStatus ?? ''}:${input.provincePath ?? ''}:${input.regionPath ?? ''}:${input.schoolCode ?? ''}`;
}

/** cache جدا per section برای گزارش ثبت نمره و گواهینامه */
export function hqGradeCertificateAnalyticsSectionCacheKey(input: {
  section: 'summary' | 'distributions' | 'provinces' | 'time-series';
  from: string | null;
  to: string | null;
  bucket?: string;
  territoryToken: string;
  academicYear: string | null;
  workflowStatus: string | null;
  locationScope: string | null;
  periodType: string | null;
  majorId: string | null;
  grade: string | null;
  studentGender: string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
}): string {
  const bucket = input.bucket ?? '';
  return `${PREFIX}:hq-analytics-grade-certificate-sec:${input.section}:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${bucket}:${input.academicYear ?? ''}:${input.workflowStatus ?? ''}:${input.locationScope ?? ''}:${input.periodType ?? ''}:${input.majorId ?? ''}:${input.grade ?? ''}:${input.studentGender ?? ''}:${input.provincePath ?? ''}:${input.regionPath ?? ''}:${input.schoolCode ?? ''}`;
}

export function hqGradeCertificateNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  workflowStatus: string | null;
  locationScope: string | null;
  periodType: string | null;
  majorId: string | null;
  grade: string | null;
  studentGender: string | null;
  provincePath?: string | null;
  regionPath?: string | null;
  schoolCode?: string | null;
}): string {
  return `${PREFIX}:hq-analytics-grade-certificate-nationwide:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.workflowStatus ?? ''}:${input.locationScope ?? ''}:${input.periodType ?? ''}:${input.majorId ?? ''}:${input.grade ?? ''}:${input.studentGender ?? ''}:${input.provincePath ?? ''}:${input.regionPath ?? ''}:${input.schoolCode ?? ''}`;
}

export function hqSchoolMajorProgressCacheKey(input: {
  territoryToken: string;
  academicYear: string;
  periodType: string | null;
  locationScope: string | null;
  grade: string | null;
  majorId: string | null;
  studentGender: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
}): string {
  return `${PREFIX}:hq-school-major-progress:${input.territoryToken}:${input.academicYear}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.grade ?? ''}:${input.majorId ?? ''}:${input.studentGender ?? ''}:${input.provincePath}:${input.regionPath}:${input.schoolCode}`;
}

export function hqOverviewAnalyticsCacheKey(input: {
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  orgType: string | null;
  grade: string | null;
  majorId: string | null;
  provincePath: string;
  regionPath: string;
  schoolCode: string;
  /** full | summary | shell | performance — جداسازی کش تا mode ناقص، کامل را آلوده نکند */
  mode?: string;
  /** کارت تکی گزارش عملکردی (بارگذاری پیش‌رونده) */
  performanceCard?: string | null;
}): string {
  const mode = String(input.mode || 'full').trim() || 'full';
  const card = String(input.performanceCard || '').trim();
  return `${PREFIX}:hq-analytics-overview:${mode}:${card}:${input.territoryToken}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.orgType ?? ''}:${input.grade ?? ''}:${input.majorId ?? ''}:${input.provincePath}:${input.regionPath}:${input.schoolCode}`;
}

export function hqInternshipTerritoryBreakdownCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  level: string;
  parentOrgPath: string;
}): string {
  const parent = String(input.parentOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-breakdown:${input.territoryToken}:${input.level}:${parent}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqInternshipTimeSeriesCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  provinceOrgPath?: string | null;
}): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-time-series:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export function hqInternshipNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  academicYear: string | null;
  periodType: string | null;
  locationScope: string | null;
  studentGender: string | null;
  majorId: string | null;
  provinceOrgPath?: string | null;
}): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-nationwide:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${input.academicYear ?? ''}:${input.periodType ?? ''}:${input.locationScope ?? ''}:${input.studentGender ?? ''}:${input.majorId ?? ''}`;
}

export type HqLocationAnalyticsFilterCacheInput = {
  academicYear: string | null;
  locationScope: string | null;
  orgType: string | null;
  grade: string | null;
  assignedByManager: string | null;
  periodType?: string | null;
  studentGender?: string | null;
  majorId?: string | null;
  activityField?: string | null;
  approvalPath?: string | null;
};

function hqLocationAnalyticsFilterCacheSuffix(input: HqLocationAnalyticsFilterCacheInput): string {
  return [
    input.academicYear ?? '',
    input.locationScope ?? '',
    input.orgType ?? '',
    input.grade ?? '',
    input.assignedByManager ?? '',
    input.periodType ?? '',
    input.studentGender ?? '',
    input.majorId ?? '',
    input.activityField ?? '',
    input.approvalPath ?? '',
  ].join(':');
}

export function hqLocationAnalyticsCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
} & HqLocationAnalyticsFilterCacheInput): string {
  return `${PREFIX}:hq-analytics-location:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${hqLocationAnalyticsFilterCacheSuffix(input)}`;
}

/** cache جدا per section تا miss یک بخش بقیه را نسوزاند */
export function hqLocationAnalyticsSectionCacheKey(input: {
  section: 'summary' | 'distributions' | 'provinces' | 'time-series' | 'details';
  from: string | null;
  to: string | null;
  bucket?: string;
  territoryToken: string;
  detailsKind?: string;
  detailsLimit?: string;
} & HqLocationAnalyticsFilterCacheInput): string {
  const bucket = input.bucket ?? '';
  const kind = input.detailsKind ?? '';
  const lim = input.detailsLimit ?? '';
  return `${PREFIX}:hq-analytics-location-sec:${input.section}:${input.territoryToken}:${input.from ?? ''}:${input.to ?? ''}:${bucket}:${kind}:${lim}:${hqLocationAnalyticsFilterCacheSuffix(input)}`;
}

export function hqLocationTerritoryBreakdownCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  level: string;
  parentOrgPath: string;
} & HqLocationAnalyticsFilterCacheInput): string {
  const parent = String(input.parentOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-location-breakdown:${input.territoryToken}:${input.level}:${parent}:${input.from ?? ''}:${input.to ?? ''}:${hqLocationAnalyticsFilterCacheSuffix(input)}`;
}

export function hqLocationTimeSeriesCacheKey(input: {
  from: string | null;
  to: string | null;
  bucket: string;
  territoryToken: string;
  provinceOrgPath?: string | null;
} & HqLocationAnalyticsFilterCacheInput): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-location-time-series:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${input.bucket}:${hqLocationAnalyticsFilterCacheSuffix(input)}`;
}

export function hqLocationNationwideExportCacheKey(input: {
  from: string | null;
  to: string | null;
  territoryToken: string;
  provinceOrgPath?: string | null;
} & HqLocationAnalyticsFilterCacheInput): string {
  const prov = String(input.provinceOrgPath ?? '').trim();
  return `${PREFIX}:hq-analytics-location-nationwide:${input.territoryToken}:${prov}:${input.from ?? ''}:${input.to ?? ''}:${hqLocationAnalyticsFilterCacheSuffix(input)}`;
}

export function internshipMonitoringSummaryCacheKey(input: {
  actorKey: string;
  provincePath: string;
  regionPath: string;
  schoolKey: string;
}): string {
  return `${PREFIX}:monitor-summary:${input.actorKey}:${input.provincePath}:${input.regionPath}:${input.schoolKey}`;
}

export function internshipMonitoringTerritorySchoolsCacheKey(input: {
  actorKey: string;
  process?: string;
  territoryRegionPath: string;
  provincePath: string;
  regionPath: string;
  schoolKey: string;
  page: number;
  pageSize: number;
}): string {
  return `${PREFIX}:monitor-territory-schools:${input.actorKey}:${input.process ?? 'permit'}:${input.territoryRegionPath}:${input.provincePath}:${input.regionPath}:${input.schoolKey}:${input.page}:${input.pageSize}`;
}

export function internshipMonitoringGeoSchoolsCacheKey(input: {
  actorKey: string;
  provincePath: string;
  regionPath: string;
  q: string;
}): string {
  return `${PREFIX}:monitor-geo-schools:${input.actorKey}:${input.provincePath}:${input.regionPath}:${input.q}`;
}

export function beCellphonesCacheKey(personIds: string[]): string {
  return `${PREFIX}:be-cellphones:${hashPart(sortedIds(personIds))}`;
}

export function bePersonBriefsCacheKey(personIds: string[]): string {
  return `${PREFIX}:be-person-briefs:${hashPart(sortedIds(personIds))}`;
}

export function beSchoolPathsForManagersCacheKey(managerPersonIds: string[]): string {
  return `${PREFIX}:be-manager-school-paths:${hashPart(sortedIds(managerPersonIds))}`;
}

export function beExpertPersonIdsCacheKey(role: string, schoolOrgPath: string): string {
  return `${PREFIX}:be-experts:${role}:${schoolOrgPath}`;
}

export function beOrganLocalIdsCacheKey(paths: string[]): string {
  return `${PREFIX}:be-local-ids:${hashPart(sortedPaths(paths))}`;
}

export function beOrganNamesCacheKey(paths: string[]): string {
  return `${PREFIX}:be-organ-names:${hashPart(sortedPaths(paths))}`;
}

export function vocationalPathCacheKey(path: string): string {
  return `${PREFIX}:vocational-path:${String(path ?? '').trim()}`;
}

export function classificationEligibleStudentsSchoolCachePrefix(schoolOrgPath: string): string {
  const school = String(schoolOrgPath ?? '').trim();
  return `${PREFIX}:class-eligible:${hashPart(school)}:`;
}

export function classificationEligibleStudentsCacheKey(input: {
  schoolOrgPath: string;
  coursePermissionId: string;
  excludeOperationalClassId?: string;
}): string {
  const school = String(input.schoolOrgPath ?? '').trim();
  const course = String(input.coursePermissionId ?? '').trim();
  const exclude = String(input.excludeOperationalClassId ?? '').trim() || '_';
  return `${classificationEligibleStudentsSchoolCachePrefix(school)}${hashPart(`${course}:${exclude}`)}`;
}

export async function invalidateClassificationEligibleStudentsCacheKeys(
  schoolOrgPath: string,
): Promise<void> {
  const prefix = classificationEligibleStudentsSchoolCachePrefix(schoolOrgPath);
  if (!prefix.endsWith(':')) return;
  await redisDelByPrefix(prefix);
}

export async function invalidateInternshipSidaCapacityCache(schoolId?: number): Promise<void> {
  if (schoolId != null && Number.isFinite(schoolId)) {
    await redisDelByPrefix(`${PREFIX}:sida-capacity:${schoolId}:`);
    return;
  }
  await redisDelByPrefix(`${PREFIX}:sida-capacity:`);
}

export async function invalidateInternshipAnalyticsCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:hq-analytics:`);
  await redisDelByPrefix(`${PREFIX}:hq-analytics-overview:`);
  await redisDelByPrefix(`${PREFIX}:hq-analytics-location`);
  await redisDelByPrefix(`${PREFIX}:monitor-summary:`);
  await redisDelByPrefix(`${PREFIX}:monitor-territory-schools:`);
  await redisDelByPrefix(`${PREFIX}:monitor-geo-schools:`);
}

export async function invalidateBeLookupCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:be-`);
}

export async function invalidateVocationalPathCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:vocational-path:`);
}

export async function invalidateInternshipHttpCaches(): Promise<void> {
  await redisDelByPrefix(`${PREFIX}:`);
}

export async function invalidateInternshipCacheKeys(keys: string[]): Promise<void> {
  await redisDelKeys(keys);
}
