/**
 * رصد و گزارش مجوز کارآموزی: summary، لیست، جستجوی کد مدرسه، تایم‌لاین فلو.
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import {
  buildInternshipMonitoringScope,
  buildLocationMonitoringScope,
  buildClassificationMonitoringScope,
  buildStaffAssignmentMonitoringScope,
  buildGradeCertificateMonitoringScope,
  monitoringFirstOrgPath,
  monitoringScopeHasTerritorialLock,
  normalizeSchoolLocalIdDigits,
  userCanViewInternshipMonitoring,
  type MonitoringScopeBuildInput,
  type MonitoringScopeOk,
} from '../lib/internshipMonitoringScope.js';
import { enrichFlowHistoryTimestampsFromPg } from '../lib/flowOrchestratorTimeline.js';
import {
  normalizeInternshipInstant,
  normalizeFlowOrchestratorInstant,
} from '../lib/internshipTehranTime.js';
import {
  buildPermitTerritoryShells,
  buildRegionSchoolBuckets,
  sqlSchoolKeyUnderTerritoryRegion,
  type PermitAggRow,
  type SchoolBucket,
} from '../lib/internshipMonitoringAggregate.js';
import { queryClassificationMonitoringAggRows } from '../lib/classificationMonitoringAggregate.js';
import { queryStaffAssignmentMonitoringAggRows } from '../lib/staffAssignmentMonitoringAggregate.js';
import { queryGradeCertificateMonitoringAggRows } from '../lib/gradeCertificateMonitoringAggregate.js';
import { SQL_SCHOOL_KEY_PR } from '../lib/internshipMonitoringScope.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from '../lib/orgPath.js';
import {
  enrichProvinceTerritoryTracks,
  parseStagetypeIdFromOrganPayload,
  resolveTerritoryLabels,
  schoolStageTypeLabelFa,
  territoryDisplayTitle,
  territoryPathsFromSchoolKey,
} from '../lib/monitoringTerritoryPresentation.js';
import { applyMajorDisplay, resolveMajorDisplaysByIds } from '../lib/majorDisplay.js';
import { flowInternalFetch, SQL_SCHOOL_CODE_DISPLAY, SQL_SCHOOL_NAME_DISPLAY } from '../lib/hqInternshipReset.js';
import {
  enrichMonitoringActionHistory,
  enrichMonitoringFlowHistory,
  type MonitoringCaseActorContext,
} from '../lib/monitoringFlowPresentation.js';
import {
  cacheGetOrSet,
  internshipMonitoringGeoSchoolsCacheKey,
  internshipMonitoringSummaryCacheKey,
  internshipMonitoringTerritorySchoolsCacheKey,
  setHttpCacheHeader,
  shouldBypassHttpCache,
} from '../lib/redisHttpCache/index.js';
import { ttlInternshipMonitoringSummarySeconds } from '../lib/redisHttpCache/ttl.js';
import {
  buildLocationTerritoryTree,
  listLocationMonitoringCases,
  lookupLocationByNationalId,
  queryLocationMonitoringAggRows,
} from '../lib/locationMonitoringAggregate.js';
import {
  listInternshipMonitoringProcesses,
  normalizeNationalIdDigits,
} from '../lib/internshipMonitoringProcessConfig.js';
import {
  findByFlowInstanceId as findLocationRegistrationByFlowInstanceId,
  findById as findLocationRegistrationById,
  type LocationRegistrationRow,
} from '../lib/locationRegistrationsRepo.js';
import {
  listLocationRegistrationEventsResolved,
  LOCATION_EVENT_ACTION_FA,
} from '../lib/locationRegistrationEventsRepo.js';
import { buildLocationApprovalPrintData } from '../lib/locationPrintData.js';
import { buildLocationWorkflowSummary } from '../lib/locationWorkflowDetail.js';
import { LOCATION_REGISTRATION_FLOW_KEY } from '../lib/locationFlowKeys.js';
import { LOCATION_MONITORING_VISIBLE_SQL } from '../lib/locationMonitoringVisibility.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchOrganLocalIdsByPathsMap,
  fetchOrganNamesByPathsMap,
} from '../lib/baseEntityClient.js';
import { resolveLocationRegistrationTimeline } from '../lib/locationWorkflowTimeline.js';
import {
  findOperationalClassByFlowInstanceId,
  resolveOperationalClassTimeline,
} from '../lib/operationalClassWorkflowTimeline.js';
import { operationalClassEventActionFa } from '../lib/operationalClassEventsRepo.js';
import { CLASSIFICATION_FLOW_KEY } from '../lib/classificationFlowKeys.js';
import { STAFF_ASSIGNMENT_FLOW_KEY } from '../lib/staffAssignmentFlowKeys.js';
import {
  courseStaffEventActionFa,
  listCourseStaffAssignmentEvents,
} from '../lib/courseStaffAssignmentEventsRepo.js';
import { findProfileByFlowInstanceId } from '../lib/courseStaffWorkflowTimeline.js';

const router: IRouter = Router();
const BASE_ENTITY_SERVICE = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');

const BASE_SUBMITTED_WHERE = `pr.submitted_at IS NOT NULL AND ${SQL_SCHOOL_KEY_PR} <> 'نامشخص'`;

/** برای SQL_SCHOOL_CODE_DISPLAY که از tc.items استفاده می‌کند */
const MONITORING_PERMITS_FROM = `
  FROM internship.permit_requests pr
  LEFT JOIN internship.timing_permission_cases tc ON tc.id = pr.case_id
`;

const MONITORING_LIST_FORM_SELECT = `
  pr.instance_id,
  pr.flow_key,
  pr.status,
  pr.current_node,
  pr.submitted_at,
  pr.updated_at,
  pr.tracking_code,
  pr.case_id,
  pr.item_id,
  pr.period_type,
  pr.location_scope,
  pr.course_route,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'caseTitle'), ''), NULLIF(BTRIM(pr.form_data->>'case_title'), ''), '') AS fd_case_title,
  ${SQL_SCHOOL_NAME_DISPLAY} AS fd_school_name,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'grade'), ''), '') AS fd_grade,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'major'), ''), '') AS fd_major,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'majorBranch'), ''), '') AS fd_major_branch,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'planTitle'), ''), '') AS fd_plan_title,
  COALESCE(NULLIF(BTRIM(pr.form_data->>'academicYear'), ''), '') AS fd_academic_year,
  ${SQL_SCHOOL_KEY_PR} AS fd_school_key,
  ${SQL_SCHOOL_CODE_DISPLAY} AS fd_school_local_id,
  pr.region_decision,
  pr.province_decision,
  pr.hq_decision,
  pr.issued_at
`.trim();

type MonitoringCaseListRowDb = {
  instance_id: string;
  flow_key: string;
  status: string;
  current_node: string | null;
  submitted_at: string | null;
  updated_at: string;
  tracking_code: string | null;
  case_id: string | null;
  item_id: string | null;
  period_type: string | null;
  location_scope: string | null;
  course_route: string | null;
  fd_case_title: string;
  fd_school_name: string;
  fd_grade: string;
  fd_major: string;
  fd_major_branch: string;
  fd_plan_title: string;
  fd_academic_year: string;
  fd_school_key: string;
  fd_school_local_id: string;
  region_decision: string | null;
  province_decision: string | null;
  hq_decision: string | null;
  issued_at: string | null;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeMonitoringInstant(value: unknown): string | null {
  return normalizeInternshipInstant(value);
}

/** رویدادهای flow-runtime — پس از enrich؛ wall از PG با enrichFlowHistoryTimestampsFromPg */
function normalizeFlowTimelineInstant(value: unknown): string | null {
  const normalized = normalizeInternshipInstant(value);
  if (normalized) return normalized;
  return normalizeFlowOrchestratorInstant(value);
}

function gatewayHeaders(req: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = str(req.headers['x-user-id'] ?? req.user?.id);
  if (uid) h['X-User-Id'] = uid;
  const roles = str(req.headers['x-user-roles']);
  if (roles) h['X-User-Roles'] = roles;
  const ws = str(req.headers['x-workspace-id']);
  if (ws) h['X-Workspace-Id'] = ws;
  const auth = str(req.headers.authorization);
  if (auth) h.authorization = auth;
  const cookie = str(req.headers.cookie);
  if (cookie) h.cookie = cookie;
  return h;
}

async function baseEntityJson<T>(
  req: AuthenticatedRequest,
  path: string,
): Promise<{ res: globalThis.Response; json: T }> {
  const p = path.startsWith('/') ? path : `/${path}`;
  const url = `${BASE_ENTITY_SERVICE}/api/v1/base-entity${p}`;
  const res = await fetch(url, { method: 'GET', headers: gatewayHeaders(req), credentials: 'include' as RequestCredentials });
  const json = (await res.json().catch(() => ({}))) as T;
  return { res, json };
}

async function fetchOrganNamesByLocalIdsMap(req: AuthenticatedRequest, localIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(localIds.map((id) => str(id)).filter(Boolean))];
  const out: Record<string, string> = {};
  const chunkSize = 64;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const qs = chunk.map((id) => encodeURIComponent(id)).join(',');
      const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, { name?: string }> }>(
        req,
        `/organs/by-local-ids?local_ids=${qs}`,
      );
      if (res.ok && json?.data && typeof json.data === 'object') {
        for (const [localId, entry] of Object.entries(json.data)) {
          const name = str(entry?.name);
          if (name) out[localId] = name;
        }
      }
    } catch {
      /* optional */
    }
  }
  return out;
}

