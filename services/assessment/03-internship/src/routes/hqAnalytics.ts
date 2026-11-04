/**
 * گزارش تحلیلی مجوز کارآموزی (ستاد / استان / منطقه)
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchHqInternshipDetailsAggregate,
  fetchHqInternshipDistributionsAggregate,
  fetchHqInternshipNationwideTerritoryExport,
  fetchHqInternshipProvincesAggregate,
  fetchHqInternshipReportAggregates,
  fetchHqInternshipSummaryAggregate,
  fetchHqInternshipTerritoryBreakdown,
  fetchHqInternshipTimeSeriesBuckets,
  type HqInternshipDetailsKind,
  type HqInternshipTerritoryBreakdownLevel,
} from '../lib/hqInternshipAnalyticsAggregate.js';
import { resolvePermitGenderFromSchoolOrgans } from '../lib/hqPermitSchoolGenderEnrichment.js';
import {
  resolveClassificationGenderFromSchoolOrgans,
  resolveGradeCertificateGenderFromSchoolOrgans,
} from '../lib/hqClassificationSchoolGenderEnrichment.js';
import {
  fetchHqLocationDetailsAggregate,
  fetchHqLocationDistributionsAggregate,
  fetchHqLocationNationwideTerritoryExport,
  fetchHqLocationProvincesAggregate,
  fetchHqLocationReportAggregates,
  fetchHqLocationSummaryAggregate,
  fetchHqLocationTerritoryBreakdown,
  fetchHqLocationTimeSeriesBuckets,
  type HqLocationAnalyticsCohortFilter,
  type HqLocationDetailsKind,
  type HqLocationTerritoryBreakdownLevel,
} from '../lib/hqLocationAnalyticsAggregate.js';
import {
  fetchSidaBaseForLocationFilters,
  locationFilterCacheTokens,
  locationReportMeta,
  mapLocationAcademicYearsApi,
  mapLocationActivityFieldsApi,
  mapLocationMajorsApi,
  mapLocationOrgTypesApi,
  mapLocationParticipation,
  mapLocationProvincesApi,
  mapLocationSummaryApi,
} from '../lib/hqLocationAnalyticsReportBuild.js';
import {
  buildHqClassificationAnalyticsReport,
  fetchHqClassificationDetailsAggregate,
  fetchHqClassificationDistributionsAggregate,
  fetchHqClassificationNationwideTerritoryExport,
  fetchHqClassificationProvincesAggregate,
  fetchHqClassificationSummaryAggregate,
  fetchHqClassificationTerritoryBreakdown,
  fetchHqClassificationTimeSeriesBuckets,
  type HqClassificationDetailsKind,
} from '../lib/hqClassificationAnalytics.js';
import {
  buildHqStaffAssignmentAnalyticsReport,
  fetchHqStaffAssignmentDistributionsAggregate,
  fetchHqStaffAssignmentNationwideTerritoryExport,
  fetchHqStaffAssignmentProvincesAggregate,
  fetchHqStaffAssignmentSummaryAggregate,
  fetchHqStaffAssignmentTerritoryBreakdown,
  fetchHqStaffAssignmentTimeSeriesBuckets,
} from '../lib/hqStaffAssignmentAnalytics.js';
import {
  buildHqGradeCertificateAnalyticsReport,
  fetchHqGradeCertificateDistributionsAggregate,
  fetchHqGradeCertificateNationwideTerritoryExport,
  fetchHqGradeCertificateProvincesAggregate,
  fetchHqGradeCertificateSummaryAggregate,
  fetchHqGradeCertificateTerritoryBreakdown,
  fetchHqGradeCertificateTimeSeriesBuckets,
} from '../lib/hqGradeCertificateAnalytics.js';
import {
  type HqProcessDistributionRow,
  type HqProcessTerritoryRow,
} from '../lib/hqProcessAnalyticsRichShared.js';
import { parseAnalyticsBucketTrunc } from '../lib/hqProcessAnalyticsQuery.js';
import { fetchOrganLocalIdsByPathsMap, fetchOrganNamesByPathsMap } from '../lib/baseEntityClient.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from '../lib/orgPath.js';
import { territoryDisplayTitle } from '../lib/monitoringTerritoryPresentation.js';
import { getMajorLabelsByIds } from '../lib/majorInternshipCatalogRepo.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from '../lib/majorDisplay.js';
import {
  assertInternshipTerritoryPathsAllowed,
  assertTerritoryReportScopeUsable,
  resolveTerritoryReportScope,
  userCanViewInternshipAnalytics,
} from '../lib/internshipTerritoryReportAccess.js';
import {
  assertAnalyticsRequestAccess,
  effectiveAnalyticsAccessForRequest,
  loadHqAnalyticsAccessPolicy,
  redactAnalyticsPayload,
} from '../lib/hqAnalyticsAccessPolicy.js';
import {
  cacheGetOrSet,
  hqClassificationAnalyticsSectionCacheKey,
  hqClassificationNationwideExportCacheKey,
  hqStaffAssignmentAnalyticsSectionCacheKey,
  hqStaffAssignmentNationwideExportCacheKey,
  hqGradeCertificateAnalyticsSectionCacheKey,
  hqGradeCertificateNationwideExportCacheKey,
  hqInternshipAnalyticsCacheKey,
  hqInternshipAnalyticsSectionCacheKey,
  hqInternshipNationwideExportCacheKey,
  hqInternshipTerritoryBreakdownCacheKey,
  hqInternshipTimeSeriesCacheKey,
  hqLocationAnalyticsCacheKey,
  hqLocationAnalyticsSectionCacheKey,
  hqLocationNationwideExportCacheKey,
  hqLocationTerritoryBreakdownCacheKey,
  hqLocationTimeSeriesCacheKey,
  hqOverviewAnalyticsCacheKey,
  hqSchoolMajorProgressCacheKey,
  setHttpCacheHeader,
  shouldBypassHttpCache,
} from '../lib/redisHttpCache/index.js';
import { ttlHqInternshipAnalyticsSeconds } from '../lib/redisHttpCache/ttl.js';
import {
  buildHqOverviewAnalyticsReport,
  parseHqPerformanceCardKey,
  type HqOverviewBuildMode,
} from '../lib/hqOverviewAnalytics.js';
import {
  buildHqSchoolMajorProgressReport,
  type SchoolMajorProgressFilters,
} from '../lib/hqSchoolMajorProgress.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function num(v: unknown): number {
  return Number(v) || 0;
}

function parseInternshipAnalyticsFilters(req: AuthenticatedRequest) {
  const from = str(req.query.from) || null;
  const to = str(req.query.to) || null;
  const academicYear = str(req.query.academicYear) || null;
  const periodTypeRaw = str(req.query.periodType);
  const locationScopeRaw = str(req.query.locationScope);
  const studentGenderRaw = str(req.query.studentGender).toLowerCase();
  const majorId = str(req.query.majorId) || null;
  return {
    from,
    to,
    academicYear,
    periodType: periodTypeRaw === 'summer' || periodTypeRaw === 'during_year' ? periodTypeRaw : null,
    locationScope:
      locationScopeRaw === 'inside_school' || locationScopeRaw === 'outside_school' ? locationScopeRaw : null,
    studentGender:
      studentGenderRaw === 'male' || studentGenderRaw === 'female' || studentGenderRaw === 'both'
        ? studentGenderRaw
        : null,
    majorId,
  };
}

function parseLocationAnalyticsFilters(req: AuthenticatedRequest) {
  const from = str(req.query.from) || null;
  const to = str(req.query.to) || null;
  const academicYear = str(req.query.academicYear) || null;
  const locationScopeRaw = str(req.query.locationScope);
  const orgTypeRaw = str(req.query.orgType).toLowerCase();
  const gradeRaw = str(req.query.grade);
  const periodTypeRaw = str(req.query.periodType);
  const studentGenderRaw = str(req.query.studentGender);
  const majorId = str(req.query.majorId) || null;
  const activityField = str(req.query.activityField) || null;
  const approvalPathRaw = str(req.query.approvalPath);
  const assignedRaw = str(req.query.assignedByManager).toLowerCase();
  let assignedByManager: boolean | null = null;
  if (assignedRaw === '1' || assignedRaw === 'true' || assignedRaw === 'manager') assignedByManager = true;
  if (assignedRaw === '0' || assignedRaw === 'false' || assignedRaw === 'student') assignedByManager = false;
  return {
    from,
    to,
    academicYear,
    locationScope:
      locationScopeRaw === 'inside_school' || locationScopeRaw === 'outside_school' ? locationScopeRaw : null,
    orgType: orgTypeRaw === 'private' || orgTypeRaw === 'governmental' ? orgTypeRaw : null,
    grade: gradeRaw === '10' || gradeRaw === '11' || gradeRaw === '12' ? gradeRaw : null,
    assignedByManager,
    periodType: periodTypeRaw === 'summer' || periodTypeRaw === 'during_year' ? periodTypeRaw : null,
    studentGender:
      studentGenderRaw === 'male' || studentGenderRaw === 'female' || studentGenderRaw === 'both'
        ? studentGenderRaw
        : null,
    majorId,
    activityField,
    approvalPath:
      approvalPathRaw === 'inside_school' || approvalPathRaw === 'outside_school' ? approvalPathRaw : null,
  };
}

function mapLocationStatusCounts(r: Record<string, unknown>) {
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

function orgTypeLabelFa(key: string): string {
  if (key === 'private') return 'خصوصی';
  if (key === 'governmental') return 'دولتی';
  return 'نامشخص';
}

async function mapLocationTerritoryBreakdownRows(
  req: AuthenticatedRequest,
  level: HqLocationTerritoryBreakdownLevel,
  rows: Array<Record<string, number | string>>,
) {
  const pathKey = level === 'region' ? 'region_path' : 'school_key';
  const paths = rows.map((r) => str(r[pathKey])).filter((p) => p && p !== 'نامشخص');
  const ancestorPaths = new Set<string>();
  for (const r of rows) {
    const key = str(r[pathKey]);
    if (level === 'region') {
      const pp = provincePathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
    } else {
      const pp = provincePathFromOrgPath(key);
      const rp = regionPathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
      if (rp) ancestorPaths.add(rp);
    }
  }
  const lookupPaths = [...new Set([...paths, ...ancestorPaths])];
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, lookupPaths),
    fetchOrganLocalIdsByPathsMap(req, lookupPaths),
  ]);

  if (level === 'region') {
    return rows.map((r) => {
      const regionPath = str(r.region_path);
      const provincePath = provincePathFromOrgPath(regionPath);
      const isProvinceDirect = !provincePath || provincePath === regionPath;
      return {
        regionPath,
        regionName: isProvinceDirect
          ? null
          : territoryDisplayTitle(nameByPath[regionPath], '') || null,
        regionLocalId: isProvinceDirect ? null : localIdByPath[regionPath] ?? null,
        provincePath,
        provinceName: provincePath
          ? territoryDisplayTitle(nameByPath[provincePath], '') || null
          : null,
        provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
        ...mapLocationStatusCounts(r as Record<string, unknown>),
      };
    });
  }

  return rows.map((r) => {
    const schoolKey = str(r.school_key);
    const provincePath = provincePathFromOrgPath(schoolKey);
    const regionPath = regionPathFromOrgPath(schoolKey);
    const isProvinceDirect = Boolean(regionPath && provincePath && regionPath === provincePath);
    return {
      schoolKey,
      schoolName: nameByPath[schoolKey] || null,
      schoolLocalId: localIdByPath[schoolKey] ?? null,
      provincePath,
      provinceName: provincePath
        ? territoryDisplayTitle(nameByPath[provincePath], '') || null
        : null,
      provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
      regionPath,
      regionName:
        regionPath && !isProvinceDirect
          ? territoryDisplayTitle(nameByPath[regionPath], '') || null
          : null,
      regionLocalId:
        regionPath && !isProvinceDirect ? localIdByPath[regionPath] ?? null : null,
      ...mapLocationStatusCounts(r as Record<string, unknown>),
    };
  });
}

function mapWorkflowCounts(r: Record<string, unknown>) {
  const permitRequests = num(r.n);
  const issued = num(r.issued);
  const rejected = num(r.rejected);
  const managerPending = num(r.manager_pending);
  const regionReview = num(r.region_review);
  const provinceReview = num(r.province_review);
  const hqReview = num(r.hq_review);
  const workflowOther = num(r.workflow_other);
  return {
    permitRequests,
    issued,
    rejected,
    managerPending,
    regionReview,
    provinceReview,
    hqReview,
    workflowOther,
    inWorkflow: regionReview + provinceReview + hqReview + workflowOther,
  };
}

async function mapInternshipTerritoryBreakdownRows(
  req: AuthenticatedRequest,
  level: HqInternshipTerritoryBreakdownLevel,
  rows: Array<Record<string, number | string>>,
) {
  const pathKey = level === 'region' ? 'region_path' : 'school_key';
  const paths = rows.map((r) => str(r[pathKey])).filter((p) => p && p !== 'نامشخص');
  const ancestorPaths = new Set<string>();
  for (const r of rows) {
    const key = str(r[pathKey]);
    if (level === 'region') {
      const pp = provincePathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
    } else {
      const pp = provincePathFromOrgPath(key);
      const rp = regionPathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
      if (rp) ancestorPaths.add(rp);
    }
  }
  const lookupPaths = [...new Set([...paths, ...ancestorPaths])];
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, lookupPaths),
    fetchOrganLocalIdsByPathsMap(req, lookupPaths),
  ]);

  if (level === 'region') {
    return rows.map((r) => {
      const regionPath = str(r.region_path);
      const provincePath = provincePathFromOrgPath(regionPath);
      const isProvinceDirect = !provincePath || provincePath === regionPath;
      return {
        regionPath,
        regionName: isProvinceDirect
          ? null
          : territoryDisplayTitle(nameByPath[regionPath], '') || null,
        regionLocalId: isProvinceDirect ? null : localIdByPath[regionPath] ?? null,
        provincePath,
        provinceName: provincePath
          ? territoryDisplayTitle(nameByPath[provincePath], '') || null
          : null,
        provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
        ...mapWorkflowCounts(r as Record<string, unknown>),
      };
    });
  }

  return rows.map((r) => {
    const schoolKey = str(r.school_key);
    const provincePath = provincePathFromOrgPath(schoolKey);
    const regionPath = regionPathFromOrgPath(schoolKey);
    const isProvinceDirect = Boolean(regionPath && provincePath && regionPath === provincePath);
    return {
      schoolKey,
      schoolName: nameByPath[schoolKey] || null,
      schoolLocalId: localIdByPath[schoolKey] ?? null,
      provincePath,
      provinceName: provincePath
        ? territoryDisplayTitle(nameByPath[provincePath], '') || null
        : null,
      provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
      regionPath,
      regionName:
        regionPath && !isProvinceDirect
          ? territoryDisplayTitle(nameByPath[regionPath], '') || null
          : null,
      regionLocalId:
        regionPath && !isProvinceDirect ? localIdByPath[regionPath] ?? null : null,
      ...mapWorkflowCounts(r as Record<string, unknown>),
    };
  });
}

function requireAnalyticsView(req: AuthenticatedRequest, res: import('express').Response, next: () => void): void {
  if (!req.user?.id) {
    res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    return;
  }
  if (!userCanViewInternshipAnalytics(req)) {
    res.status(403).json({ ok: false, message: 'دسترسی به گزارش تحلیلی مجوز کارآموزی برای نقش فعال شما فعال نیست' });
    return;
  }
  // fail-closed: مسیر مدرسه/نامعتبر نباید با orgPrefix=null مثل HQ باز شود
  const scopeGate = assertTerritoryReportScopeUsable(req);
  if (!scopeGate.ok) {
    res.status(scopeGate.status).json({ ok: false, message: scopeGate.message });
    return;
  }
  void assertAnalyticsRequestAccess(req)
    .then((decision) => {
      if (!decision.ok) {
        res.status(decision.status).json({ ok: false, message: decision.message });
        return;
      }
      if (!decision.unrestricted && decision.maxDepth !== 'school') {
        const orig = res.json.bind(res);
        res.json = ((body: unknown) => {
          if (body && typeof body === 'object' && 'data' in body) {
            const record = body as { data?: unknown };
            record.data = redactAnalyticsPayload(record.data, decision.maxDepth);
          }
          return orig(body);
        }) as typeof res.json;
      }
      next();
    })
    .catch((e) => {
      console.error('analytics access gate:', e);
      res.status(500).json({ ok: false, message: 'خطا در بررسی دسترسی گزارش' });
    });
}

router.get('/analytics/access-effective', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const policy = await loadHqAnalyticsAccessPolicy();
    res.json({ ok: true, data: effectiveAnalyticsAccessForRequest(req, policy) });
  } catch (e) {
    console.error('GET /hq/analytics/access-effective:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن دسترسی گزارش' });
  }
});

router.get('/analytics/overview-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const internshipFilters = parseInternshipAnalyticsFilters(req);
    const locationFilters = parseLocationAnalyticsFilters(req);
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode || req.query.schoolKey);
    const modeRaw = str(req.query.mode).toLowerCase();
    const mode: HqOverviewBuildMode =
      modeRaw === 'performance' || modeRaw === 'summary' || modeRaw === 'shell' ? modeRaw : 'full';
    const performanceCard =
      mode === 'performance' ? parseHqPerformanceCardKey(req.query.performanceCard) : null;

    const access = assertInternshipTerritoryPathsAllowed(req, {
      provincePath,
      regionPath,
      schoolCode,
    });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const territoryScope = resolveTerritoryReportScope(req);
    if (territoryScope.actor === 'denied') {
      res.status(403).json({
        ok: false,
        message: 'دسترسی گزارش قلمرویی برای نقش یا مسیر سازمانی شما تعریف نشده است',
      });
      return;
    }
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const filters = {
      academicYear: internshipFilters.academicYear || locationFilters.academicYear,
      periodType: internshipFilters.periodType || locationFilters.periodType,
      locationScope: internshipFilters.locationScope || locationFilters.locationScope,
      studentGender: internshipFilters.studentGender || locationFilters.studentGender,
      orgType: locationFilters.orgType,
      grade: locationFilters.grade,
      majorId: internshipFilters.majorId || locationFilters.majorId,
      provincePath,
      regionPath,
      schoolCode,
    };
    const cacheKey = hqOverviewAnalyticsCacheKey({
      territoryToken,
      ...filters,
      mode,
      performanceCard,
    });

    const { value: data, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      () => buildHqOverviewAnalyticsReport(req, filters, { mode, performanceCard }),
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    res.json({
      ok: true,
      data,
      meta: { mode, ...(performanceCard ? { performanceCard } : {}) },
    });
  } catch (e) {
    const status = typeof e === 'object' && e && 'status' in e ? Number((e as { status?: number }).status) : 0;
    if (status === 403) {
      res.status(403).json({
        ok: false,
        message: e instanceof Error ? e.message : 'دسترسی به این قلمرو مجاز نیست',
      });
      return;
    }
    console.error('GET /hq/analytics/overview-report:', e);
    res.status(500).json({ ok: false, message: 'خطا در تولید گزارش جامع تحلیلی کارورزی' });
  }
});

router.get('/analytics/school-major-progress', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const internshipFilters = parseInternshipAnalyticsFilters(req);
    const locationFilters = parseLocationAnalyticsFilters(req);
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode || req.query.schoolKey);
    const gradeRaw = str(req.query.grade);
    const genderRaw = str(req.query.studentGender);
    const periodType: SchoolMajorProgressFilters['periodType'] =
      internshipFilters.periodType === 'summer' || internshipFilters.periodType === 'during_year'
        ? internshipFilters.periodType
        : locationFilters.periodType === 'summer' || locationFilters.periodType === 'during_year'
          ? locationFilters.periodType
          : null;
    const locationScope: SchoolMajorProgressFilters['locationScope'] =
      internshipFilters.locationScope === 'inside_school' || internshipFilters.locationScope === 'outside_school'
        ? internshipFilters.locationScope
        : locationFilters.locationScope === 'inside_school' || locationFilters.locationScope === 'outside_school'
          ? locationFilters.locationScope
          : null;
    const filters: SchoolMajorProgressFilters = {
      academicYear: internshipFilters.academicYear || locationFilters.academicYear,
      periodType,
      locationScope,
      grade: gradeRaw === '11' || gradeRaw === '12' ? gradeRaw : null,
      majorId: internshipFilters.majorId || locationFilters.majorId,
      studentGender: genderRaw === 'male' || genderRaw === 'female' || genderRaw === 'both' ? genderRaw : null,
      provincePath,
      regionPath,
      schoolCode,
    };

    const access = assertInternshipTerritoryPathsAllowed(req, {
      provincePath,
      regionPath,
      schoolCode,
    });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqSchoolMajorProgressCacheKey({
      territoryToken,
      academicYear: filters.academicYear || '',
      periodType: filters.periodType,
      locationScope: filters.locationScope,
      grade: filters.grade,
      majorId: filters.majorId,
      studentGender: filters.studentGender,
      provincePath,
      regionPath,
      schoolCode,
    });
    const { value: data, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      () => buildHqSchoolMajorProgressReport(req, filters),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data });
  } catch (e) {
    const status = typeof e === 'object' && e && 'status' in e ? Number((e as { status?: number }).status) : 0;
    if (status === 400 || status === 403) {
      res.status(status).json({
        ok: false,
        message: e instanceof Error ? e.message : 'دسترسی به این قلمرو مجاز نیست',
      });
      return;
    }
    console.error('GET /hq/analytics/school-major-progress:', e);
    res.status(500).json({ ok: false, message: 'خطا در تولید گزارش پیشرفت رشته‌های مدرسه' });
  }
});

router.get('/analytics/permit-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const { from, to, academicYear, periodType, locationScope, studentGender, majorId } = filters;
    const bucket = str(req.query.bucket).toLowerCase();
    const bucketTrunc =
      bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';

    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipAnalyticsCacheKey({
      from,
      to,
      bucket: bucketTrunc,
      territoryToken,
      academicYear,
      periodType,
      locationScope,
      studentGender,
      majorId,
    });

    const { value: reportData, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const periodNorm = periodType === 'summer' || periodType === 'during_year' ? periodType : null;
        const locationNorm =
          locationScope === 'inside_school' || locationScope === 'outside_school' ? locationScope : null;
        const genderNorm =
          studentGender === 'male' || studentGender === 'female' || studentGender === 'both' ? studentGender : null;

        const schoolGender = await resolvePermitGenderFromSchoolOrgans(
          req,
          {
            from,
            to,
            territoryOrgPrefix: territoryScope.orgPrefix,
            academicYear,
            periodType: periodNorm,
            locationScope: locationNorm,
            majorId,
          },
          genderNorm,
        );

        const aggregate = await fetchHqInternshipReportAggregates({
          from,
          to,
          bucketTrunc,
          territoryOrgPrefix: territoryScope.orgPrefix,
          academicYear,
          periodType: periodNorm,
          locationScope: locationNorm,
          /** فیلتر جنسیت از نوع مدرسه است، نه form_data خالی */
          studentGender: null,
          majorId,
          schoolOrgPaths: schoolGender.matchingSchoolPaths,
        });

        const s0 = aggregate.summary;

        const paths = aggregate.provinces.map((r) => str(r.province_path)).filter((p) => p && p !== 'نامشخص');
        const organPaths = [...new Set(paths)];

        const [nameByPath, localIdByPath] = await Promise.all([
          fetchOrganNamesByPathsMap(req, organPaths),
          fetchOrganLocalIdsByPathsMap(req, organPaths),
        ]);

        const provGradeMap: Record<string, Record<string, { submitted: number; issued: number; rejected: number }>> = {};
        for (const r of aggregate.provincesByGrade) {
          const key = str(r.province_path);
          if (!provGradeMap[key]) provGradeMap[key] = {};
          const grade = str(r.grade);
          if (!grade || grade === 'OTHER') continue;
          provGradeMap[key][grade] = {
            submitted: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
          };
        }

        const byProvince = aggregate.provinces.map((r) => ({
          provincePath: str(r.province_path),
          provinceName: nameByPath[str(r.province_path)] || null,
          provinceLocalId: localIdByPath[str(r.province_path)] ?? null,
          ...mapWorkflowCounts(r as Record<string, unknown>),
          grade11: num(r.grade_11),
          grade11Issued: num(r.grade_11_issued),
          grade11Rejected: num(r.grade_11_rejected),
          grade12: num(r.grade_12),
          grade12Issued: num(r.grade_12_issued),
          grade12Rejected: num(r.grade_12_rejected),
          byGrade: provGradeMap[str(r.province_path)] ?? {},
        }));

        const timeBuckets = aggregate.timeBuckets.map((b) => ({
          start: b.bucket_start,
          permitRequests: b.n,
        }));

        const majorIds = aggregate.majors.map((r) => str(r.major_key)).filter((id) => id && id !== 'UNKNOWN');
        const majorLabels = await getMajorLabelsByIds(majorIds);
        const byMajor = aggregate.majors.map((r) => {
          const majorIdKey = str(r.major_key);
          return {
            majorId: majorIdKey,
            majorTitle: majorLabels[majorIdKey] || (/^\d+$/.test(majorIdKey) ? `رشته ${majorIdKey}` : majorIdKey),
            permitRequests: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
            inWorkflow: num(r.in_workflow),
          };
        });

        const byBranch = aggregate.branches.map((r) => ({
          branchKey: str(r.branch_key) || str(r.branch_label),
          branchTitle: str(r.branch_label) || 'نامشخص',
          permitRequests: num(r.n),
          issued: num(r.issued),
          rejected: num(r.rejected),
          inWorkflow: num(r.in_workflow),
        }));

        const byAcademicYear = aggregate.academicYears.map((r) => ({
          academicYear: str(r.academic_year_key),
          permitRequests: num(r.n),
          issued: num(r.issued),
          rejected: num(r.rejected),
        }));

        const avgCourseHours = Number(s0.avg_course_hours) || 0;
        const totalCourseHours = Number(s0.total_course_hours) || 0;

        return {
          generatedAt: new Date().toISOString(),
          window: { from, to, bucket: bucketTrunc, academicYear, periodType, locationScope, studentGender, majorId },
          totalsAllInWindow: aggregate.totalAll,
          summary: {
            cohortPermitRequests: num(s0.cohort_total),
            issued: num(s0.issued),
            rejected: num(s0.rejected),
            managerPending: num(s0.manager_pending),
            regionReview: num(s0.region_review),
            provinceReview: num(s0.province_review),
            hqReview: num(s0.hq_review),
            workflowOther: num(s0.workflow_other),
            inWorkflow: num(s0.in_workflow),
            grade10: num(s0.grade_10),
            grade11: num(s0.grade_11),
            grade12: num(s0.grade_12),
            gradeOther: num(s0.grade_other),
            branchIndustry: num(s0.branch_industry),
            branchArt: num(s0.branch_art),
            branchServices: num(s0.branch_services),
            branchAgriculture: num(s0.branch_agriculture),
            branchUnknown: num(s0.branch_unknown),
            periodSummer: num(s0.period_summer),
            periodDuringYear: num(s0.period_during_year),
            periodUnknown: num(s0.period_unknown),
            locationInside: num(s0.loc_inside),
            locationOutside: num(s0.loc_outside),
            locationUnknown: num(s0.loc_unknown),
            genderMale: schoolGender.genderMale,
            genderFemale: schoolGender.genderFemale,
            genderBoth: schoolGender.genderBoth,
            genderUnknown: schoolGender.genderUnknown,
            totalCourseHours: Math.round(totalCourseHours),
            avgCourseHours: Math.round(avgCourseHours * 10) / 10,
            withCourseHours: num(s0.with_course_hours),
          },
          byProvince,
          byRegion: [],
          bySchool: [],
          byMajor,
          byBranch,
          byAcademicYear,
          timeBuckets,
          meta: {
            territoryScope,
            notesFa: [
              'جمعیت گزارش: درخواست‌های مجوز ارسال‌شده توسط مدیر هنرستان (submitted_at)',
              'مجوز صادرشده: ردیف‌های دارای tracking_code یا نود پایانی صدور',
              'مناطق و مدارس با انتخاب استان/منطقه یا خروجی اکسل بارگذاری می‌شوند.',
              'جنسیت از نوع مدرسه در اطلاعات سازمانی (پسرانه/دخترانه/مختلط) استنتاج می‌شود؛ نه جنسیت تک‌تک هنرجو.',
              schoolGender.totalSchoolCount
                ? `استنتاج جنسیت: ${schoolGender.resolvedSchoolCount.toLocaleString('fa-IR')} از ${schoolGender.totalSchoolCount.toLocaleString('fa-IR')} مدرسه در base-entity شناسایی شد.`
                : 'استنتاج جنسیت: مدرسه‌ای در cohort نبود.',
            ],
          },
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: reportData });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report:', e);
    res.status(500).json({ ok: false, message: 'خطا در تولید گزارش تحلیلی مجوز کارآموزی' });
  }
});