async function fetchSchoolPathsByLocalId(
  req: AuthenticatedRequest,
  localId: string,
): Promise<string[]> {
  try {
    const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, { path?: string; name?: string }> }>(
      req,
      `/organs/by-local-ids?local_ids=${encodeURIComponent(localId)}`,
    );
    if (!res.ok || !json?.data) return [];
    const paths: string[] = [];
    for (const entry of Object.values(json.data)) {
      const p = str(entry?.path);
      if (p) paths.push(p);
    }
    return paths;
  } catch {
    return [];
  }
}

async function enrichSchoolBuckets(req: AuthenticatedRequest, schools: SchoolBucket[]): Promise<SchoolBucket[]> {
  if (!schools.length) return schools;
  const schoolKeys = schools.map((s) => s.schoolKey).filter(Boolean);
  const [nameByPath, localIdByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, schoolKeys),
    fetchOrganLocalIdsByPathsMap(req, schoolKeys),
  ]);
  for (const s of schools) {
    s.schoolName = nameByPath[s.schoolKey] || null;
    s.schoolLocalId = localIdByPath[s.schoolKey] ?? null;
  }
  return schools;
}

function mapMonitoringCaseListRow(r: MonitoringCaseListRowDb) {
  return {
    instanceId: r.instance_id,
    flowKey: r.flow_key,
    status: r.status,
    currentNode: r.current_node,
    submittedAt: normalizeMonitoringInstant(r.submitted_at),
    updatedAt: normalizeMonitoringInstant(r.updated_at),
    trackingCode: r.tracking_code || null,
    caseId: r.case_id,
    itemId: r.item_id,
    caseTitle: str(r.fd_case_title) || str(r.fd_plan_title) || null,
    schoolName: str(r.fd_school_name) || null,
    schoolKey: str(r.fd_school_key) || '',
    schoolLocalId: str(r.fd_school_local_id) || null,
    grade: str(r.fd_grade) || null,
    major: str(r.fd_major) || null,
    majorBranch: str(r.fd_major_branch) || null,
    planTitle: str(r.fd_plan_title) || null,
    academicYear: str(r.fd_academic_year) || null,
    periodType: r.period_type || null,
    locationScope: r.location_scope || null,
    courseRoute: r.course_route || null,
    regionDecision: r.region_decision,
    provinceDecision: r.province_decision,
    hqDecision: r.hq_decision,
    issuedAt: normalizeMonitoringInstant(r.issued_at),
  };
}

type MonitoringCaseListItem = ReturnType<typeof mapMonitoringCaseListRow>;

async function enrichMonitoringCaseListItems(
  req: AuthenticatedRequest,
  items: MonitoringCaseListItem[],
): Promise<MonitoringCaseListItem[]> {
  if (!items.length) return items;

  const schoolKeys = [
    ...new Set(
      items
        .map((item) => str(item.schoolKey))
        .filter((key) => key && key !== 'نامشخص'),
    ),
  ];
  const territoryPaths = [
    ...new Set(
      schoolKeys.flatMap((key) => {
        const { provincePath, regionPath } = territoryPathsFromSchoolKey(key);
        return [provincePath, regionPath].filter(Boolean) as string[];
      }),
    ),
  ];

  const [nameByPath, organByPath] = await Promise.all([
    fetchOrganNamesByPathsMap(req, [...schoolKeys, ...territoryPaths]),
    fetchOrganDetailsByPathsMap(req, schoolKeys),
  ]);

  let enriched = items.map((item) => {
    const key = str(item.schoolKey);
    const fromEntity = key ? nameByPath[key] : '';
    const schoolName = str(item.schoolName) || str(fromEntity) || null;
    const territory = key ? resolveTerritoryLabels(key, nameByPath) : null;
    const stageTypeId = key ? parseStagetypeIdFromOrganPayload(organByPath[key]) : null;
    const schoolStageTypeLabel = schoolStageTypeLabelFa(stageTypeId);
    return {
      ...(schoolName === item.schoolName ? item : { ...item, schoolName }),
      provinceName: territory?.provinceName ?? null,
      regionName: territory?.regionName ?? null,
      schoolStageTypeLabel,
    };
  });

  const missingLocalIds = [
    ...new Set(
      enriched
        .filter((item) => !str(item.schoolName) && str(item.schoolLocalId))
        .map((item) => str(item.schoolLocalId)),
    ),
  ];
  if (missingLocalIds.length) {
    const nameByLocalId = await fetchOrganNamesByLocalIdsMap(req, missingLocalIds);
    enriched = enriched.map((item) => {
      if (str(item.schoolName) || !str(item.schoolLocalId)) return item;
      const schoolName = str(nameByLocalId[str(item.schoolLocalId)]) || null;
      return schoolName ? { ...item, schoolName } : item;
    });
  }

  const majorDisplays = await resolveMajorDisplaysByIds(
    enriched.map((item) => str(item.major)).filter(Boolean),
  );
  return enriched.map((item) => {
    const m = str(item.major);
    if (!m) return item;
    const display = applyMajorDisplay(m, majorDisplays);
    return display === m ? item : { ...item, major: display };
  });
}

function requireMonitoringView(req: AuthenticatedRequest, res: import('express').Response, next: () => void): void {
  if (!req.user?.id) {
    res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    return;
  }
  if (!userCanViewInternshipMonitoring(req)) {
    res.status(403).json({ ok: false, message: 'دسترسی به رصد مجوز کارآموزی برای نقش فعال شما فعال نیست' });
    return;
  }
  next();
}

router.use(requireMonitoringView);

async function queryMonitoringAggRows(scope: MonitoringScopeOk): Promise<PermitAggRow[]> {
  const aggSql = `
    SELECT
      ${SQL_SCHOOL_KEY_PR} AS school_key,
      status,
      COUNT(*)::int AS c
    FROM internship.permit_requests pr
    WHERE ${BASE_SUBMITTED_WHERE}
    ${scope.extraWhereSql}
    GROUP BY 1, 2
  `;
  const agg = await query<PermitAggRow>(aggSql, scope.params);
  return agg.rows;
}