function mapPermitSummaryApi(
  s0: Record<string, number>,
  schoolGender?: {
    genderMale: number;
    genderFemale: number;
    genderBoth: number;
    genderUnknown: number;
  } | null,
) {
  const avgCourseHours = Number(s0.avg_course_hours) || 0;
  const totalCourseHours = Number(s0.total_course_hours) || 0;
  return {
    cohortPermitRequests: num(s0.cohort_total),
    issued: num(s0.issued),
    rejected: num(s0.rejected),
    managerPending: num(s0.manager_pending),
    regionReview: num(s0.region_review),
    provinceReview: num(s0.province_review),
    hqReview: num(s0.hq_review),
    workflowOther: num(s0.workflow_other),
    inWorkflow: num(s0.in_workflow),
    grade10: num(s0.grade_10),
    grade11: num(s0.grade_11),
    grade12: num(s0.grade_12),
    gradeOther: num(s0.grade_other),
    branchIndustry: num(s0.branch_industry),
    branchArt: num(s0.branch_art),
    branchServices: num(s0.branch_services),
    branchAgriculture: num(s0.branch_agriculture),
    branchUnknown: num(s0.branch_unknown),
    periodSummer: num(s0.period_summer),
    periodDuringYear: num(s0.period_during_year),
    periodUnknown: num(s0.period_unknown),
    locationInside: num(s0.loc_inside),
    locationOutside: num(s0.loc_outside),
    locationUnknown: num(s0.loc_unknown),
    genderMale: schoolGender?.genderMale ?? num(s0.gender_male),
    genderFemale: schoolGender?.genderFemale ?? num(s0.gender_female),
    genderBoth: schoolGender?.genderBoth ?? num(s0.gender_both),
    genderUnknown: schoolGender?.genderUnknown ?? num(s0.gender_unknown),
    totalCourseHours: Math.round(totalCourseHours),
    avgCourseHours: Math.round(avgCourseHours * 10) / 10,
    withCourseHours: num(s0.with_course_hours),
  };
}