async function buildMonitoringSummaryPayload(
  req: AuthenticatedRequest,
  scope: MonitoringScopeOk,
  filters: MonitoringScopeBuildInput,
) {
  const aggRows = await queryMonitoringAggRows(scope);
  const { allTracks } = buildPermitTerritoryShells(aggRows);

  const locationScope = buildLocationMonitoringScope(req, filters);
  const locationAggRows =
    locationScope.ok ? await queryLocationMonitoringAggRows(locationScope) : [];
  const locationCases = buildLocationTerritoryTree(locationAggRows);

  const { nameByPath, localIdByPath } = await enrichProvinceTerritoryTracks(
    req,
    allTracks,
    scope.orgToken ?? undefined,
  );
  if (locationCases.byProvince.length) {
    await enrichProvinceTerritoryTracks(req, locationCases.byProvince);
  }

  const orgTok = str(scope.orgToken);

  const statusTotals: Record<string, number> = {};
  let allSubmitted = 0;
  for (const r of aggRows) {
    allSubmitted += r.c;
    statusTotals[r.status] = (statusTotals[r.status] ?? 0) + r.c;
  }

  return {
    generatedAt: new Date().toISOString(),
    scope: {
      actor: scope.actor,
      orgToken: scope.orgToken,
      orgTokenName: orgTok ? territoryDisplayTitle(nameByPath[orgTok], '') || null : null,
      orgTokenLocalId: orgTok ? localIdByPath[orgTok] ?? null : null,
      canGeoFilter: scope.canGeoFilter,
      allowSchoolCodeLookup: scope.allowSchoolCodeLookup,
    },
    permitCases: {
      totals: { submitted: allSubmitted, byStatus: statusTotals },
      byProvince: allTracks,
    },
    locationCases,
  };
}

export type InternshipMonitoringLookupOutcome = 'found' | 'not_found' | 'outside_scope';

function sqlSchoolLocalIdEquals(paramIndex: number): string {
  return `${SQL_SCHOOL_CODE_DISPLAY} = $${paramIndex}::text`;
}

async function permitExistsForSchoolCode(schoolCode: string): Promise<boolean> {
  const r = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n ${MONITORING_PERMITS_FROM}
     WHERE ${BASE_SUBMITTED_WHERE}
     AND ${sqlSchoolLocalIdEquals(1)}`,
    [schoolCode],
  );
  return (parseInt(r.rows[0]?.n || '0', 10) || 0) > 0;
}

router.get('/process-config', async (_req: AuthenticatedRequest, res) => {
  try {
    const processes = await listInternshipMonitoringProcesses();
    res.json({ ok: true, data: { processes } });
  } catch (e) {
    console.error('GET /hq/monitoring/process-config:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت تنظیمات رصد' });
  }
});

router.get('/location-cases', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildLocationMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const page = Math.max(1, parseInt(str(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(str(req.query.pageSize) || '20', 10) || 20));
    const nationalId = normalizeNationalIdDigits(req.query.nationalId);
    const statusQ = str(req.query.status).toLowerCase();
    const result = await listLocationMonitoringCases({
      scope,
      page,
      pageSize,
      nationalId,
      status: statusQ || null,
    });
    res.json({ ok: true, data: { items: result.items, total: result.total, page, pageSize } });
  } catch (e) {
    console.error('GET /hq/monitoring/location-cases:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت فهرست محل‌های کارورزی' });
  }
});

router.get('/lookup-location-by-national-id', async (req: AuthenticatedRequest, res) => {
  try {
    const nationalId = normalizeNationalIdDigits(req.query.nationalId);
    if (!nationalId) {
      return res.status(400).json({ ok: false, message: 'کد ملی باید ۱۰ رقم باشد' });
    }
    const scope = buildLocationMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const result = await lookupLocationByNationalId({ scope, nationalId });
    const message =
      result.outcome === 'not_found'
        ? 'درخواست ثبت محلی با این کد ملی یافت نشد'
        : result.outcome === 'outside_scope'
          ? 'درخواست یافت شد اما خارج از محدوده دسترسی شماست'
          : null;
    res.json({ ok: true, data: { items: result.items, outcome: result.outcome, message } });
  } catch (e) {
    console.error('GET /hq/monitoring/lookup-location-by-national-id:', e);
    res.status(500).json({ ok: false, message: 'خطا در جستجوی محل کارورزی' });
  }
});

router.get('/location-cases/:registrationId/timeline', async (req: AuthenticatedRequest, res) => {
  try {
    const registrationId = str(req.params.registrationId);
    const row = await findLocationRegistrationById(registrationId);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'درخواست ثبت محل یافت نشد' });
    }
    const scope = buildLocationMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const scoped = await listLocationMonitoringCases({
      scope,
      page: 1,
      pageSize: 1,
      nationalId: null,
      status: null,
    });
    const inScope = scoped.items.some((i) => i.registrationId === registrationId);
    if (!inScope) {
      const checkParams = [...scope.params, registrationId];
      const check = await query<{ c: number }>(
        `SELECT COUNT(*)::int AS c FROM internship.location_registrations lr
         WHERE lr.id = $${scope.params.length + 1} AND ${LOCATION_MONITORING_VISIBLE_SQL} ${scope.extraWhereSql}`,
        checkParams,
      );
      if ((check.rows[0]?.c ?? 0) === 0) {
        return res.status(403).json({ ok: false, message: 'دسترسی به گردش کار این درخواست مجاز نیست' });
      }
    }
    const timeline = await resolveLocationRegistrationTimeline(row);
    return res.json({
      ok: true,
      data: {
        registrationId: timeline.registrationId,
        flowKey: timeline.flowKey,
        flowInstanceId: timeline.flowInstanceId,
        status: timeline.status,
        source: timeline.source,
        summary: timeline.summary,
        history: timeline.events.map((e) => ({
          id: e.id,
          action: e.action,
          actionFa: e.actionFa,
          actorId: e.actorUserId,
          actorRole: e.actorRole,
          fromStatus: e.fromStatus,
          toStatus: e.toStatus,
          comment: e.comment,
          createdAt: e.createdAt,
        })),
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/location-cases/:id/timeline:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت گردش کار' });
  }
});

router.get('/location-cases/:registrationId/detail', async (req: AuthenticatedRequest, res) => {
  try {
    const registrationId = str(req.params.registrationId);
    const row = await findLocationRegistrationById(registrationId);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'درخواست ثبت محل یافت نشد' });
    }
    const scope = buildLocationMonitoringScope(req, {});
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const checkParams = [...scope.params, registrationId];
    const check = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM internship.location_registrations lr
       WHERE lr.id = $${scope.params.length + 1} AND ${LOCATION_MONITORING_VISIBLE_SQL} ${scope.extraWhereSql}`,
      checkParams,
    );
    if ((check.rows[0]?.c ?? 0) === 0) {
      return res.status(403).json({ ok: false, message: 'دسترسی به جزئیات این درخواست مجاز نیست' });
    }
    const printData = row.status === 'approved' ? await buildLocationApprovalPrintData(row, { req }) : null;
    const events = await listLocationRegistrationEventsResolved(row);
    res.json({
      ok: true,
      data: {
        registrationId,
        flowKey: 'internship.location.registration.v1',
        status: row.status,
        studentName: row.student_name,
        school: row.school,
        orgName: row.org_name,
        formData: row.form_data,
        printData,
        events: events.map((e) => ({
          id: e.id,
          action: e.action,
          actionFa: LOCATION_EVENT_ACTION_FA[e.action] || e.action,
          actorRole: e.actor_role,
          comment: e.comment,
          createdAt: e.created_at,
        })),
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/location-cases/:id/detail:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت جزئیات' });
  }
});