async function permitSectionCohortContext(
  req: AuthenticatedRequest,
  options?: { enrichGender?: boolean },
) {
  const filters = parseInternshipAnalyticsFilters(req);
  const provincePath = str(req.query.provincePath);
  const regionPath = str(req.query.regionPath);
  const schoolCode = str(req.query.schoolCode);
  const access = assertInternshipTerritoryPathsAllowed(req, {
    provincePath,
    regionPath,
    schoolCode,
  });
  if (!access.ok) {
    return { ok: false as const, status: access.status, message: access.message };
  }
  const territoryScope = resolveTerritoryReportScope(req);
  const bucket = str(req.query.bucket).toLowerCase();
  const bucketTrunc: 'day' | 'week' | 'month' =
    bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';
  const periodNorm = filters.periodType === 'summer' || filters.periodType === 'during_year' ? filters.periodType : null;
  const locationNorm =
    filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
      ? filters.locationScope
      : null;
  const genderNorm =
    filters.studentGender === 'male' || filters.studentGender === 'female' || filters.studentGender === 'both'
      ? filters.studentGender
      : null;
  /** محدودسازی دریل‌داون: مدرسه > منطقه > استان (ILIKE روی مسیر مدرسه) */
  const drillOrgPrefix = schoolCode || regionPath || provincePath || null;
  const cohortBase = {
    from: filters.from,
    to: filters.to,
    territoryOrgPrefix: territoryScope.orgPrefix,
    provinceOrgPath: drillOrgPrefix,
    academicYear: filters.academicYear,
    periodType: periodNorm,
    locationScope: locationNorm,
    majorId: filters.majorId,
  };
  /** organ فقط وقتی خلاصهٔ جنسیت لازم است یا فیلتر نوع مدرسه فعال است */
  const needOrgan = Boolean(options?.enrichGender || genderNorm);
  const schoolGender = needOrgan
    ? await resolvePermitGenderFromSchoolOrgans(req, cohortBase, genderNorm)
    : {
        genderMale: 0,
        genderFemale: 0,
        genderBoth: 0,
        genderUnknown: 0,
        matchingSchoolPaths: null as string[] | null,
        resolvedSchoolCount: 0,
        totalSchoolCount: 0,
      };
  const cohortFilter = {
    ...cohortBase,
    studentGender: null as string | null,
    schoolOrgPaths: schoolGender.matchingSchoolPaths,
  };
  const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}:p=${provincePath}:r=${regionPath}:s=${schoolCode}`;
  const window = {
    from: filters.from,
    to: filters.to,
    bucket: bucketTrunc,
    academicYear: filters.academicYear,
    periodType: filters.periodType,
    locationScope: filters.locationScope,
    studentGender: filters.studentGender,
    majorId: filters.majorId,
    provincePath: provincePath || null,
    regionPath: regionPath || null,
    schoolCode: schoolCode || null,
  };
  return {
    ok: true as const,
    filters,
    territoryScope,
    territoryToken,
    bucketTrunc,
    window,
    cohortFilter,
    schoolGender,
    genderNorm,
  };
}

router.get('/analytics/permit-report/summary', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await permitSectionCohortContext(req, { enrichGender: true });
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqInternshipAnalyticsSectionCacheKey({
      section: 'summary',
      from: ctx.filters.from,
      to: ctx.filters.to,
      bucket: ctx.bucketTrunc,
      territoryToken: ctx.territoryToken,
      academicYear: ctx.filters.academicYear,
      periodType: ctx.filters.periodType,
      locationScope: ctx.filters.locationScope,
      studentGender: ctx.filters.studentGender,
      majorId: ctx.filters.majorId,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqInternshipSummaryAggregate(ctx.cohortFilter);
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          totalsAllInWindow: agg.totalAll,
          summary: mapPermitSummaryApi(agg.summary, ctx.schoolGender),
          meta: {
            territoryScope: ctx.territoryScope,
            notesFa: [
              'جمعیت گزارش: درخواست‌های مجوز ارسال‌شده توسط مدیر هنرستان (submitted_at)',
              'مجوز صادرشده: ردیف‌های دارای tracking_code یا نود پایانی صدور',
              'جنسیت از نوع مدرسه در اطلاعات سازمانی (پسرانه/دخترانه/مختلط) استنتاج می‌شود؛ نه جنسیت تک‌تک هنرجو.',
              ctx.schoolGender.totalSchoolCount
                ? `استنتاج جنسیت: ${ctx.schoolGender.resolvedSchoolCount.toLocaleString('fa-IR')} از ${ctx.schoolGender.totalSchoolCount.toLocaleString('fa-IR')} مدرسه در base-entity شناسایی شد.`
                : 'استنتاج جنسیت: مدرسه‌ای در cohort نبود.',
            ],
          },
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در خلاصهٔ گزارش مجوز' });
  }
});

router.get('/analytics/permit-report/distributions', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await permitSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqInternshipAnalyticsSectionCacheKey({
      section: 'distributions',
      from: ctx.filters.from,
      to: ctx.filters.to,
      bucket: ctx.bucketTrunc,
      territoryToken: ctx.territoryToken,
      academicYear: ctx.filters.academicYear,
      periodType: ctx.filters.periodType,
      locationScope: ctx.filters.locationScope,
      studentGender: ctx.filters.studentGender,
      majorId: ctx.filters.majorId,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqInternshipDistributionsAggregate(ctx.cohortFilter);
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          byAcademicYear: agg.academicYears.map((r) => ({
            academicYear: str(r.academic_year_key),
            permitRequests: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
          })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report/distributions:', e);
    res.status(500).json({ ok: false, message: 'خطا در توزیع‌های گزارش مجوز' });
  }
});

router.get('/analytics/permit-report/provinces', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await permitSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqInternshipAnalyticsSectionCacheKey({
      section: 'provinces',
      from: ctx.filters.from,
      to: ctx.filters.to,
      bucket: ctx.bucketTrunc,
      territoryToken: ctx.territoryToken,
      academicYear: ctx.filters.academicYear,
      periodType: ctx.filters.periodType,
      locationScope: ctx.filters.locationScope,
      studentGender: ctx.filters.studentGender,
      majorId: ctx.filters.majorId,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const aggregate = await fetchHqInternshipProvincesAggregate(ctx.cohortFilter);
        const paths = aggregate.provinces.map((r) => str(r.province_path)).filter((p) => p && p !== 'نامشخص');
        const [nameByPath, localIdByPath] = await Promise.all([
          fetchOrganNamesByPathsMap(req, paths),
          fetchOrganLocalIdsByPathsMap(req, paths),
        ]);
        const provGradeMap: Record<string, Record<string, { submitted: number; issued: number; rejected: number }>> = {};
        for (const r of aggregate.provincesByGrade) {
          const key = str(r.province_path);
          if (!provGradeMap[key]) provGradeMap[key] = {};
          const grade = str(r.grade);
          if (!grade || grade === 'OTHER') continue;
          provGradeMap[key][grade] = {
            submitted: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
          };
        }
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          byProvince: aggregate.provinces.map((r) => ({
            provincePath: str(r.province_path),
            provinceName: nameByPath[str(r.province_path)] || null,
            provinceLocalId: localIdByPath[str(r.province_path)] ?? null,
            ...mapWorkflowCounts(r as Record<string, unknown>),
            grade11: num(r.grade_11),
            grade11Issued: num(r.grade_11_issued),
            grade11Rejected: num(r.grade_11_rejected),
            grade12: num(r.grade_12),
            grade12Issued: num(r.grade_12_issued),
            grade12Rejected: num(r.grade_12_rejected),
            byGrade: provGradeMap[str(r.province_path)] ?? {},
          })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report/provinces:', e);
    res.status(500).json({ ok: false, message: 'خطا در آمار استانی مجوز' });
  }
});

router.get('/analytics/permit-report/time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await permitSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqInternshipAnalyticsSectionCacheKey({
      section: 'time-series',
      from: ctx.filters.from,
      to: ctx.filters.to,
      bucket: ctx.bucketTrunc,
      territoryToken: ctx.territoryToken,
      academicYear: ctx.filters.academicYear,
      periodType: ctx.filters.periodType,
      locationScope: ctx.filters.locationScope,
      studentGender: ctx.filters.studentGender,
      majorId: ctx.filters.majorId,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const buckets = await fetchHqInternshipTimeSeriesBuckets({
          ...ctx.cohortFilter,
          bucketTrunc: ctx.bucketTrunc,
        });
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          timeBuckets: buckets.map((b) => ({ start: b.bucket_start, permitRequests: b.n })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report/time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در روند زمانی مجوز' });
  }
});

router.get('/analytics/permit-report/details', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const kindRaw = str(req.query.kind).toLowerCase();
    const kind: HqInternshipDetailsKind =
      kindRaw === 'branches' || kindRaw === 'branch' ? 'branches' : 'majors';
    const all = str(req.query.all) === '1' || str(req.query.all).toLowerCase() === 'true';
    const limitRaw = Number(req.query.limit);
    const limit = all || limitRaw === 0 ? null : Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 20;

    const ctx = await permitSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqInternshipAnalyticsSectionCacheKey({
      section: 'details',
      from: ctx.filters.from,
      to: ctx.filters.to,
      bucket: ctx.bucketTrunc,
      territoryToken: ctx.territoryToken,
      academicYear: ctx.filters.academicYear,
      periodType: ctx.filters.periodType,
      locationScope: ctx.filters.locationScope,
      studentGender: ctx.filters.studentGender,
      majorId: ctx.filters.majorId,
      detailsKind: kind,
      detailsLimit: limit == null ? 'all' : String(limit),
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqInternshipDetailsAggregate({ ...ctx.cohortFilter, kind, limit });
        if (kind === 'majors') {
          const majorIds = agg.rows.map((r) => str(r.major_key)).filter((id) => id && id !== 'UNKNOWN');
          const majorLabels = await getMajorLabelsByIds(majorIds);
          return {
            generatedAt: new Date().toISOString(),
            window: ctx.window,
            kind,
            limit: limit ?? 0,
            totalCount: agg.totalCount,
            byMajor: agg.rows.map((r) => {
              const majorIdKey = str(r.major_key);
              return {
                majorId: majorIdKey,
                majorTitle: majorLabels[majorIdKey] || (/^\d+$/.test(majorIdKey) ? `رشته ${majorIdKey}` : majorIdKey),
                permitRequests: num(r.n),
                issued: num(r.issued),
                rejected: num(r.rejected),
                inWorkflow: num(r.in_workflow),
              };
            }),
            byBranch: [] as Array<{
              branchKey: string;
              branchTitle: string;
              permitRequests: number;
              issued: number;
              rejected: number;
              inWorkflow: number;
            }>,
          };
        }
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          kind,
          limit: limit ?? 0,
          totalCount: agg.totalCount,
          byMajor: [] as Array<{
            majorId: string;
            majorTitle: string;
            permitRequests: number;
            issued: number;
            rejected: number;
            inWorkflow: number;
          }>,
          byBranch: agg.rows.map((r) => ({
            branchKey: str(r.branch_key) || str(r.branch_label),
            branchTitle: str(r.branch_label) || 'نامشخص',
            permitRequests: num(r.n),
            issued: num(r.issued),
            rejected: num(r.rejected),
            inWorkflow: num(r.in_workflow),
          })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/permit-report/details:', e);
    res.status(500).json({ ok: false, message: 'خطا در جزئیات گزارش مجوز' });
  }
});

router.get('/analytics/permit-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const levelRaw = str(req.query.level).toLowerCase();
    const level: HqInternshipTerritoryBreakdownLevel | null =
      levelRaw === 'region' || levelRaw === 'school' ? levelRaw : null;
    if (!level) {
      res.status(400).json({ ok: false, message: 'پارامتر level باید region یا school باشد' });
      return;
    }

    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }

    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const filters = parseInternshipAnalyticsFilters(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipTerritoryBreakdownCacheKey({
      ...filters,
      territoryToken,
      level,
      parentOrgPath,
    });

    const { value: rawRows, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const genderNorm =
          filters.studentGender === 'male' ||
          filters.studentGender === 'female' ||
          filters.studentGender === 'both'
            ? filters.studentGender
            : null;
        let schoolOrgPaths: string[] | null = null;
        if (genderNorm) {
          const g = await resolvePermitGenderFromSchoolOrgans(
            req,
            {
              from: filters.from,
              to: filters.to,
              territoryOrgPrefix: territoryScope.orgPrefix,
              academicYear: filters.academicYear,
              periodType:
                filters.periodType === 'summer' || filters.periodType === 'during_year'
                  ? filters.periodType
                  : null,
              locationScope:
                filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
                  ? filters.locationScope
                  : null,
              majorId: filters.majorId,
            },
            genderNorm,
          );
          schoolOrgPaths = g.matchingSchoolPaths;
        }
        return fetchHqInternshipTerritoryBreakdown({
          ...filters,
          studentGender: null,
          schoolOrgPaths,
          level,
          parentOrgPath,
          territoryOrgPrefix: territoryScope.orgPrefix,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const rows = await mapInternshipTerritoryBreakdownRows(req, level, rawRows);
    res.json({
      ok: true,
      data: { level, parentOrgPath, rows },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار منطقه/مدرسه' });
  }
});

router.get('/analytics/permit-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const bucket = str(req.query.bucket).toLowerCase();
    const bucketTrunc =
      bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipTimeSeriesCacheKey({
      ...filters,
      bucket: bucketTrunc,
      territoryToken,
      provinceOrgPath: provincePath,
    });

    const { value: rawBuckets, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const genderNorm =
          filters.studentGender === 'male' ||
          filters.studentGender === 'female' ||
          filters.studentGender === 'both'
            ? filters.studentGender
            : null;
        let schoolOrgPaths: string[] | null = null;
        if (genderNorm) {
          const g = await resolvePermitGenderFromSchoolOrgans(
            req,
            {
              from: filters.from,
              to: filters.to,
              territoryOrgPrefix: territoryScope.orgPrefix,
              academicYear: filters.academicYear,
              periodType:
                filters.periodType === 'summer' || filters.periodType === 'during_year'
                  ? filters.periodType
                  : null,
              locationScope:
                filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
                  ? filters.locationScope
                  : null,
              majorId: filters.majorId,
            },
            genderNorm,
          );
          schoolOrgPaths = g.matchingSchoolPaths;
        }
        return fetchHqInternshipTimeSeriesBuckets({
          ...filters,
          studentGender: null,
          schoolOrgPaths,
          bucketTrunc,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const timeBuckets = rawBuckets.map((b) => ({
      start: b.bucket_start,
      permitRequests: num(b.n),
    }));

    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets,
        window: { ...filters, bucket: bucketTrunc },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی استان' });
  }
});

router.get('/analytics/permit-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseInternshipAnalyticsFilters(req);
    const provincePath = str(req.query.provincePath);
    if (provincePath) {
      const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, schoolCode: str(req.query.schoolCode) });
      if (!access.ok) {
        res.status(access.status).json({ ok: false, message: access.message });
        return;
      }
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const cacheKey = hqInternshipNationwideExportCacheKey({
      ...filters,
      territoryToken,
      provinceOrgPath: provincePath || null,
    });

    const { value: raw, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const genderNorm =
          filters.studentGender === 'male' ||
          filters.studentGender === 'female' ||
          filters.studentGender === 'both'
            ? filters.studentGender
            : null;
        let schoolOrgPaths: string[] | null = null;
        if (genderNorm) {
          const g = await resolvePermitGenderFromSchoolOrgans(
            req,
            {
              from: filters.from,
              to: filters.to,
              territoryOrgPrefix: territoryScope.orgPrefix,
              academicYear: filters.academicYear,
              periodType:
                filters.periodType === 'summer' || filters.periodType === 'during_year'
                  ? filters.periodType
                  : null,
              locationScope:
                filters.locationScope === 'inside_school' || filters.locationScope === 'outside_school'
                  ? filters.locationScope
                  : null,
              majorId: filters.majorId,
            },
            genderNorm,
          );
          schoolOrgPaths = g.matchingSchoolPaths;
        }
        return fetchHqInternshipNationwideTerritoryExport({
          ...filters,
          studentGender: null,
          schoolOrgPaths,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath || null,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);

    const [byRegion, bySchool] = await Promise.all([
      mapInternshipTerritoryBreakdownRows(req, 'region', raw.regions),
      mapInternshipTerritoryBreakdownRows(req, 'school', raw.schools),
    ]);

    res.json({
      ok: true,
      data: {
        byRegion,
        bySchool,
        generatedAt: new Date().toISOString(),
        window: { from: filters.from, to: filters.to },
        meta: { territoryScope },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/permit-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری منطقه/مدرسه' });
  }
});

function locationCohortFromReq(req: AuthenticatedRequest) {
  const filters = parseLocationAnalyticsFilters(req);
  const territoryScope = resolveTerritoryReportScope(req);
  const bucket = str(req.query.bucket).toLowerCase();
  const bucketTrunc: 'day' | 'week' | 'month' =
    bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';
  const cohortFilter: HqLocationAnalyticsCohortFilter = {
    from: filters.from,
    to: filters.to,
    territoryOrgPrefix: territoryScope.orgPrefix,
    academicYear: filters.academicYear,
    locationScope: filters.locationScope,
    orgType: filters.orgType,
    grade: filters.grade,
    assignedByManager: filters.assignedByManager,
    periodType: filters.periodType,
    studentGender: filters.studentGender,
    majorId: filters.majorId,
    activityField: filters.activityField,
    approvalPath: filters.approvalPath,
  };
  const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
  const cacheFilters = locationFilterCacheTokens(filters);
  const window = {
    from: filters.from,
    to: filters.to,
    bucket: bucketTrunc as 'day' | 'week' | 'month',
    academicYear: filters.academicYear,
    locationScope: filters.locationScope,
    orgType: filters.orgType,
    grade: filters.grade,
    assignedByManager: filters.assignedByManager,
    periodType: filters.periodType,
    studentGender: filters.studentGender,
    majorId: filters.majorId,
    activityField: filters.activityField,
    approvalPath: filters.approvalPath,
  };
  return { filters, territoryScope, territoryToken, cohortFilter, cacheFilters, bucketTrunc, window };
}

/** مونولیت — سازگاری Excel / کلاینت قدیمی؛ ترجیح UI سکشن‌ها */
router.get('/analytics/location-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const { filters, territoryScope, territoryToken, cohortFilter, cacheFilters, bucketTrunc, window } =
      locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsCacheKey({
      from: filters.from,
      to: filters.to,
      bucket: bucketTrunc,
      territoryToken,
      ...cacheFilters,
    });

    const { value: reportData, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const [aggregate, sidaBaseStudents] = await Promise.all([
          fetchHqLocationReportAggregates({ ...cohortFilter, bucketTrunc }),
          fetchSidaBaseForLocationFilters(req, filters),
        ]);
        const s0 = aggregate.summary;
        const [byProvince, byMajor] = await Promise.all([
          mapLocationProvincesApi(req, aggregate.provinces, aggregate.provincesByGrade),
          mapLocationMajorsApi(aggregate.majors),
        ]);
        return {
          generatedAt: new Date().toISOString(),
          window,
          totalsAllInWindow: aggregate.totalAll,
          summary: mapLocationSummaryApi(s0),
          participation: mapLocationParticipation(s0, sidaBaseStudents),
          byProvince,
          byRegion: [],
          bySchool: [],
          byOrgType: mapLocationOrgTypesApi(aggregate.orgTypes),
          byAcademicYear: mapLocationAcademicYearsApi(aggregate.academicYears),
          byMajor,
          byActivityField: mapLocationActivityFieldsApi(aggregate.activityFields),
          timeBuckets: aggregate.timeBuckets.map((b) => ({
            start: b.bucket_start,
            registrations: b.n,
          })),
          meta: locationReportMeta(territoryScope),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: reportData });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.error('GET /hq/analytics/location-report:', detail, e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری گزارش تحلیلی ثبت محل کارورزی' });
  }
});

router.get('/analytics/location-report/summary', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const { filters, territoryScope, territoryToken, cohortFilter, cacheFilters, window } =
      locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsSectionCacheKey({
      section: 'summary',
      from: filters.from,
      to: filters.to,
      territoryToken,
      ...cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const [agg, sidaBaseStudents] = await Promise.all([
          fetchHqLocationSummaryAggregate(cohortFilter),
          fetchSidaBaseForLocationFilters(req, filters),
        ]);
        return {
          generatedAt: new Date().toISOString(),
          window,
          totalsAllInWindow: agg.totalAll,
          summary: mapLocationSummaryApi(agg.summary),
          participation: mapLocationParticipation(agg.summary, sidaBaseStudents),
          meta: locationReportMeta(territoryScope),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/location-report/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری خلاصهٔ گزارش ثبت محل' });
  }
});

router.get('/analytics/location-report/distributions', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const { filters, territoryToken, cohortFilter, cacheFilters, window } = locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsSectionCacheKey({
      section: 'distributions',
      from: filters.from,
      to: filters.to,
      territoryToken,
      ...cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqLocationDistributionsAggregate(cohortFilter);
        return {
          generatedAt: new Date().toISOString(),
          window,
          byOrgType: mapLocationOrgTypesApi(agg.orgTypes),
          byAcademicYear: mapLocationAcademicYearsApi(agg.academicYears),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/location-report/distributions:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری توزیع‌های گزارش ثبت محل' });
  }
});

router.get('/analytics/location-report/provinces', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const { filters, territoryToken, cohortFilter, cacheFilters, window } = locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsSectionCacheKey({
      section: 'provinces',
      from: filters.from,
      to: filters.to,
      territoryToken,
      ...cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqLocationProvincesAggregate(cohortFilter);
        const byProvince = await mapLocationProvincesApi(req, agg.provinces, agg.provincesByGrade);
        return {
          generatedAt: new Date().toISOString(),
          window,
          byProvince,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/location-report/provinces:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار استانی ثبت محل' });
  }
});

router.get('/analytics/location-report/time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const { filters, territoryToken, cohortFilter, cacheFilters, bucketTrunc, window } =
      locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsSectionCacheKey({
      section: 'time-series',
      from: filters.from,
      to: filters.to,
      bucket: bucketTrunc,
      territoryToken,
      ...cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const buckets = await fetchHqLocationTimeSeriesBuckets({
          ...cohortFilter,
          bucketTrunc,
        });
        return {
          generatedAt: new Date().toISOString(),
          window,
          timeBuckets: buckets.map((b) => ({
            start: b.bucket_start,
            registrations: b.n,
          })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/location-report/time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری روند زمانی ثبت محل' });
  }
});

router.get('/analytics/location-report/details', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const kindRaw = str(req.query.kind).toLowerCase();
    const kind: HqLocationDetailsKind =
      kindRaw === 'activityfields' || kindRaw === 'activity_fields' || kindRaw === 'activity-fields'
        ? 'activityFields'
        : 'majors';
    const all = str(req.query.all) === '1' || str(req.query.all).toLowerCase() === 'true';
    const limitRaw = Number(req.query.limit);
    const limit = all || limitRaw === 0 ? null : Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 20;

    const { filters, territoryToken, cohortFilter, cacheFilters, window } = locationCohortFromReq(req);
    const cacheKey = hqLocationAnalyticsSectionCacheKey({
      section: 'details',
      from: filters.from,
      to: filters.to,
      territoryToken,
      detailsKind: kind,
      detailsLimit: limit == null ? 'all' : String(limit),
      ...cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqLocationDetailsAggregate({ ...cohortFilter, kind, limit });
        if (kind === 'majors') {
          return {
            generatedAt: new Date().toISOString(),
            window,
            kind,
            limit: limit ?? 0,
            totalCount: agg.totalCount,
            byMajor: await mapLocationMajorsApi(agg.rows),
            byActivityField: [] as ReturnType<typeof mapLocationActivityFieldsApi>,
          };
        }
        return {
          generatedAt: new Date().toISOString(),
          window,
          kind,
          limit: limit ?? 0,
          totalCount: agg.totalCount,
          byMajor: [] as Awaited<ReturnType<typeof mapLocationMajorsApi>>,
          byActivityField: mapLocationActivityFieldsApi(agg.rows),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/location-report/details:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری جزئیات گزارش ثبت محل' });
  }
});

router.get('/analytics/location-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const level = str(req.query.level) === 'school' ? 'school' : 'region';
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }

    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const filters = parseLocationAnalyticsFilters(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const assignedToken =
      filters.assignedByManager === true ? 'manager' : filters.assignedByManager === false ? 'student' : '';
    const cacheKey = hqLocationTerritoryBreakdownCacheKey({
      ...filters,
      territoryToken,
      level,
      parentOrgPath,
      assignedByManager: assignedToken,
    });

    const { value: rows, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const cohortFilter: HqLocationAnalyticsCohortFilter = {
          ...filters,
          territoryOrgPrefix: territoryScope.orgPrefix,
        };
        return fetchHqLocationTerritoryBreakdown({
          ...cohortFilter,
          level,
          parentOrgPath,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    const mapped = await mapLocationTerritoryBreakdownRows(req, level, rows);
    res.json({ ok: true, data: { level, parentOrgPath, rows: mapped } });
  } catch (e) {
    console.error('GET /hq/analytics/location-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری تفکیک منطقه‌ای ثبت محل' });
  }
});

router.get('/analytics/location-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseLocationAnalyticsFilters(req);
    const bucket = str(req.query.bucket).toLowerCase();
    const bucketTrunc =
      bucket === 'month' ? 'month' : bucket === 'week' ? 'week' : bucket === 'day' ? 'day' : 'week';
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }

    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const assignedToken =
      filters.assignedByManager === true ? 'manager' : filters.assignedByManager === false ? 'student' : '';
    const cacheKey = hqLocationTimeSeriesCacheKey({
      ...filters,
      bucket: bucketTrunc,
      territoryToken,
      provinceOrgPath: provincePath,
      assignedByManager: assignedToken,
    });

    const { value: buckets, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const cohortFilter: HqLocationAnalyticsCohortFilter = {
          ...filters,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath,
        };
        return fetchHqLocationTimeSeriesBuckets({
          ...cohortFilter,
          bucketTrunc,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets: buckets.map((b) => ({ start: b.bucket_start, registrations: b.n })),
        window: { ...filters, bucket: bucketTrunc },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/location-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی ثبت محل' });
  }
});

router.get('/analytics/location-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const filters = parseLocationAnalyticsFilters(req);
    const provincePath = str(req.query.provincePath) || null;
    if (provincePath) {
      const access = assertInternshipTerritoryPathsAllowed(req, {
        provincePath,
        schoolCode: str(req.query.schoolCode),
      });
      if (!access.ok) {
        res.status(access.status).json({ ok: false, message: access.message });
        return;
      }
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
    const assignedToken =
      filters.assignedByManager === true ? 'manager' : filters.assignedByManager === false ? 'student' : '';
    const cacheKey = hqLocationNationwideExportCacheKey({
      ...filters,
      territoryToken,
      provinceOrgPath: provincePath,
      assignedByManager: assignedToken,
    });

    const { value: raw, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const cohortFilter: HqLocationAnalyticsCohortFilter = {
          ...filters,
          territoryOrgPrefix: territoryScope.orgPrefix,
          provinceOrgPath: provincePath || null,
        };
        return fetchHqLocationNationwideTerritoryExport({
          ...cohortFilter,
        });
      },
      { bypass: shouldBypassHttpCache(req) },
    );

    setHttpCacheHeader(res, fromCache);
    const [byRegion, bySchool] = await Promise.all([
      mapLocationTerritoryBreakdownRows(req, 'region', raw.regions),
      mapLocationTerritoryBreakdownRows(req, 'school', raw.schools),
    ]);

    res.json({
      ok: true,
      data: {
        byRegion,
        bySchool,
        generatedAt: new Date().toISOString(),
        window: { from: filters.from, to: filters.to },
        meta: { territoryScope },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/location-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری ثبت محل' });
  }
});

function parseProcessAnalyticsWindow(req: AuthenticatedRequest) {
  return {
    from: str(req.query.from) || null,
    to: str(req.query.to) || null,
    bucket: parseAnalyticsBucketTrunc(str(req.query.bucket)),
  };
}

function mapProcessTerritoryCounts(row: HqProcessTerritoryRow) {
  return {
    total: num(row.total),
    primary: num(row.primary),
    secondary: num(row.secondary),
    tertiary: num(row.tertiary),
    quaternary: num(row.quaternary),
    grade11: num(row.grade11),
    grade12: num(row.grade12),
    grade11Primary: num(row.grade11Primary),
    grade11Rejected: num(row.grade11Rejected),
    grade12Primary: num(row.grade12Primary),
    grade12Rejected: num(row.grade12Rejected),
  };
}

async function mapProcessTerritoryBreakdownRows(
  req: AuthenticatedRequest,
  level: 'region' | 'school',
  rows: HqProcessTerritoryRow[],
) {
  const paths = rows
    .map((r) => str(level === 'region' ? r.regionPath : r.schoolKey))
    .filter((p) => p && p !== 'نامشخص');
  const ancestorPaths = new Set<string>();
  for (const r of rows) {
    const key = str(level === 'region' ? r.regionPath : r.schoolKey);
    if (level === 'region') {
      const pp = provincePathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
    } else {
      const pp = provincePathFromOrgPath(key);
      const rp = regionPathFromOrgPath(key);
      if (pp) ancestorPaths.add(pp);
      if (rp) ancestorPaths.add(rp);
    }
  }
  const lookupPaths = [...new Set([...paths, ...ancestorPaths])];
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, lookupPaths),
    fetchOrganLocalIdsByPathsMap(req, lookupPaths),
  ]);

  if (level === 'region') {
    return rows.map((r) => {
      const regionPath = str(r.regionPath);
      const provincePath = provincePathFromOrgPath(regionPath) || str(r.provincePath);
      const isProvinceDirect = !provincePath || provincePath === regionPath;
      return {
        regionPath,
        regionName: isProvinceDirect
          ? null
          : territoryDisplayTitle(nameByPath[regionPath], '') || null,
        regionLocalId: isProvinceDirect ? null : localIdByPath[regionPath] ?? null,
        provincePath,
        provinceName: provincePath
          ? territoryDisplayTitle(nameByPath[provincePath], '') || null
          : null,
        provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
        ...mapProcessTerritoryCounts(r),
      };
    });
  }

  return rows.map((r) => {
    const schoolKey = str(r.schoolKey);
    const provincePath = provincePathFromOrgPath(schoolKey) || str(r.provincePath);
    const regionPath = regionPathFromOrgPath(schoolKey) || str(r.regionPath);
    const isProvinceDirect = Boolean(regionPath && provincePath && regionPath === provincePath);
    return {
      schoolKey,
      schoolName: nameByPath[schoolKey] || null,
      schoolLocalId: localIdByPath[schoolKey] ?? null,
      provincePath,
      provinceName: provincePath
        ? territoryDisplayTitle(nameByPath[provincePath], '') || null
        : null,
      provinceLocalId: provincePath ? localIdByPath[provincePath] ?? null : null,
      regionPath,
      regionName:
        regionPath && !isProvinceDirect
          ? territoryDisplayTitle(nameByPath[regionPath], '') || null
          : null,
      regionLocalId:
        regionPath && !isProvinceDirect ? localIdByPath[regionPath] ?? null : null,
      ...mapProcessTerritoryCounts(r),
    };
  });
}

function collectProcessMajorIds(data: {
  distributions?: HqProcessDistributionRow[];
}): string[] {
  const ids: string[] = [];
  for (const row of data.distributions ?? []) {
    if (row.dimension === 'major') {
      const key = str(row.key);
      if (key && key !== 'UNKNOWN') ids.push(key);
    }
  }
  return ids;
}

async function enrichProcessReportMajorLabels(data: {
  distributions?: HqProcessDistributionRow[];
}) {
  const displays = await resolveMajorDisplaysByIds(collectProcessMajorIds(data));

  if (data.distributions?.length) {
    data.distributions = data.distributions.map((row) => {
      if (row.dimension !== 'major') return row;
      const label = applyMajorDisplay(row.key, displays);
      return label ? { ...row, label } : row;
    });
  }
  return data;
}

async function enrichProcessReportProvinceLabels(
  req: AuthenticatedRequest,
  data: {
    byProvince?: HqProcessTerritoryRow[];
    provinceMap?: Array<{
      provincePath: string;
      provinceName: string | null;
      provinceLocalId: string | null;
      permitRequests: number;
      issued: number;
      rejected: number;
      inWorkflow: number;
      managerPending: number;
      grade11: number;
      grade11Issued: number;
      grade11Rejected: number;
      grade12: number;
      grade12Issued: number;
      grade12Rejected: number;
    }>;
    distributions?: HqProcessDistributionRow[];
  },
) {
  await enrichProcessReportMajorLabels(data);

  const paths = [...new Set(
    (data.byProvince ?? [])
      .map((r) => str(r.provincePath))
      .filter((p) => p && p !== 'نامشخص'),
  )];
  if (!paths.length) return data;

  // فقط بعد از aggregate محلی — و فقط مسیر استان‌ها (الگوی مجوز/ثبت محل)
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, paths),
    fetchOrganLocalIdsByPathsMap(req, paths),
  ]);

  data.provinceMap = (data.byProvince ?? []).map((row) => ({
    provincePath: row.provincePath,
    provinceName: nameByPath[row.provincePath]
      ? territoryDisplayTitle(nameByPath[row.provincePath], '') || null
      : null,
    provinceLocalId: localIdByPath[row.provincePath] ?? null,
    permitRequests: num(row.total),
    issued: num(row.primary),
    rejected: num(row.tertiary),
    inWorkflow: num(row.secondary),
    managerPending: num(row.quaternary),
    grade11: num(row.grade11),
    grade11Issued: num(row.grade11Primary),
    grade11Rejected: num(row.grade11Rejected),
    grade12: num(row.grade12),
    grade12Issued: num(row.grade12Primary),
    grade12Rejected: num(row.grade12Rejected),
  }));

  return data;
}

function parseClassificationAnalyticsQueryFilters(req: AuthenticatedRequest) {
  const periodRaw = str(req.query.periodType);
  const periodType = periodRaw === 'summer' || periodRaw === 'during_year' ? periodRaw : '';
  const majorId = str(req.query.majorId || req.query.major);
  const genderRaw = str(req.query.studentGender || req.query.schoolTypeGender).toLowerCase();
  const studentGender =
    genderRaw === 'male' || genderRaw === 'female' || genderRaw === 'both' ? genderRaw : '';
  return {
    schoolCode: str(req.query.schoolCode),
    academicYear: str(req.query.academicYearId || req.query.academicYear),
    locationScope: str(req.query.locationScope),
    periodType,
    majorId,
    studentGender,
  };
}

async function classificationFiltersWithSchoolGender(
  req: AuthenticatedRequest,
  base: {
    territoryOrgPrefix?: string | null;
    provincePath: string;
    regionPath: string;
    schoolCode: string;
    academicYear: string;
    locationScope: string;
    periodType: string;
    majorId: string;
    studentGender: string;
    from?: string | null;
    to?: string | null;
    bucket?: string | null;
  },
  options?: { enrichDistribution?: boolean },
) {
  const genderNorm =
    base.studentGender === 'male' || base.studentGender === 'female' || base.studentGender === 'both'
      ? base.studentGender
      : null;
  /** فقط وقتی فیلتر نوع مدرسه فعال است — استنتاج سراسری base-entity گزارش را timeout می‌کند */
  const needOrgan = Boolean(genderNorm);
  const cohortBase = {
    territoryOrgPrefix: base.territoryOrgPrefix,
    provincePath: base.provincePath,
    regionPath: base.regionPath,
    schoolCode: base.schoolCode,
    academicYear: base.academicYear,
    locationScope: base.locationScope,
    periodType: base.periodType || null,
    majorId: base.majorId || null,
    from: base.from ?? null,
    to: base.to ?? null,
    bucket: base.bucket ?? null,
  };
  const schoolGender = needOrgan
    ? await resolveClassificationGenderFromSchoolOrgans(req, cohortBase, genderNorm)
    : {
        genderMale: 0,
        genderFemale: 0,
        genderBoth: 0,
        genderUnknown: 0,
        matchingSchoolPaths: null as string[] | null,
        resolvedSchoolCount: 0,
        totalSchoolCount: 0,
      };
  return {
    filters: {
      ...cohortBase,
      studentGender: genderNorm,
      schoolOrgPaths: schoolGender.matchingSchoolPaths,
    },
    schoolGender,
    genderNorm,
  };
}

function schoolTypeDistributionRows(schoolGender: {
  genderMale: number;
  genderFemale: number;
  genderBoth: number;
  genderUnknown: number;
}) {
  return [
    { dimension: 'schoolType', key: 'female', label: 'دخترانه', count: schoolGender.genderFemale },
    { dimension: 'schoolType', key: 'male', label: 'پسرانه', count: schoolGender.genderMale },
    { dimension: 'schoolType', key: 'both', label: 'مختلط', count: schoolGender.genderBoth },
    { dimension: 'schoolType', key: 'unknown', label: 'نامشخص', count: schoolGender.genderUnknown },
  ].filter((r) => r.count > 0);
}

function parseGradeCertificateAnalyticsQueryFilters(req: AuthenticatedRequest) {
  const periodTypeRaw = str(req.query.periodType);
  const periodType =
    periodTypeRaw === 'summer' || periodTypeRaw === 'during_year' ? periodTypeRaw : '';
  const studentGenderRaw = str(req.query.studentGender);
  const studentGender =
    studentGenderRaw === 'male' || studentGenderRaw === 'female' || studentGenderRaw === 'both'
      ? studentGenderRaw
      : '';
  const gradeRaw = str(req.query.grade);
  const grade = gradeRaw === '10' || gradeRaw === '11' || gradeRaw === '12' ? gradeRaw : '';
  return {
    schoolCode: str(req.query.schoolCode),
    academicYear: str(req.query.academicYearId || req.query.academicYear),
    workflowStatus: str(req.query.workflowStatus),
    locationScope: str(req.query.locationScope),
    periodType,
    majorId: str(req.query.majorId),
    grade,
    studentGender,
  };
}

async function gradeCertificateFiltersWithSchoolGender(
  req: AuthenticatedRequest,
  base: {
    territoryOrgPrefix?: string | null;
    provincePath: string;
    regionPath: string;
    schoolCode: string;
    academicYear: string;
    workflowStatus: string;
    locationScope: string;
    periodType: string;
    majorId: string;
    grade: string;
    studentGender: string;
    from?: string | null;
    to?: string | null;
    bucket?: string | null;
  },
  options?: { enrichDistribution?: boolean },
) {
  const genderNorm =
    base.studentGender === 'male' || base.studentGender === 'female' || base.studentGender === 'both'
      ? base.studentGender
      : null;
  /** فقط وقتی فیلتر نوع مدرسه فعال است — استنتاج سراسری base-entity گزارش را timeout می‌کند */
  const needOrgan = Boolean(genderNorm);
  const cohortBase = {
    territoryOrgPrefix: base.territoryOrgPrefix,
    provincePath: base.provincePath,
    regionPath: base.regionPath,
    schoolCode: base.schoolCode,
    academicYear: base.academicYear,
    workflowStatus: base.workflowStatus,
    locationScope: base.locationScope,
    periodType: base.periodType || null,
    majorId: base.majorId || null,
    grade: base.grade || null,
    from: base.from ?? null,
    to: base.to ?? null,
    bucket: base.bucket ?? null,
  };
  const schoolGender = needOrgan
    ? await resolveGradeCertificateGenderFromSchoolOrgans(req, cohortBase, genderNorm)
    : {
        genderMale: 0,
        genderFemale: 0,
        genderBoth: 0,
        genderUnknown: 0,
        matchingSchoolPaths: null as string[] | null,
        resolvedSchoolCount: 0,
        totalSchoolCount: 0,
      };
  return {
    filters: {
      ...cohortBase,
      studentGender: genderNorm,
      schoolOrgPaths: schoolGender.matchingSchoolPaths,
    },
    schoolGender,
  };
}

router.get('/analytics/classification-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const window = parseProcessAnalyticsWindow(req);
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const queryFilters = parseClassificationAnalyticsQueryFilters(req);
    const access = assertInternshipTerritoryPathsAllowed(req, {
      provincePath,
      regionPath,
      schoolCode: queryFilters.schoolCode,
    });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const { filters, schoolGender } = await classificationFiltersWithSchoolGender(
      req,
      {
        territoryOrgPrefix: territoryScope.orgPrefix,
        provincePath,
        regionPath,
        ...queryFilters,
        ...window,
      },
      { enrichDistribution: true },
    );
    const data = await enrichProcessReportProvinceLabels(
      req,
      await buildHqClassificationAnalyticsReport(filters),
    );
    const distributions = [
      ...((data as { distributions?: Array<Record<string, unknown>> }).distributions ?? []),
      ...schoolTypeDistributionRows(schoolGender),
    ];
    const notesFa = [
      ...(((data as { meta?: { notesFa?: string[] } }).meta?.notesFa) ?? []),
      'نوع مدرسه از اطلاعات سازمانی مدرسه (پسرانه/دخترانه/مختلط) استنتاج می‌شود؛ نه جنسیت تک‌تک هنرجو.',
      schoolGender.totalSchoolCount
        ? `استنتاج نوع مدرسه: ${schoolGender.resolvedSchoolCount.toLocaleString('fa-IR')} از ${schoolGender.totalSchoolCount.toLocaleString('fa-IR')} مدرسه در base-entity شناسایی شد.`
        : 'استنتاج نوع مدرسه: مدرسه‌ای در cohort نبود.',
    ];
    res.json({
      ok: true,
      data: {
        ...data,
        distributions,
        schoolTypeBreakdown: {
          male: schoolGender.genderMale,
          female: schoolGender.genderFemale,
          both: schoolGender.genderBoth,
          unknown: schoolGender.genderUnknown,
        },
        meta: {
          ...((data as { meta?: Record<string, unknown> }).meta ?? {}),
          notesFa,
        },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در گزارش کلاس‌بندی' });
  }
});

async function classificationSectionCohortContext(
  req: AuthenticatedRequest,
  options?: { enrichDistribution?: boolean },
) {
  const window = parseProcessAnalyticsWindow(req);
  const provincePath = str(req.query.provincePath);
  const regionPath = str(req.query.regionPath);
  const queryFilters = parseClassificationAnalyticsQueryFilters(req);
  const access = assertInternshipTerritoryPathsAllowed(req, {
    provincePath,
    regionPath,
    schoolCode: queryFilters.schoolCode,
  });
  if (!access.ok) {
    return { ok: false as const, status: access.status, message: access.message };
  }
  const territoryScope = resolveTerritoryReportScope(req);
  const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
  const { filters, schoolGender, genderNorm } = await classificationFiltersWithSchoolGender(
    req,
    {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath,
      ...queryFilters,
      ...window,
    },
    options,
  );
  return {
    ok: true as const,
    filters,
    schoolGender,
    genderNorm,
    territoryScope,
    territoryToken,
    window: {
      from: window.from,
      to: window.to,
      bucket: window.bucket,
      provincePath: provincePath || null,
      regionPath: regionPath || null,
      schoolCode: queryFilters.schoolCode || null,
      academicYear: queryFilters.academicYear || null,
      locationScope: queryFilters.locationScope || null,
      periodType: queryFilters.periodType || null,
      majorId: queryFilters.majorId || null,
      studentGender: queryFilters.studentGender || null,
    },
    cacheFilters: {
      academicYear: queryFilters.academicYear || null,
      periodType: queryFilters.periodType || null,
      locationScope: queryFilters.locationScope || null,
      studentGender: queryFilters.studentGender || null,
      majorId: queryFilters.majorId || null,
    },
  };
}

router.get('/analytics/classification-report/summary', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await classificationSectionCohortContext(req, { enrichDistribution: true });
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationAnalyticsSectionCacheKey({
      section: 'summary',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqClassificationSummaryAggregate(ctx.filters);
        const notesFa = [
          ...(agg.meta.notesFa ?? []),
          'نوع مدرسه از اطلاعات سازمانی مدرسه (پسرانه/دخترانه/مختلط) استنتاج می‌شود؛ نه جنسیت تک‌تک هنرجو.',
          ctx.schoolGender.totalSchoolCount
            ? `استنتاج نوع مدرسه: ${ctx.schoolGender.resolvedSchoolCount.toLocaleString('fa-IR')} از ${ctx.schoolGender.totalSchoolCount.toLocaleString('fa-IR')} مدرسه در base-entity شناسایی شد.`
            : 'استنتاج نوع مدرسه: مدرسه‌ای در cohort نبود.',
        ];
        return {
          ...agg,
          schoolTypeBreakdown: {
            male: ctx.schoolGender.genderMale,
            female: ctx.schoolGender.genderFemale,
            both: ctx.schoolGender.genderBoth,
            unknown: ctx.schoolGender.genderUnknown,
          },
          meta: { ...agg.meta, notesFa },
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در خلاصهٔ گزارش کلاس‌بندی' });
  }
});

router.get('/analytics/classification-report/distributions', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await classificationSectionCohortContext(req, { enrichDistribution: true });
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationAnalyticsSectionCacheKey({
      section: 'distributions',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqClassificationDistributionsAggregate(ctx.filters);
        const distributions = [...agg.distributions, ...schoolTypeDistributionRows(ctx.schoolGender)];
        await enrichProcessReportMajorLabels({ distributions });
        return { ...agg, distributions };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report/distributions:', e);
    res.status(500).json({ ok: false, message: 'خطا در توزیع‌های گزارش کلاس‌بندی' });
  }
});

router.get('/analytics/classification-report/provinces', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await classificationSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationAnalyticsSectionCacheKey({
      section: 'provinces',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqClassificationProvincesAggregate(ctx.filters);
        return enrichProcessReportProvinceLabels(req, agg);
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report/provinces:', e);
    res.status(500).json({ ok: false, message: 'خطا در آمار استانی کلاس‌بندی' });
  }
});

router.get('/analytics/classification-report/time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await classificationSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationAnalyticsSectionCacheKey({
      section: 'time-series',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const timeBuckets = await fetchHqClassificationTimeSeriesBuckets({
          ...ctx.filters,
          bucketTrunc: ctx.window.bucket,
        });
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          timeBuckets,
          timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report/time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در روند زمانی کلاس‌بندی' });
  }
});

router.get('/analytics/classification-report/details', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const kindRaw = str(req.query.kind).toLowerCase();
    const kind: HqClassificationDetailsKind = kindRaw === 'grades' || kindRaw === 'grade' ? 'grades' : 'majors';
    const all = str(req.query.all) === '1' || str(req.query.all).toLowerCase() === 'true';
    const limitRaw = Number(req.query.limit);
    const limit = all || limitRaw === 0 ? null : Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 20;

    const ctx = await classificationSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationAnalyticsSectionCacheKey({
      section: 'details',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
      detailsKind: kind,
      detailsLimit: limit == null ? 'all' : String(limit),
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqClassificationDetailsAggregate({ ...ctx.filters, kind, limit });
        const dimension = kind === 'majors' ? 'major' : 'grade';
        const wrapped = {
          distributions: agg.rows.map((r) => ({
            dimension,
            key: r.key,
            label: r.label,
            count: r.count,
          })),
        };
        if (kind === 'majors') {
          await enrichProcessReportMajorLabels(wrapped);
        }
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          kind,
          limit: limit ?? 0,
          totalCount: agg.totalCount,
          distributions: wrapped.distributions,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-report/details:', e);
    res.status(500).json({ ok: false, message: 'خطا در جزئیات گزارش کلاس‌بندی' });
  }
});

router.get('/analytics/classification-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await classificationSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqClassificationNationwideExportCacheKey({
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const { byRegion, bySchool } = await fetchHqClassificationNationwideTerritoryExport(ctx.filters);
        const [regionRows, schoolRows] = await Promise.all([
          mapProcessTerritoryBreakdownRows(req, 'region', byRegion),
          mapProcessTerritoryBreakdownRows(req, 'school', bySchool),
        ]);
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          byRegion: regionRows,
          bySchool: schoolRows,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/classification-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری کلاس‌بندی' });
  }
});

router.get('/analytics/classification-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const levelRaw = str(req.query.level).toLowerCase();
    const level: 'region' | 'school' | null = levelRaw === 'region' || levelRaw === 'school' ? levelRaw : null;
    if (!level) {
      res.status(400).json({ ok: false, message: 'پارامتر level باید region یا school باشد' });
      return;
    }
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }
    const queryFilters = parseClassificationAnalyticsQueryFilters(req);
    const access = assertInternshipTerritoryPathsAllowed(req, {
      provincePath,
      regionPath,
      schoolCode: queryFilters.schoolCode,
    });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const window = parseProcessAnalyticsWindow(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const { filters } = await classificationFiltersWithSchoolGender(req, {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath,
      ...queryFilters,
      ...window,
    });
    const rawRows = await fetchHqClassificationTerritoryBreakdown({
      ...filters,
      level,
      parentOrgPath,
    });
    const rows = await mapProcessTerritoryBreakdownRows(req, level, rawRows);
    res.json({ ok: true, data: { level, parentOrgPath, rows } });
  } catch (e) {
    console.error('GET /hq/analytics/classification-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری تفکیک منطقه‌ای کلاس‌بندی' });
  }
});

router.get('/analytics/classification-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const window = parseProcessAnalyticsWindow(req);
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const queryFilters = parseClassificationAnalyticsQueryFilters(req);
    const access = assertInternshipTerritoryPathsAllowed(req, {
      provincePath,
      schoolCode: queryFilters.schoolCode,
    });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const { filters } = await classificationFiltersWithSchoolGender(req, {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath: str(req.query.regionPath),
      ...queryFilters,
      from: window.from,
      to: window.to,
      bucket: window.bucket,
    });
    const timeBuckets = await fetchHqClassificationTimeSeriesBuckets({
      ...filters,
      bucketTrunc: window.bucket,
    });
    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets,
        window: {
          from: window.from,
          to: window.to,
          bucket: window.bucket,
          periodType: queryFilters.periodType || null,
          majorId: queryFilters.majorId || null,
          studentGender: queryFilters.studentGender || null,
        },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/classification-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی کلاس‌بندی' });
  }
});

function staffAssignmentSectionCohortContext(req: AuthenticatedRequest) {
  const window = parseProcessAnalyticsWindow(req);
  const provincePath = str(req.query.provincePath);
  const regionPath = str(req.query.regionPath);
  const schoolCode = str(req.query.schoolCode);
  const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath, schoolCode });
  if (!access.ok) {
    return { ok: false as const, status: access.status, message: access.message };
  }
  const territoryScope = resolveTerritoryReportScope(req);
  const academicYear = str(req.query.academicYearId || req.query.academicYear);
  const workflowStatus = str(req.query.workflowStatus);
  const filters = {
    territoryOrgPrefix: territoryScope.orgPrefix,
    provincePath,
    regionPath,
    schoolCode,
    academicYear,
    workflowStatus,
    ...window,
  };
  const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
  return {
    ok: true as const,
    filters,
    territoryScope,
    territoryToken,
    window: {
      from: window.from,
      to: window.to,
      bucket: window.bucket,
      provincePath: provincePath || null,
      regionPath: regionPath || null,
      schoolCode: schoolCode || null,
      academicYear: academicYear || null,
      workflowStatus: workflowStatus || null,
    },
    cacheFilters: {
      academicYear: academicYear || null,
      workflowStatus: workflowStatus || null,
      provincePath: provincePath || null,
      regionPath: regionPath || null,
      schoolCode: schoolCode || null,
    },
  };
}

router.get('/analytics/staff-assignment-report/summary', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqStaffAssignmentAnalyticsSectionCacheKey({
      section: 'summary',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => fetchHqStaffAssignmentSummaryAggregate(ctx.filters),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-report/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در خلاصهٔ گزارش تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-report/distributions', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqStaffAssignmentAnalyticsSectionCacheKey({
      section: 'distributions',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => fetchHqStaffAssignmentDistributionsAggregate(ctx.filters),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-report/distributions:', e);
    res.status(500).json({ ok: false, message: 'خطا در توزیع‌های گزارش تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-report/provinces', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqStaffAssignmentAnalyticsSectionCacheKey({
      section: 'provinces',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => enrichProcessReportProvinceLabels(req, await fetchHqStaffAssignmentProvincesAggregate(ctx.filters)),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-report/provinces:', e);
    res.status(500).json({ ok: false, message: 'خطا در آمار استانی تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-report/time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqStaffAssignmentAnalyticsSectionCacheKey({
      section: 'time-series',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const timeBuckets = await fetchHqStaffAssignmentTimeSeriesBuckets({
          ...ctx.filters,
          bucketTrunc: ctx.window.bucket,
        });
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          timeBuckets,
          timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-report/time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در روند زمانی تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqStaffAssignmentNationwideExportCacheKey({
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const { byRegion, bySchool } = await fetchHqStaffAssignmentNationwideTerritoryExport(ctx.filters);
        const [regionRows, schoolRows] = await Promise.all([
          mapProcessTerritoryBreakdownRows(req, 'region', byRegion),
          mapProcessTerritoryBreakdownRows(req, 'school', bySchool),
        ]);
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          byRegion: regionRows,
          bySchool: schoolRows,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = staffAssignmentSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const data = await enrichProcessReportProvinceLabels(
      req,
      await buildHqStaffAssignmentAnalyticsReport(ctx.filters),
    );
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-report:', e);
    res.status(500).json({
      ok: false,
      message: e instanceof Error ? e.message : 'خطا در گزارش تخصیص نیروی اداری',
    });
  }
});

router.get('/analytics/staff-assignment-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const levelRaw = str(req.query.level).toLowerCase();
    const level: 'region' | 'school' | null = levelRaw === 'region' || levelRaw === 'school' ? levelRaw : null;
    if (!level) {
      res.status(400).json({ ok: false, message: 'پارامتر level باید region یا school باشد' });
      return;
    }
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const window = parseProcessAnalyticsWindow(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const rawRows = await fetchHqStaffAssignmentTerritoryBreakdown({
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath,
      schoolCode: str(req.query.schoolCode),
      academicYear: str(req.query.academicYearId || req.query.academicYear),
      workflowStatus: str(req.query.workflowStatus),
      ...window,
      level,
      parentOrgPath,
    });
    const rows = await mapProcessTerritoryBreakdownRows(req, level, rawRows);
    res.json({ ok: true, data: { level, parentOrgPath, rows } });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری تفکیک منطقه‌ای تخصیص نیروی اداری' });
  }
});

router.get('/analytics/staff-assignment-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const window = parseProcessAnalyticsWindow(req);
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const timeBuckets = await fetchHqStaffAssignmentTimeSeriesBuckets({
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath: str(req.query.regionPath),
      schoolCode: str(req.query.schoolCode),
      academicYear: str(req.query.academicYearId || req.query.academicYear),
      workflowStatus: str(req.query.workflowStatus),
      from: window.from,
      to: window.to,
      bucketTrunc: window.bucket,
    });
    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets,
        window: {
          from: window.from,
          to: window.to,
          bucket: window.bucket,
        },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/staff-assignment-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی تخصیص نیروی اداری' });
  }
});

async function gradeCertificateSectionCohortContext(req: AuthenticatedRequest, options?: { enrichDistribution?: boolean }) {
  const window = parseProcessAnalyticsWindow(req);
  const provincePath = str(req.query.provincePath);
  const regionPath = str(req.query.regionPath);
  const queryFilters = parseGradeCertificateAnalyticsQueryFilters(req);
  const access = assertInternshipTerritoryPathsAllowed(req, {
    provincePath,
    regionPath,
    schoolCode: queryFilters.schoolCode,
  });
  if (!access.ok) {
    return { ok: false as const, status: access.status, message: access.message };
  }
  const territoryScope = resolveTerritoryReportScope(req);
  const { filters, schoolGender } = await gradeCertificateFiltersWithSchoolGender(
    req,
    {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath,
      ...queryFilters,
      ...window,
    },
    options,
  );
  const territoryToken = `${territoryScope.actor}:${territoryScope.orgPrefix ?? 'hq'}`;
  return {
    ok: true as const,
    filters,
    schoolGender,
    territoryToken,
    window: {
      from: window.from,
      to: window.to,
      bucket: window.bucket,
      provincePath: provincePath || null,
      regionPath: regionPath || null,
      schoolCode: queryFilters.schoolCode || null,
      academicYear: queryFilters.academicYear || null,
      workflowStatus: queryFilters.workflowStatus || null,
      locationScope: queryFilters.locationScope || null,
      periodType: queryFilters.periodType || null,
      majorId: queryFilters.majorId || null,
      grade: queryFilters.grade || null,
      studentGender: queryFilters.studentGender || null,
    },
    cacheFilters: {
      academicYear: queryFilters.academicYear || null,
      workflowStatus: queryFilters.workflowStatus || null,
      locationScope: queryFilters.locationScope || null,
      periodType: queryFilters.periodType || null,
      majorId: queryFilters.majorId || null,
      grade: queryFilters.grade || null,
      studentGender: queryFilters.studentGender || null,
      provincePath: provincePath || null,
      regionPath: regionPath || null,
      schoolCode: queryFilters.schoolCode || null,
    },
  };
}

router.get('/analytics/grade-certificate-report/summary', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqGradeCertificateAnalyticsSectionCacheKey({
      section: 'summary',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => fetchHqGradeCertificateSummaryAggregate(ctx.filters),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-report/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در خلاصهٔ گزارش ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-report/distributions', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req, { enrichDistribution: true });
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = `${hqGradeCertificateAnalyticsSectionCacheKey({
      section: 'distributions',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    })}:majors-v4`;
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const agg = await fetchHqGradeCertificateDistributionsAggregate(ctx.filters);
        const distributions = [...(agg.distributions ?? []), ...schoolTypeDistributionRows(ctx.schoolGender)];
        await enrichProcessReportMajorLabels({ distributions });
        return {
          ...agg,
          distributions,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-report/distributions:', e);
    res.status(500).json({ ok: false, message: 'خطا در توزیع‌های گزارش ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-report/provinces', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqGradeCertificateAnalyticsSectionCacheKey({
      section: 'provinces',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => enrichProcessReportProvinceLabels(req, await fetchHqGradeCertificateProvincesAggregate(ctx.filters)),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-report/provinces:', e);
    res.status(500).json({ ok: false, message: 'خطا در آمار استانی ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-report/time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqGradeCertificateAnalyticsSectionCacheKey({
      section: 'time-series',
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      bucket: ctx.window.bucket,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const timeBuckets = await fetchHqGradeCertificateTimeSeriesBuckets({
          ...ctx.filters,
          bucketTrunc: ctx.window.bucket,
        });
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          timeBuckets,
          timeSeries: timeBuckets.map((b) => ({ date: b.start.slice(0, 10), count: b.total })),
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-report/time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در روند زمانی ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-nationwide-export', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req);
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const cacheKey = hqGradeCertificateNationwideExportCacheKey({
      from: ctx.filters.from ?? null,
      to: ctx.filters.to ?? null,
      territoryToken: ctx.territoryToken,
      ...ctx.cacheFilters,
    });
    const { value, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlHqInternshipAnalyticsSeconds(),
      async () => {
        const { byRegion, bySchool } = await fetchHqGradeCertificateNationwideTerritoryExport(ctx.filters);
        const [regionRows, schoolRows] = await Promise.all([
          mapProcessTerritoryBreakdownRows(req, 'region', byRegion),
          mapProcessTerritoryBreakdownRows(req, 'school', bySchool),
        ]);
        return {
          generatedAt: new Date().toISOString(),
          window: ctx.window,
          byRegion: regionRows,
          bySchool: schoolRows,
        };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data: value });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-nationwide-export:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری آمار سراسری ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-report', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const ctx = await gradeCertificateSectionCohortContext(req, { enrichDistribution: true });
    if (!ctx.ok) {
      res.status(ctx.status).json({ ok: false, message: ctx.message });
      return;
    }
    const report = await buildHqGradeCertificateAnalyticsReport(ctx.filters);
    const data = await enrichProcessReportProvinceLabels(req, {
      ...report,
      distributions: [...(report.distributions ?? []), ...schoolTypeDistributionRows(ctx.schoolGender)],
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-report:', e);
    res.status(500).json({
      ok: false,
      message: e instanceof Error ? e.message : 'خطا در گزارش ثبت نمره و گواهینامه',
    });
  }
});

router.get('/analytics/grade-certificate-territory-breakdown', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const levelRaw = str(req.query.level).toLowerCase();
    const level: 'region' | 'school' | null = levelRaw === 'region' || levelRaw === 'school' ? levelRaw : null;
    if (!level) {
      res.status(400).json({ ok: false, message: 'پارامتر level باید region یا school باشد' });
      return;
    }
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const parentOrgPath = level === 'region' ? provincePath : regionPath;
    if (!parentOrgPath) {
      res.status(400).json({
        ok: false,
        message: level === 'region' ? 'provincePath الزامی است' : 'regionPath الزامی است',
      });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, regionPath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const window = parseProcessAnalyticsWindow(req);
    const territoryScope = resolveTerritoryReportScope(req);
    const queryFilters = parseGradeCertificateAnalyticsQueryFilters(req);
    const { filters } = await gradeCertificateFiltersWithSchoolGender(req, {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath,
      ...queryFilters,
      ...window,
    });
    const rawRows = await fetchHqGradeCertificateTerritoryBreakdown({
      ...filters,
      level,
      parentOrgPath,
    });
    const rows = await mapProcessTerritoryBreakdownRows(req, level, rawRows);
    res.json({ ok: true, data: { level, parentOrgPath, rows } });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-territory-breakdown:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری تفکیک منطقه‌ای ثبت نمره و گواهینامه' });
  }
});

router.get('/analytics/grade-certificate-time-series', requireAnalyticsView, async (req: AuthenticatedRequest, res) => {
  try {
    const window = parseProcessAnalyticsWindow(req);
    const provincePath = str(req.query.provincePath);
    if (!provincePath) {
      res.status(400).json({ ok: false, message: 'provincePath الزامی است' });
      return;
    }
    const access = assertInternshipTerritoryPathsAllowed(req, { provincePath, schoolCode: str(req.query.schoolCode) });
    if (!access.ok) {
      res.status(access.status).json({ ok: false, message: access.message });
      return;
    }
    const territoryScope = resolveTerritoryReportScope(req);
    const queryFilters = parseGradeCertificateAnalyticsQueryFilters(req);
    const { filters } = await gradeCertificateFiltersWithSchoolGender(req, {
      territoryOrgPrefix: territoryScope.orgPrefix,
      provincePath,
      regionPath: str(req.query.regionPath),
      ...queryFilters,
      ...window,
    });
    const timeBuckets = await fetchHqGradeCertificateTimeSeriesBuckets({
      ...filters,
      from: window.from,
      to: window.to,
      bucketTrunc: window.bucket,
    });
    res.json({
      ok: true,
      data: {
        provincePath,
        timeBuckets,
        window: {
          from: window.from,
          to: window.to,
          bucket: window.bucket,
        },
      },
    });
  } catch (e) {
    console.error('GET /hq/analytics/grade-certificate-time-series:', e);
    res.status(500).json({ ok: false, message: 'خطا در بارگذاری سری زمانی ثبت نمره و گواهینامه' });
  }
});


export default router;