router.get('/summary', async (req: AuthenticatedRequest, res) => {
  try {
    const filters = {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    };
    const scope = buildInternshipMonitoringScope(req, filters);
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const cacheKey = internshipMonitoringSummaryCacheKey({
      actorKey: `${scope.actor}:${scope.orgToken ?? ''}`,
      provincePath: filters.provincePath,
      regionPath: filters.regionPath,
      schoolKey: filters.schoolKey,
    });
    const { value: data, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlInternshipMonitoringSummarySeconds(),
      () => buildMonitoringSummaryPayload(req, scope, filters),
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/monitoring/summary:', e);
    res.status(500).json({ ok: false, message: 'خطا در گزارش رصد' });
  }
});

type MonitoringTerritoryProcess = 'permit' | 'location' | 'classification' | 'staff_assignment' | 'grade_certificate';

function parseMonitoringTerritoryProcess(raw: unknown): MonitoringTerritoryProcess {
  const p = str(raw);
  if (p === 'location' || p === 'classification' || p === 'staff_assignment' || p === 'grade_certificate') {
    return p;
  }
  return 'permit';
}

router.get('/territory-schools', async (req: AuthenticatedRequest, res) => {
  try {
    const territoryRegionPath = str(req.query.territoryRegionPath);
    if (!territoryRegionPath) {
      return res.status(400).json({ ok: false, message: 'territoryRegionPath الزامی است' });
    }
    const process = parseMonitoringTerritoryProcess(req.query.process);
    const filterInput = {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    };
    const scope =
      process === 'location'
        ? buildLocationMonitoringScope(req, filterInput)
        : process === 'classification'
          ? buildClassificationMonitoringScope(req, filterInput)
          : process === 'staff_assignment'
            ? buildStaffAssignmentMonitoringScope(req, filterInput)
            : process === 'grade_certificate'
              ? buildGradeCertificateMonitoringScope(req, filterInput)
              : buildInternshipMonitoringScope(req, filterInput);
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    const page = Math.max(1, parseInt(str(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(10, parseInt(str(req.query.pageSize) || '50', 10) || 50));

    const cacheKey = internshipMonitoringTerritorySchoolsCacheKey({
      actorKey: `${scope.actor}:${scope.orgToken ?? ''}`,
      process,
      territoryRegionPath,
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
      page,
      pageSize,
    });

    const { value: data, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlInternshipMonitoringSummarySeconds(),
      async () => {
        const aggRows =
          process === 'location'
            ? await queryLocationMonitoringAggRows(scope)
            : process === 'classification'
              ? await queryClassificationMonitoringAggRows(scope)
              : process === 'staff_assignment'
                ? await queryStaffAssignmentMonitoringAggRows(scope)
                : process === 'grade_certificate'
                  ? await queryGradeCertificateMonitoringAggRows(scope)
                  : await queryMonitoringAggRows(scope);
        const allSchools = buildRegionSchoolBuckets(aggRows, territoryRegionPath);
        const total = allSchools.length;
        const offset = (page - 1) * pageSize;
        const slice = allSchools.slice(offset, offset + pageSize);
        await enrichSchoolBuckets(req, slice);
        return { regionPath: territoryRegionPath, process, page, pageSize, total, items: slice };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/monitoring/territory-schools:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت مدارس منطقه' });
  }
});

router.get('/geo-schools', async (req: AuthenticatedRequest, res) => {
  try {
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const q = str(req.query.q);

    const scope = buildInternshipMonitoringScope(req, { provincePath, regionPath, schoolKey: '' });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    if (scope.actor === 'hq' && !provincePath) {
      return res.status(400).json({ ok: false, message: 'برای فilter مدرسه ابتدا استان را انتخاب کنید' });
    }

    const cacheKey = internshipMonitoringGeoSchoolsCacheKey({
      actorKey: `${scope.actor}:${scope.orgToken ?? ''}`,
      provincePath,
      regionPath,
      q,
    });

    const { value: data, fromCache } = await cacheGetOrSet(
      cacheKey,
      ttlInternshipMonitoringSummarySeconds(),
      async () => {
        const aggRows = await queryMonitoringAggRows(scope);
        const schoolMap = new Map<string, { total: number }>();
        for (const r of aggRows) {
          const sk = str(r.school_key);
          if (!sk) continue;
          const prev = schoolMap.get(sk)?.total ?? 0;
          schoolMap.set(sk, { total: prev + (r.c || 0) });
        }
        let schools: SchoolBucket[] = [...schoolMap.entries()]
          .map(([schoolKey, meta]) => ({ schoolKey, total: meta.total, byStatus: {} as Record<string, number> }))
          .sort((a, b) => b.total - a.total);
        await enrichSchoolBuckets(req, schools);
        if (q) {
          const needle = q.toLowerCase();
          schools = schools.filter((s) => {
            const name = str(s.schoolName).toLowerCase();
            const lid = str(s.schoolLocalId).toLowerCase();
            const path = s.schoolKey.toLowerCase();
            return name.includes(needle) || lid.includes(needle) || path.includes(needle);
          });
        }
        const items = schools.slice(0, 500).map((s) => ({
          schoolKey: s.schoolKey,
          schoolName: s.schoolName ?? null,
          schoolLocalId: s.schoolLocalId ?? null,
        }));
        return { items, total: schools.length };
      },
      { bypass: shouldBypassHttpCache(req) },
    );
    setHttpCacheHeader(res, fromCache);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/monitoring/geo-schools:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت فهرست مدارس' });
  }
});

router.get('/cases', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildInternshipMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }

    const page = Math.max(1, parseInt(str(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(str(req.query.pageSize) || '20', 10) || 20));
    const offset = (page - 1) * pageSize;

    const schoolCodeQ = normalizeSchoolLocalIdDigits(req.query.schoolLocalId);
    const listParams: unknown[] = [...scope.params];
    let extraSchoolCode = '';
    if (schoolCodeQ) {
      extraSchoolCode = ` AND ${sqlSchoolLocalIdEquals(listParams.length + 1)}`;
      listParams.push(schoolCodeQ);
    }

    const statusQ = str(req.query.status).toUpperCase();
    let extraStatus = '';
    if (statusQ) {
      extraStatus = ` AND UPPER(TRIM(pr.status)) = $${listParams.length + 1}`;
      listParams.push(statusQ);
    }

    const currentNodeQ = str(req.query.currentNode);
    let extraNode = '';
    if (currentNodeQ) {
      extraNode = ` AND TRIM(COALESCE(pr.current_node, '')) = TRIM($${listParams.length + 1}::text)`;
      listParams.push(currentNodeQ);
    }

    const countSql = `
      SELECT COUNT(*)::int AS c
      ${MONITORING_PERMITS_FROM}
      WHERE ${BASE_SUBMITTED_WHERE}
      ${scope.extraWhereSql}
      ${extraSchoolCode}
      ${extraStatus}
      ${extraNode}
    `;
    const countRow = await query<{ c: number }>(countSql, listParams);
    const total = countRow.rows[0]?.c ?? 0;

    const listSql = `
      SELECT ${MONITORING_LIST_FORM_SELECT}
      ${MONITORING_PERMITS_FROM}
      WHERE ${BASE_SUBMITTED_WHERE}
      ${scope.extraWhereSql}
      ${extraSchoolCode}
      ${extraStatus}
      ${extraNode}
      ORDER BY COALESCE(pr.updated_at, pr.submitted_at, pr.created_at) DESC
      LIMIT $${listParams.length + 1} OFFSET $${listParams.length + 2}
    `;
    const rows = await query<MonitoringCaseListRowDb>(listSql, [...listParams, pageSize, offset]);
    const items = await enrichMonitoringCaseListItems(req, rows.rows.map(mapMonitoringCaseListRow));

    res.json({
      ok: true,
      data: {
        scope: {
          actor: scope.actor,
          orgToken: scope.orgToken,
          canGeoFilter: scope.canGeoFilter,
          allowSchoolCodeLookup: scope.allowSchoolCodeLookup,
        },
        page,
        pageSize,
        total,
        items,
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/cases:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت لیست' });
  }
});

router.get('/lookup-by-school-code', async (req: AuthenticatedRequest, res) => {
  try {
    const scope = buildInternshipMonitoringScope(req, {
      provincePath: str(req.query.provincePath),
      regionPath: str(req.query.regionPath),
      schoolKey: str(req.query.schoolKey),
    });
    if (!scope.ok) {
      return res.status(scope.status).json({ ok: false, message: scope.message });
    }
    if (!scope.allowSchoolCodeLookup) {
      return res.status(403).json({ ok: false, message: 'جستجوی کد مدرسه برای این نقش فعال نیست' });
    }

    const schoolCode = normalizeSchoolLocalIdDigits(req.query.schoolLocalId ?? req.query.schoolCode);
    if (!schoolCode) {
      return res.status(400).json({ ok: false, message: 'کد مدرسه باید حداقل ۴ رقم عددی باشد' });
    }

    const params: unknown[] = [...scope.params];
    const codeIdx = scope.params.length + 1;
    const orgPathsFromBe = await fetchSchoolPathsByLocalId(req, schoolCode);
    let extraCodeSql = ` AND (${sqlSchoolLocalIdEquals(codeIdx)}`;
    params.push(schoolCode);
    if (orgPathsFromBe.length) {
      extraCodeSql += ` OR TRIM(${SQL_SCHOOL_KEY_PR}) = ANY($${params.length + 1}::text[])`;
      params.push(orgPathsFromBe);
    }
    extraCodeSql += ')';

    const sql = `
      SELECT ${MONITORING_LIST_FORM_SELECT}
      ${MONITORING_PERMITS_FROM}
      WHERE ${BASE_SUBMITTED_WHERE}
      ${scope.extraWhereSql}
      ${extraCodeSql}
      ORDER BY COALESCE(pr.updated_at, pr.submitted_at, pr.created_at) DESC
      LIMIT 50
    `;
    const rows = await query<MonitoringCaseListRowDb>(sql, params);
    const items = await enrichMonitoringCaseListItems(req, rows.rows.map(mapMonitoringCaseListRow));

    let outcome: InternshipMonitoringLookupOutcome = 'found';
    let message: string | undefined;
    if (items.length === 0) {
      const filters: MonitoringScopeBuildInput = {
        provincePath: str(req.query.provincePath),
        regionPath: str(req.query.regionPath),
        schoolKey: str(req.query.schoolKey),
      };
      if (!monitoringScopeHasTerritorialLock(scope, filters)) {
        outcome = 'not_found';
        message = 'درخواست مجوزی برای این کد مدرسه یافت نشد.';
      } else {
        const existsAnywhere = await permitExistsForSchoolCode(schoolCode);
        outcome = existsAnywhere ? 'outside_scope' : 'not_found';
        message = existsAnywhere
          ? 'خارج از محدودهٔ دسترسی شما مجوز ثبت شده (مدرسه/منطقهٔ دیگر).'
          : 'درخواست مجوزی برای این کد مدرسه یافت نشد.';
      }
    }

    console.info(
      JSON.stringify({
        tag: 'internship_monitoring_school_lookup',
        actor: scope.actor,
        userId: req.user?.id,
        orgPath: monitoringFirstOrgPath(req),
        resultCount: items.length,
        outcome,
        at: new Date().toISOString(),
      }),
    );

    res.json({ ok: true, data: { items, outcome, message } });
  } catch (e) {
    console.error('GET /hq/monitoring/lookup-by-school-code:', e);
    res.status(500).json({ ok: false, message: 'خطا در جستجو' });
  }
});

async function assertInstanceInMonitoringScope(
  req: AuthenticatedRequest,
  instanceId: string,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const filters: MonitoringScopeBuildInput = {
    provincePath: str(req.query.provincePath),
    regionPath: str(req.query.regionPath),
    schoolKey: str(req.query.schoolKey),
  };

  const permitScope = buildInternshipMonitoringScope(req, filters, 2);
  if (!permitScope.ok) return { ok: false, status: permitScope.status, message: permitScope.message };

  const permitChk = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM internship.permit_requests pr
     WHERE pr.instance_id = $1
     ${permitScope.extraWhereSql}`,
    [instanceId, ...permitScope.params],
  );
  if ((parseInt(permitChk.rows[0]?.n || '0', 10) || 0) > 0) return { ok: true };

  const locationScope = buildLocationMonitoringScope(req, filters, 2);
  if (!locationScope.ok) {
    return { ok: false, status: locationScope.status, message: locationScope.message };
  }

  const locationChk = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM internship.location_registrations lr
     WHERE lr.flow_instance_id = $1 AND ${LOCATION_MONITORING_VISIBLE_SQL}
     ${locationScope.extraWhereSql}`,
    [instanceId, ...locationScope.params],
  );
  if ((parseInt(locationChk.rows[0]?.n || '0', 10) || 0) > 0) return { ok: true };

  const classificationScope = buildClassificationMonitoringScope(req, filters, 2);
  if (classificationScope.ok) {
    const classificationChk = await query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM internship.operational_classes oc
       WHERE oc.flow_instance_id = $1 AND oc.status NOT IN ('archived', 'deleted')
       ${classificationScope.extraWhereSql}`,
      [instanceId, ...classificationScope.params],
    );
    if ((parseInt(classificationChk.rows[0]?.n || '0', 10) || 0) > 0) return { ok: true };
  }

  const staffScope = buildStaffAssignmentMonitoringScope(req, filters, 2);
  if (staffScope.ok) {
    const staffChk = await query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM internship.course_staff_assignment_profiles csp
       WHERE csp.flow_instance_id = $1
       ${staffScope.extraWhereSql}`,
      [instanceId, ...staffScope.params],
    );
    if ((parseInt(staffChk.rows[0]?.n || '0', 10) || 0) > 0) return { ok: true };
  }

  return { ok: false, status: 404, message: 'پرونده در محدودهٔ دسترسی شما نیست' };
}

async function loadCaseActionHistory(caseId: string): Promise<
  Array<{
    actorId: string;
    actorRole: string;
    action: string;
    stage: number | null;
    comment: string | null;
    createdAt: string | null;
  }>
> {
  if (!caseId) return [];
  const result = await query<{
    actor_id: string;
    actor_role: string;
    action: string;
    stage: number | null;
    comment: string | null;
    created_at: string;
  }>(
    `SELECT actor_id, actor_role, action, stage, comment, created_at
     FROM internship.timing_permission_history
     WHERE case_id = $1
     ORDER BY created_at ASC`,
    [caseId],
  );
  return (result.rows ?? []).map((row) => ({
    actorId: str(row.actor_id),
    actorRole: str(row.actor_role),
    action: str(row.action),
    stage: row.stage,
    comment: row.comment,
    createdAt: normalizeMonitoringInstant(row.created_at),
  }));
}

async function loadMonitoringCaseActorContext(instanceId: string): Promise<MonitoringCaseActorContext> {
  const result = await query<{
    form_data: Record<string, unknown>;
    manager_name: string | null;
    manager_id: string | null;
    school: string | null;
  }>(
    `SELECT pr.form_data, tc.manager_name, tc.manager_id, tc.school
     FROM internship.permit_requests pr
     LEFT JOIN internship.timing_permission_cases tc ON tc.id = pr.case_id
     WHERE pr.instance_id = $1
     LIMIT 1`,
    [instanceId],
  );
  const row = result.rows?.[0];
  if (row) {
    const fd = (row.form_data ?? {}) as Record<string, unknown>;
    return {
      managerName: str(row.manager_name) || str(fd.managerName),
      managerId: str(row.manager_id) || str(fd.managerId),
      schoolName: str(row.school) || str(fd.schoolName) || str(fd.school_name),
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || str(fd.school_local_id),
      schoolOrgPath: str(fd.schoolOrgPath) || str(fd.school_org_path),
    };
  }

  const locationRow = await findLocationRegistrationByFlowInstanceId(instanceId);
  if (locationRow) {
    const fd =
      locationRow.form_data && typeof locationRow.form_data === 'object'
        ? (locationRow.form_data as Record<string, unknown>)
        : {};
    return {
      managerName: str(fd.managerName),
      managerId: str(fd.managerDecisionBy) || str(fd.managerId),
      schoolName: str(locationRow.school) || str(fd.school),
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || str(fd.school_local_id),
      schoolOrgPath: str(locationRow.school_org_path) || str(fd.schoolOrgPath),
    };
  }

  const classRow = await findOperationalClassByFlowInstanceId(instanceId);
  if (classRow) {
    const fd =
      classRow.form_data && typeof classRow.form_data === 'object'
        ? (classRow.form_data as Record<string, unknown>)
        : {};
    return {
      managerName: str(fd.managerName),
      managerId: str(classRow.created_by) || str(fd.managerId),
      schoolName: str(classRow.school) || str(fd.schoolName),
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || str(fd.school_local_id),
      schoolOrgPath: str(classRow.school_org_path) || str(fd.schoolOrgPath),
    };
  }

  const staffProfile = await findProfileByFlowInstanceId(instanceId);
  if (staffProfile) {
    const fd =
      staffProfile.form_data && typeof staffProfile.form_data === 'object'
        ? (staffProfile.form_data as Record<string, unknown>)
        : {};
    return {
      managerName: str(fd.managerName),
      managerId: str(fd.managerId),
      schoolName: str(staffProfile.school) || str(fd.school),
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || str(fd.school_local_id),
      schoolOrgPath: str(staffProfile.school_org_path) || str(fd.schoolOrgPath),
    };
  }

  return {
    managerName: '',
    managerId: '',
    schoolName: '',
    schoolLocalId: '',
    schoolOrgPath: '',
  };
}

async function buildLocationMonitoringCaseDetailFromRow(
  req: AuthenticatedRequest,
  row: LocationRegistrationRow,
  instanceId: string,
) {
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  const wfSummary = buildLocationWorkflowSummary(row);
  const schoolOrgPath = str(row.school_org_path) || str(fd.schoolOrgPath);
  const territory = schoolOrgPath
    ? resolveTerritoryLabels(
        schoolOrgPath,
        await fetchOrganNamesByPathsMap(req, [
          ...new Set(
            [schoolOrgPath, ...Object.values(territoryPathsFromSchoolKey(schoolOrgPath))].filter(
              Boolean,
            ) as string[],
          ),
        ]),
      )
    : null;
  const organDetails = schoolOrgPath ? await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]) : {};
  const stageTypeId = parseStagetypeIdFromOrganPayload(organDetails[schoolOrgPath]);
  const schoolStageTypeLabel = schoolStageTypeLabelFa(stageTypeId);
  const status = str(row.status).toLowerCase();
  const submittedAt =
    status !== 'draft'
      ? normalizeMonitoringInstant(row.updated_at || row.created_at)
      : null;
  const rawMajor = wfSummary.major;
  const majorDisplays = await resolveMajorDisplaysByIds([rawMajor]);
  const majorDisplay = applyMajorDisplay(rawMajor, majorDisplays);

  return {
    instanceId,
    registrationId: row.id,
    flowKey: str(row.flow_key) || LOCATION_REGISTRATION_FLOW_KEY,
    status: row.status,
    currentNode: row.current_node,
    submittedAt,
    updatedAt: normalizeMonitoringInstant(row.updated_at),
    createdAt: normalizeMonitoringInstant(row.created_at),
    trackingCode: wfSummary.trackingCode || row.tracking_code,
    issuedAt: status === 'approved' ? normalizeMonitoringInstant(row.manager_decision_at) : null,
    caseId: null,
    itemId: null,
    formData: fd,
    periodType: null,
    locationScope: null,
    courseRoute: null,
    summary: {
      caseTitle: wfSummary.orgName || wfSummary.studentName,
      schoolName: wfSummary.school,
      schoolLocalId: wfSummary.schoolLocalId,
      schoolOrgPath,
      provinceName: territory?.provinceName ?? wfSummary.province,
      regionName: territory?.regionName ?? wfSummary.region,
      schoolStageTypeLabel: schoolStageTypeLabel ?? '',
      grade: wfSummary.grade,
      major: majorDisplay,
      majorBranch: '',
      planTitle: wfSummary.orgName,
      academicYear: '',
    },
    participants: {
      managerName: str(fd.managerName) || null,
      managerId: str(row.manager_decision_by) || str(fd.managerId) || null,
    },
    actionHistory: [],
    decisions: {
      region: { decision: null, comment: null, decidedAt: null },
      province: { decision: null, comment: null, decidedAt: null },
      hq: { decision: null, comment: null, decidedAt: null },
    },
  };
}

async function buildClassificationMonitoringCaseDetailFromRow(
  req: AuthenticatedRequest,
  row: Awaited<ReturnType<typeof findOperationalClassByFlowInstanceId>>,
  instanceId: string,
) {
  if (!row) {
    throw new Error('operational class row required');
  }
  const fd =
    row.form_data && typeof row.form_data === 'object'
      ? (row.form_data as Record<string, unknown>)
      : {};
  const schoolOrgPath = str(row.school_org_path) || str(fd.schoolOrgPath);
  const territory = schoolOrgPath
    ? resolveTerritoryLabels(
        schoolOrgPath,
        await fetchOrganNamesByPathsMap(req, [
          ...new Set(
            [schoolOrgPath, ...Object.values(territoryPathsFromSchoolKey(schoolOrgPath))].filter(
              Boolean,
            ) as string[],
          ),
        ]),
      )
    : null;
  const organDetails = schoolOrgPath ? await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]) : {};
  const stageTypeId = parseStagetypeIdFromOrganPayload(organDetails[schoolOrgPath]);
  const schoolStageTypeLabel = schoolStageTypeLabelFa(stageTypeId);
  const status = str(row.status).toLowerCase();
  const submittedAt =
    status !== 'draft'
      ? normalizeMonitoringInstant(row.updated_at || row.created_at)
      : null;
  const rawMajor = str(row.major);
  const majorDisplays = await resolveMajorDisplaysByIds([rawMajor]);
  const majorDisplay = applyMajorDisplay(rawMajor, majorDisplays);
  const timeline = await resolveOperationalClassTimeline(row, req);

  return {
    instanceId,
    operationalClassId: row.id,
    flowKey: str(row.flow_key) || CLASSIFICATION_FLOW_KEY,
    status: row.status,
    currentNode: row.current_node,
    submittedAt,
    updatedAt: normalizeMonitoringInstant(row.updated_at),
    createdAt: normalizeMonitoringInstant(row.created_at),
    trackingCode: row.tracking_code,
    issuedAt: row.classification_complete ? normalizeMonitoringInstant(row.updated_at) : null,
    caseId: row.id,
    itemId: row.course_permission_id,
    formData: fd,
    periodType: row.period_type,
    locationScope: row.location_scope,
    courseRoute: null,
    summary: {
      caseTitle: row.class_name,
      schoolName: row.school,
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || '',
      schoolOrgPath,
      provinceName: territory?.provinceName ?? row.province,
      regionName: territory?.regionName ?? row.region,
      schoolStageTypeLabel: schoolStageTypeLabel ?? '',
      grade: row.grade,
      major: majorDisplay,
      majorBranch: row.major_group,
      planTitle: str(fd.courseDisplayName) || row.class_name,
      academicYear: row.academic_year,
      studentCount: Array.isArray(row.student_ids) ? row.student_ids.length : 0,
      classificationComplete: row.classification_complete,
      flowBusinessState: row.flow_business_state,
      wizardStep: typeof fd.wizardStep === 'number' ? fd.wizardStep : null,
      classStaffStatus: row.class_staff_status,
      supervisorName:
        str(fd.internalMentorName) ||
        str(fd.internalMentorDisplayName) ||
        str(fd.supervisorName) ||
        '',
      workshopExpertName:
        str(fd.workshopExpertName) ||
        str(fd.workshopExpertDisplayName) ||
        '',
      permitNumber:
        str(fd.permitNumber) ||
        str(fd.coursePermitNumber) ||
        str(fd.verifyCode) ||
        '',
    },
    participants: {
      managerName: str(fd.managerName) || null,
      managerId: str(row.created_by) || str(fd.managerId) || null,
    },
    actionHistory: timeline.events.map((e) => ({
      actorId: e.actorUserId || '',
      actorRole: e.actorRole,
      action: e.action,
      actionFa: e.actionFa,
      stage: typeof e.meta?.wizardStep === 'number' ? e.meta.wizardStep : null,
      comment: e.comment || null,
      createdAt: e.createdAt,
      meta: {
        ...(e.meta && typeof e.meta === 'object' ? e.meta : {}),
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        fromNode: e.meta?.fromNode ?? e.fromStatus,
        toNode: e.meta?.toNode ?? e.meta?.currentNode ?? e.toStatus,
      },
    })),
    decisions: {
      region: { decision: null, comment: null, decidedAt: null },
      province: { decision: null, comment: null, decidedAt: null },
      hq: { decision: null, comment: null, decidedAt: null },
    },
  };
}

async function loadDomainTimelineEvents(instanceId: string): Promise<Array<Record<string, unknown>>> {
  const permitResult = await query<{
    id: string;
    event_type: string;
    from_node: string | null;
    to_node: string | null;
    actor_user_id: string | null;
    actor_role: string | null;
    comment: string | null;
    created_at: string;
  }>(
    `SELECT id::text, event_type, from_node, to_node, actor_user_id, actor_role, comment, created_at
     FROM internship.permit_request_events
     WHERE instance_id = $1
     ORDER BY created_at ASC`,
    [instanceId],
  );
  if ((permitResult.rows ?? []).length > 0) {
    return (permitResult.rows ?? []).map((r) => ({
      id: r.id,
      fromNode: r.from_node,
      toNode: r.to_node,
      action: r.event_type,
      actorId: r.actor_user_id,
      actorRole: r.actor_role,
      createdAt: normalizeMonitoringInstant(r.created_at),
      data: r.comment ? { comment: r.comment } : undefined,
    }));
  }

  const locRow = await query<{ id: string }>(
    `SELECT id::text AS id FROM internship.location_registrations
     WHERE flow_instance_id = $1 LIMIT 1`,
    [instanceId],
  );
  const registrationId = str(locRow.rows[0]?.id);
  if (registrationId) {
    const locationResult = await query<{
      id: string;
      action: string;
      from_status: string | null;
      to_status: string | null;
      actor_user_id: string | null;
      actor_role: string | null;
      comment: string | null;
      created_at: string;
    }>(
      `SELECT id::text, action, from_status, to_status, actor_user_id, actor_role, comment, created_at
       FROM internship.location_registration_events
       WHERE registration_id = $1::uuid
       ORDER BY created_at ASC`,
      [registrationId],
    );
    if ((locationResult.rows ?? []).length > 0) {
      return (locationResult.rows ?? []).map((r) => ({
        id: r.id,
        action: r.action,
        actionFa: LOCATION_EVENT_ACTION_FA[r.action as keyof typeof LOCATION_EVENT_ACTION_FA] || r.action,
        fromStatus: r.from_status,
        toStatus: r.to_status,
        actorId: r.actor_user_id,
        actorRole: r.actor_role,
        createdAt: normalizeMonitoringInstant(r.created_at),
        data: r.comment ? { comment: r.comment } : undefined,
      }));
    }
  }

  const staffProfile = await findProfileByFlowInstanceId(instanceId);
  if (staffProfile) {
    const staffEvents = await listCourseStaffAssignmentEvents(staffProfile.id);
    return staffEvents.map((r) => ({
      id: r.id,
      action: r.action,
      actionFa: courseStaffEventActionFa(r.action),
      fromNode: r.from_status,
      toNode: r.to_status,
      actorId: r.actor_user_id,
      actorRole: r.actor_role,
      createdAt: normalizeMonitoringInstant(r.created_at),
      data: {
        ...(r.comment ? { comment: r.comment } : {}),
        ...(r.meta && typeof r.meta === 'object' ? (r.meta as Record<string, unknown>) : {}),
      },
    }));
  }

  const classRow = await findOperationalClassByFlowInstanceId(instanceId);
  if (!classRow) return [];

  const classEvents = await query<{
    id: string;
    action: string;
    from_status: string | null;
    to_status: string | null;
    actor_user_id: string | null;
    actor_role: string | null;
    comment: string | null;
    meta: Record<string, unknown> | null;
    created_at: string;
  }>(
    `SELECT id::text, action, from_status, to_status, actor_user_id, actor_role, comment, meta, created_at
     FROM internship.operational_class_events
     WHERE operational_class_id = $1::uuid
     ORDER BY created_at ASC`,
    [classRow.id],
  );
  return (classEvents.rows ?? []).map((r) => ({
    id: r.id,
    action: r.action,
    actionFa: operationalClassEventActionFa(r.action),
    fromNode: r.from_status,
    toNode: r.to_status,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    actorId: r.actor_user_id,
    actorRole: r.actor_role,
    createdAt: normalizeMonitoringInstant(r.created_at),
    data: {
      ...(r.comment ? { comment: r.comment } : {}),
      ...(r.meta && typeof r.meta === 'object' ? r.meta : {}),
    },
  }));
}

router.get('/:instanceId/case-detail', async (req: AuthenticatedRequest, res) => {
  try {
    const instanceId = str(req.params.instanceId);
    if (!instanceId) return res.status(400).json({ ok: false, message: 'instanceId نامعتبر است' });

    const gate = await assertInstanceInMonitoringScope(req, instanceId);
    if (!gate.ok) return res.status(gate.status).json({ ok: false, message: gate.message });

    const result = await query<{
      instance_id: string;
      flow_key: string;
      status: string;
      current_node: string | null;
      submitted_at: string | null;
      updated_at: string;
      created_at: string;
      tracking_code: string | null;
      issued_at: string | null;
      form_data: Record<string, unknown>;
      case_id: string | null;
      item_id: string | null;
      period_type: string | null;
      location_scope: string | null;
      course_route: string | null;
      region_decision: string | null;
      region_comment: string | null;
      region_decided_at: string | null;
      province_decision: string | null;
      province_comment: string | null;
      province_decided_at: string | null;
      hq_decision: string | null;
      hq_comment: string | null;
      hq_decided_at: string | null;
      manager_name: string | null;
      manager_id: string | null;
      case_school_name: string | null;
    }>(
      `SELECT pr.instance_id, pr.flow_key, pr.status, pr.current_node, pr.submitted_at, pr.updated_at, pr.created_at,
              pr.tracking_code, pr.issued_at, pr.form_data, pr.case_id, pr.item_id,
              pr.period_type, pr.location_scope, pr.course_route,
              pr.region_decision, pr.region_comment, pr.region_decided_at,
              pr.province_decision, pr.province_comment, pr.province_decided_at,
              pr.hq_decision, pr.hq_comment, pr.hq_decided_at,
              tc.manager_name, tc.manager_id, tc.school AS case_school_name
       FROM internship.permit_requests pr
       LEFT JOIN internship.timing_permission_cases tc ON tc.id = pr.case_id
       WHERE pr.instance_id = $1 LIMIT 1`,
      [instanceId],
    );

    const r = result.rows?.[0];
    if (!r) {
      const locationRow = await findLocationRegistrationByFlowInstanceId(instanceId);
      if (locationRow) {
        const data = await buildLocationMonitoringCaseDetailFromRow(req, locationRow, instanceId);
        return res.json({ ok: true, data });
      }
      const classRow = await findOperationalClassByFlowInstanceId(instanceId);
      if (classRow) {
        const data = await buildClassificationMonitoringCaseDetailFromRow(req, classRow, instanceId);
        return res.json({ ok: true, data });
      }
      return res.status(404).json({ ok: false, message: 'پرونده یافت نشد' });
    }

    const fd = (r.form_data ?? {}) as Record<string, unknown>;
    const schoolOrgPath = str(fd.schoolOrgPath) || str(fd.school_org_path);
    const territory = schoolOrgPath ? resolveTerritoryLabels(schoolOrgPath, await fetchOrganNamesByPathsMap(req, [
      ...new Set(
        [schoolOrgPath, ...Object.values(territoryPathsFromSchoolKey(schoolOrgPath))].filter(Boolean) as string[],
      ),
    ])) : null;
    const organDetails = schoolOrgPath ? await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]) : {};
    const stageTypeId = parseStagetypeIdFromOrganPayload(organDetails[schoolOrgPath]);
    const schoolStageTypeLabel = schoolStageTypeLabelFa(stageTypeId);
    const actorCtx: MonitoringCaseActorContext = {
      managerName: str(r.manager_name) || str(fd.managerName),
      managerId: str(r.manager_id) || str(fd.managerId),
      schoolName: str(r.case_school_name) || str(fd.schoolName) || str(fd.school_name),
      schoolLocalId: str(fd.schoolLocalId) || str(fd.schoolCode) || str(fd.school_local_id),
      schoolOrgPath: str(fd.schoolOrgPath) || str(fd.school_org_path),
    };
    let actionHistory: Awaited<ReturnType<typeof enrichMonitoringActionHistory>> = [];
    try {
      const rawActionHistory = await loadCaseActionHistory(str(r.case_id));
      actionHistory = await enrichMonitoringActionHistory(rawActionHistory, actorCtx);
    } catch (historyErr) {
      console.warn('case-detail actionHistory enrichment skipped:', historyErr);
    }

    const rawMajor = str(fd.major);
    const majorDisplays = await resolveMajorDisplaysByIds([rawMajor]);
    const majorDisplay = applyMajorDisplay(rawMajor, majorDisplays);

    res.json({
      ok: true,
      data: {
        instanceId: r.instance_id,
        flowKey: r.flow_key,
        status: r.status,
        currentNode: r.current_node,
        submittedAt: normalizeMonitoringInstant(r.submitted_at),
        updatedAt: normalizeMonitoringInstant(r.updated_at),
        createdAt: normalizeMonitoringInstant(r.created_at),
        trackingCode: r.tracking_code,
        issuedAt: normalizeMonitoringInstant(r.issued_at),
        caseId: r.case_id,
        itemId: r.item_id,
        formData: fd,
        periodType: r.period_type,
        locationScope: r.location_scope,
        courseRoute: r.course_route,
        summary: {
          caseTitle: fd.caseTitle ?? fd.case_title ?? fd.planTitle ?? '',
          schoolName: fd.schoolName ?? fd.school_name ?? r.case_school_name ?? '',
          schoolLocalId: fd.schoolLocalId ?? fd.schoolCode ?? fd.school_local_id ?? '',
          schoolOrgPath: fd.schoolOrgPath ?? fd.school_org_path ?? '',
          provinceName: territory?.provinceName ?? '',
          regionName: territory?.regionName ?? '',
          schoolStageTypeLabel: schoolStageTypeLabel ?? '',
          grade: fd.grade ?? '',
          major: majorDisplay,
          majorBranch: fd.majorBranch ?? '',
          planTitle: fd.planTitle ?? '',
          academicYear: fd.academicYear ?? '',
        },
        participants: {
          managerName: str(r.manager_name) || str(fd.managerName) || null,
          managerId: str(r.manager_id) || str(fd.managerId) || null,
        },
        actionHistory,
        decisions: {
          region: { decision: r.region_decision, comment: r.region_comment, decidedAt: normalizeMonitoringInstant(r.region_decided_at) },
          province: { decision: r.province_decision, comment: r.province_comment, decidedAt: normalizeMonitoringInstant(r.province_decided_at) },
          hq: { decision: r.hq_decision, comment: r.hq_comment, decidedAt: normalizeMonitoringInstant(r.hq_decided_at) },
        },
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/:instanceId/case-detail:', e);
    res.status(500).json({ ok: false, message: 'خطا در دریافت پرونده' });
  }
});

router.get('/:instanceId/flow-timeline', async (req: AuthenticatedRequest, res) => {
  try {
    const instanceId = str(req.params.instanceId);
    if (!instanceId) return res.status(400).json({ ok: false, message: 'instanceId نامعتبر است' });

    const gate = await assertInstanceInMonitoringScope(req, instanceId);
    if (!gate.ok) return res.status(gate.status).json({ ok: false, message: gate.message });

    let timeline: unknown[] = [];
    let flowKey: string | null = null;
    let flowVersion: number | null = null;
    let flowInstanceStatus: string | null = null;
    let currentNode: string | null = null;
    let currentNodeInfo: unknown = null;
    let source: 'flow_internal' | 'domain_events' | 'unavailable' = 'unavailable';

    try {
      const { ok, status, json } = await flowInternalFetch<{
        ok?: boolean;
        data?: {
          flowKey?: string;
          flowVersion?: number;
          status?: string;
          currentNode?: string;
          currentNodeInfo?: unknown;
          history?: Array<Record<string, unknown>>;
        };
      }>(`/instances/${encodeURIComponent(instanceId)}/timeline`);
      if (ok && status === 200 && json && typeof json === 'object' && (json as { ok?: boolean }).ok) {
        const d = (json as { data?: Record<string, unknown> }).data;
        if (d) {
          source = 'flow_internal';
          flowKey = str(d.flowKey);
          const fv = d.flowVersion;
          flowVersion = typeof fv === 'number' && Number.isFinite(fv) ? fv : null;
          flowInstanceStatus = str(d.status) || null;
          currentNode = str(d.currentNode) || null;
          currentNodeInfo = d.currentNodeInfo ?? null;
          timeline = Array.isArray(d.history) ? d.history : [];
        }
      }
    } catch (e) {
      console.warn('[internship monitoring] flow timeline unavailable:', e);
    }

    if (source === 'unavailable') {
      try {
        const domainEvents = await loadDomainTimelineEvents(instanceId);
        if (domainEvents.length > 0) {
          source = 'domain_events';
          timeline = domainEvents;
        }
      } catch (e) {
        console.warn('[internship monitoring] domain timeline fallback failed:', e);
      }
    }

    if (source !== 'flow_internal') {
      try {
        const permitMeta = await query<{ flow_key: string; current_node: string | null; status: string }>(
          `SELECT flow_key, current_node, status FROM internship.permit_requests WHERE instance_id = $1 LIMIT 1`,
          [instanceId],
        );
        const permitRow = permitMeta.rows?.[0];
        if (permitRow) {
          flowKey = flowKey || str(permitRow.flow_key) || null;
          currentNode = currentNode || str(permitRow.current_node) || null;
          flowInstanceStatus = flowInstanceStatus || str(permitRow.status) || null;
        } else {
          const locationMeta = await query<{ flow_key: string; current_node: string | null; status: string }>(
            `SELECT flow_key, current_node, status FROM internship.location_registrations
             WHERE flow_instance_id = $1 LIMIT 1`,
            [instanceId],
          );
          const locationRow = locationMeta.rows?.[0];
          if (locationRow) {
            flowKey = flowKey || str(locationRow.flow_key) || null;
            currentNode = currentNode || str(locationRow.current_node) || null;
            flowInstanceStatus = flowInstanceStatus || str(locationRow.status) || null;
          } else {
            const staffMeta = await query<{ flow_key: string; current_node: string | null; workflow_status: string }>(
              `SELECT flow_key, current_node, workflow_status FROM internship.course_staff_assignment_profiles
               WHERE flow_instance_id = $1 LIMIT 1`,
              [instanceId],
            );
            const staffRow = staffMeta.rows?.[0];
            if (staffRow) {
              flowKey = flowKey || str(staffRow.flow_key) || STAFF_ASSIGNMENT_FLOW_KEY;
              currentNode = currentNode || str(staffRow.current_node) || null;
              flowInstanceStatus = flowInstanceStatus || str(staffRow.workflow_status) || null;
            } else {
            const classMeta = await query<{ flow_key: string; current_node: string | null; status: string }>(
              `SELECT flow_key, current_node, status FROM internship.operational_classes
               WHERE flow_instance_id = $1 LIMIT 1`,
              [instanceId],
            );
            const classRow = classMeta.rows?.[0];
            if (classRow) {
              flowKey = flowKey || str(classRow.flow_key) || CLASSIFICATION_FLOW_KEY;
              currentNode = currentNode || str(classRow.current_node) || null;
              flowInstanceStatus = flowInstanceStatus || str(classRow.status) || null;
            }
            }
          }
        }
      } catch (e) {
        console.warn('[internship monitoring] flow metadata fallback failed:', e);
      }
    }

    let enrichedTimeline = timeline as Array<Record<string, unknown>>;
    if (source === 'flow_internal' && enrichedTimeline.length > 0) {
      enrichedTimeline = await enrichFlowHistoryTimestampsFromPg(instanceId, enrichedTimeline);
    }
    try {
      const actorCtx = await loadMonitoringCaseActorContext(instanceId);
      enrichedTimeline = await enrichMonitoringFlowHistory(enrichedTimeline, actorCtx);
    } catch (e) {
      console.warn('[internship monitoring] timeline actor enrichment failed:', e);
    }

    res.json({
      ok: true,
      data: {
        instanceId,
        source,
        flowKey,
        flowVersion,
        status: flowInstanceStatus,
        currentNode,
        currentNodeInfo,
        history: enrichedTimeline.map((ev) => ({
          ...ev,
          createdAt: normalizeFlowTimelineInstant(
            (ev as { createdAt?: unknown; created_at?: unknown }).createdAt ??
              (ev as { created_at?: unknown }).created_at,
          ),
        })),
      },
    });
  } catch (e) {
    console.error('GET /hq/monitoring/:instanceId/flow-timeline:', e);
    res.status(500).json({ ok: false, message: 'خطا در تایم‌لاین' });
  }
});

export default router;
