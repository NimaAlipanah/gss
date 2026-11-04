import { Router, type IRouter, type Response } from 'express';
import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import type { PermissionItem } from '../lib/workflow.js';
import { fetchOrganDetailsByPathsMap } from '../lib/baseEntityClient.js';
import {
  parseStagetypeIdFromOrganPayload,
  schoolStageTypeLabelFa,
  territoryDisplayTitle,
} from '../lib/monitoringTerritoryPresentation.js';
import { provincePathFromOrgPath, regionPathFromOrgPath } from '../lib/orgPath.js';
import {
  assertExpertTerritoryAllowed,
  loadSchoolOrgPathsForSubjects,
  resolveSchoolOrgPathForSubject,
} from '../lib/internshipExpertTerritory.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import { isInternshipAppManager } from '../lib/hqAccess.js';
import {
  buildPermitQrPayload,
  encodePermitQrPayload,
  normalizePermitNumber,
  normalizeSchoolLocalId,
  tryParsePermitQrPayload,
  verifyPermitQrPayload,
} from '../lib/permitVerification.js';
import { computeCourseRoute } from '../lib/flowRuntime.js';
import { persistDirectIssueHealForCase, isPermitBusinessIssued } from '../lib/timingDirectIssueFinalize.js';
import { fetchPersonBriefsByRandIds } from '../lib/entityContactLookup.js';

const router: IRouter = Router();
const PERMIT_VERIFY_MODULE_ID = 'permit_verification';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_WINDOW = 30;
const verifyRateBucket = new Map<string, number[]>();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function readRateBucket(key: string): number[] {
  const now = Date.now();
  const prev = verifyRateBucket.get(key) || [];
  const fresh = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  verifyRateBucket.set(key, fresh);
  return fresh;
}

function userRoleScope(req: AuthenticatedRequest): string {
  return str(req.headers['x-active-role'] || req.user?.activeRole || req.user?.role?.branch);
}

function periodLabelFa(periodType: string | null | undefined): string {
  const key = String(periodType || '').trim();
  const map: Record<string, string> = {
    summer: 'تابستان',
    during_year: 'ضمن سال',
    midyear: 'ضمن سال',
    extracurricular: 'فوق برنامه',
  };
  return map[key] || str(periodType) || '—';
}

function locationLabelFa(locationScope: string | null | undefined): string {
  const map: Record<string, string> = {
    inside_school: 'داخل هنرستان',
    outside_school: 'خارج از هنرستان',
  };
  return map[String(locationScope || '').trim()] || str(locationScope) || '—';
}

type PermitPrintApprovalStage = 'region' | 'province' | 'hq';

const PERMIT_APPROVAL_STAGE_LABELS: Record<PermitPrintApprovalStage, string> = {
  region: 'تأیید کارشناس منطقه',
  province: 'تأیید کارشناس استان',
  hq: 'تأیید نهایی ستاد',
};

const HISTORY_STAGE_TO_APPROVAL: Record<number, PermitPrintApprovalStage> = {
  1: 'region',
  2: 'province',
  3: 'hq',
};

type PermitRequestReviewRow = {
  region_decision: string | null;
  region_reviewer_user_id: string | null;
  region_decided_at: string | null;
  province_decision: string | null;
  province_reviewer_user_id: string | null;
  province_decided_at: string | null;
  hq_decision: string | null;
  hq_reviewer_user_id: string | null;
  hq_decided_at: string | null;
};

async function loadPermitPrintApprovals(
  caseId: string,
  itemId: string,
  pr: PermitRequestReviewRow | undefined,
): Promise<
  Array<{
    stage: PermitPrintApprovalStage;
    stageLabelFa: string;
    reviewerName: string;
    decidedAt: string;
  }>
> {
  type Draft = { stage: PermitPrintApprovalStage; userId: string; decidedAt: string };
  const draftByStage = new Map<PermitPrintApprovalStage, Draft>();

  const pushIfApproved = (
    stage: PermitPrintApprovalStage,
    decision: string | null | undefined,
    userId: string | null | undefined,
    decidedAt: string | null | undefined,
  ) => {
    if (str(decision).toUpperCase() !== 'APPROVE') return;
    draftByStage.set(stage, { stage, userId: str(userId), decidedAt: str(decidedAt) });
  };

  if (pr) {
    pushIfApproved('region', pr.region_decision, pr.region_reviewer_user_id, pr.region_decided_at);
    pushIfApproved('province', pr.province_decision, pr.province_reviewer_user_id, pr.province_decided_at);
    pushIfApproved('hq', pr.hq_decision, pr.hq_reviewer_user_id, pr.hq_decided_at);
  }

  const hist = await query<{ actor_id: string; stage: number | null; created_at: string }>(
    `SELECT DISTINCT ON (stage) actor_id, stage, created_at
     FROM internship.timing_permission_history
     WHERE case_id = $1
       AND item_id = $2
       AND action = 'approve'
       AND stage = ANY(ARRAY[1, 2, 3]::int[])
     ORDER BY stage, created_at DESC`,
    [caseId, itemId],
  );
  for (const row of hist.rows) {
    const stage = HISTORY_STAGE_TO_APPROVAL[Number(row.stage)];
    if (!stage) continue;
    const existing = draftByStage.get(stage);
    if (!existing) {
      draftByStage.set(stage, {
        stage,
        userId: str(row.actor_id),
        decidedAt: str(row.created_at),
      });
      continue;
    }
    if (!existing.userId) existing.userId = str(row.actor_id);
    if (!existing.decidedAt) existing.decidedAt = str(row.created_at);
  }

  const stageOrder: PermitPrintApprovalStage[] = ['region', 'province', 'hq'];
  const drafts = stageOrder.map((stage) => draftByStage.get(stage)).filter(Boolean) as Draft[];

  const personIds = [...new Set(drafts.map((d) => d.userId).filter(Boolean))];
  const briefs = personIds.length ? await fetchPersonBriefsByRandIds(personIds) : new Map();

  return drafts.map((d) => ({
    stage: d.stage,
    stageLabelFa: PERMIT_APPROVAL_STAGE_LABELS[d.stage],
    reviewerName: d.userId ? str(briefs.get(d.userId)?.displayName) || 'کاربر سامانه' : '—',
    decidedAt: d.decidedAt,
  }));
}

async function assertPermitPrintAccess(
  req: AuthenticatedRequest,
  caseId: string,
  itemId: string,
  schoolOrgPath: string,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  if (isInternshipAppManager(req)) return { ok: true };

  const userId = str(req.user?.id);
  const caseRow = await query<{ manager_id: string }>(
    `SELECT manager_id FROM internship.timing_permission_cases WHERE id = $1 LIMIT 1`,
    [caseId],
  );
  const managerId = str(caseRow.rows[0]?.manager_id);
  if (managerId && managerId === userId) {
    const view = await assertModuleViewAccess(req, 'timing_permission');
    if (view.ok) return { ok: true };
  }

  const verifyView = await assertModuleViewAccess(req, PERMIT_VERIFY_MODULE_ID);
  if (!verifyView.ok) return verifyView;

  // Fail-closed: without school org path we cannot enforce territory for non-owners.
  if (!schoolOrgPath) {
    return { ok: false, status: 403, message: 'محدوده سازمانی پرونده برای چاپ مجوز قابل تعیین نیست' };
  }

  for (const stage of ['region', 'province', 'hq'] as const) {
    const territory = assertExpertTerritoryAllowed(schoolOrgPath, stage, req);
    if (territory.ok) return { ok: true };
  }

  return { ok: false, status: 403, message: 'این پرونده در محدوده سازمانی نقش فعال شما نیست' };
}

async function resolveSchoolOrgPath(caseId: string, itemId: string, instanceId?: string): Promise<string> {
  const fromSubject = await resolveSchoolOrgPathForSubject(caseId, itemId, instanceId);
  if (fromSubject) return fromSubject;
  const pathMap = await loadSchoolOrgPathsForSubjects([{ caseId, itemId, instanceId }]);
  return pathMap.get(`${caseId}::${itemId}`) || '';
}

/** GET /permits/print-data?caseId=&itemId= */
router.get(
  '/print-data',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const caseId = str(req.query.caseId);
    const itemId = str(req.query.itemId);
    if (!caseId || !itemId) {
      return res.status(400).json({ ok: false, message: 'caseId و itemId الزامی است.' });
    }

    const caseRes = await query<{
      id: string;
      case_title: string;
      case_description: string;
      manager_id: string;
      manager_name: string;
      school: string;
      region: string;
      province: string;
      academic_year: string;
      status: string;
      school_org_path: string | null;
      items: PermissionItem[];
    }>(`SELECT id, case_title, case_description, manager_id, manager_name, school, region, province, academic_year, status, school_org_path, items
        FROM internship.timing_permission_cases WHERE id = $1 LIMIT 1`, [caseId]);
    const caseRow = caseRes.rows[0];
    if (!caseRow) return res.status(404).json({ ok: false, message: 'پرونده یافت نشد.' });

    const preItem = (caseRow.items || []).find((it) => str(it.id) === itemId);
    if (!preItem) return res.status(404).json({ ok: false, message: 'مجوز یافت نشد.' });

    const instanceId = preItem.flowInstanceId ? str(preItem.flowInstanceId) : undefined;
    const schoolOrgPath =
      (await resolveSchoolOrgPath(caseId, itemId, instanceId)) || str(caseRow.school_org_path);

    // Authorize before any heal/write so unauthorized callers cannot mutate permit state.
    const access = await assertPermitPrintAccess(req, caseId, itemId, schoolOrgPath);
    if (!access.ok) return res.status(access.status).json({ ok: false, message: access.message });

    const healed = await persistDirectIssueHealForCase(caseRow);
    const item = (healed.items || []).find((it) => str(it.id) === itemId) || preItem;

    const prRes = await query<{
      tracking_code: string | null;
      issued_at: string | null;
      status: string;
      form_data: Record<string, unknown>;
    } & PermitRequestReviewRow>(
      `SELECT tracking_code, issued_at, status, form_data,
              region_decision, region_reviewer_user_id, region_decided_at,
              province_decision, province_reviewer_user_id, province_decided_at,
              hq_decision, hq_reviewer_user_id, hq_decided_at
       FROM internship.permit_requests
       WHERE case_id = $1 AND item_id = $2
       LIMIT 1`,
      [caseId, itemId],
    );
    const pr = prRes.rows[0];
    const permitNumber = normalizePermitNumber(
      item.permitNumber || pr?.tracking_code || '',
    );
    if (!permitNumber) {
      return res.status(409).json({ ok: false, message: 'این مجوز هنوز صادر نشده است.' });
    }

    const formData = (pr?.form_data && typeof pr.form_data === 'object' ? pr.form_data : {}) as Record<
      string,
      unknown
    >;
    const schoolLocalId = normalizeSchoolLocalId(formData.schoolLocalId || '');
    let schoolStageTypeLabel: string | null = null;
    if (schoolOrgPath) {
      const organDetails = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
      schoolStageTypeLabel = schoolStageTypeLabelFa(parseStagetypeIdFromOrganPayload(organDetails[schoolOrgPath]));
    }

    const plan = (item.operationalPlan && typeof item.operationalPlan === 'object'
      ? item.operationalPlan
      : {}) as Record<string, unknown>;
    const qrPayload = buildPermitQrPayload({
      caseId,
      itemId,
      permitNumber,
      schoolLocalId,
    });

    const provincePath = schoolOrgPath ? provincePathFromOrgPath(schoolOrgPath) : null;
    const regionPath = schoolOrgPath ? regionPathFromOrgPath(schoolOrgPath) : null;
    const approvals = await loadPermitPrintApprovals(caseId, itemId, pr);

    return res.json({
      ok: true,
      data: {
        caseId,
        itemId,
        permitNumber,
        issuedAt: str(item.issuedAt || pr?.issued_at || ''),
        status: str(pr?.status || item.state || ''),
        caseTitle: str(caseRow.case_title),
        caseDescription: str(caseRow.case_description),
        managerName: str(caseRow.manager_name),
        school: str(caseRow.school || formData.school),
        province: territoryDisplayTitle(str(caseRow.province), str(caseRow.province)),
        region: territoryDisplayTitle(str(caseRow.region), str(caseRow.region)),
        provincePath,
        regionPath,
        schoolOrgPath,
        schoolLocalId,
        schoolStageTypeLabel,
        academicYear: str(caseRow.academic_year),
        periodType: str(item.periodType),
        periodTypeFa: periodLabelFa(item.periodType),
        locationScope: str(item.locationScope),
        locationScopeFa: locationLabelFa(item.locationScope),
        courseRoute: computeCourseRoute(item.periodType, item.locationScope),
        major: str(item.major),
        majorBranch: str(item.majorBranch),
        grade: str(item.grade),
        courseHours: item.courseHours ?? null,
        planTitle: str(plan.title),
        planDescription: str(plan.description),
        planStartDate: str(plan.startDate),
        planEndDate: str(plan.endDate),
        qrPayload: encodePermitQrPayload(qrPayload),
        verifyPagePath: '/internship/#/workflows/permit-verify',
        approvals,
      },
    });
  }),
);

router.post(
  '/verify',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const userId = str(req.user?.id);
    if (!userId) return res.status(401).json({ ok: false, message: 'عدم احراز هویت' });

    const viewGate = await assertModuleViewAccess(req, PERMIT_VERIFY_MODULE_ID);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const bucketKey = `${userId}|${str(req.ip)}`;
    const bucket = readRateBucket(bucketKey);
    if (bucket.length >= RATE_LIMIT_MAX_PER_WINDOW) {
      return res.status(429).json({
        ok: false,
        code: 'PERMIT_VERIFY_RATE_LIMITED',
        message: 'تعداد استعلام بیش از حد مجاز است. یک دقیقه دیگر تلاش کنید.',
      });
    }
    bucket.push(Date.now());
    verifyRateBucket.set(bucketKey, bucket);

    const body = (req.body ?? {}) as Record<string, unknown>;
    const permitNumberRaw = normalizePermitNumber(body.permitNumber || body.trackingCode);
    const qrPayloadRaw = str(body.qrPayload);
    const parsedQr = tryParsePermitQrPayload(qrPayloadRaw);
    const queryType = parsedQr ? 'scan' : 'manual';
    const effectivePermitNumber = parsedQr?.permitNumber || permitNumberRaw;

    if (!effectivePermitNumber && !(parsedQr?.caseId && parsedQr?.itemId)) {
      return res.status(400).json({ ok: false, message: 'کد مجوز یا payload QR الزامی است.' });
    }

    type PermitVerifyRow = {
      instance_id: string;
      case_id: string;
      item_id: string;
      tracking_code: string | null;
      issued_at: string | null;
      status: string;
      school: string;
      region: string;
      province: string;
      period_type: string | null;
      location_scope: string | null;
      form_data: Record<string, unknown>;
    };

    let found: PermitVerifyRow | undefined;
    if (effectivePermitNumber) {
      const prRes = await query<PermitVerifyRow>(
        `SELECT instance_id, case_id, item_id, tracking_code, issued_at, status,
                school, region, province, period_type, location_scope, form_data
         FROM internship.permit_requests
         WHERE UPPER(TRIM(tracking_code)) = $1
         LIMIT 1`,
        [effectivePermitNumber],
      );
      found = prRes.rows[0];
    }

    if (!found && parsedQr?.caseId && parsedQr?.itemId) {
      const prRes = await query<PermitVerifyRow>(
        `SELECT instance_id, case_id, item_id, tracking_code, issued_at, status,
                school, region, province, period_type, location_scope, form_data
         FROM internship.permit_requests
         WHERE case_id = $1::uuid AND item_id = $2
         LIMIT 1`,
        [parsedQr.caseId, parsedQr.itemId],
      );
      found = prRes.rows[0];
    }

    if (!found) {
      await query(
        `INSERT INTO internship.permit_verification_logs
         (verifier_user_id, verifier_role_scope, query_type, permit_number, qr_payload, result_status, meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [userId, userRoleScope(req), queryType, effectivePermitNumber, qrPayloadRaw || null, 'NOT_FOUND', '{}'],
      );
      return res.status(404).json({
        ok: false,
        code: 'PERMIT_NOT_FOUND',
        message: 'مجوزی با این کد یافت نشد.',
        data: { verificationStatus: 'NOT_FOUND' },
      });
    }

    const formData = (found.form_data || {}) as Record<string, unknown>;
    const schoolLocalId = normalizeSchoolLocalId(formData.schoolLocalId || '');
    const expectedPayload = buildPermitQrPayload({
      caseId: str(found.case_id),
      itemId: str(found.item_id),
      permitNumber: normalizePermitNumber(found.tracking_code),
      schoolLocalId,
    });

    const qrValid = parsedQr ? verifyPermitQrPayload(parsedQr) && parsedQr.sig === expectedPayload.sig : true;
    const qrMatches =
      parsedQr
        ? parsedQr.caseId === expectedPayload.caseId &&
          parsedQr.itemId === expectedPayload.itemId &&
          normalizePermitNumber(parsedQr.permitNumber) === expectedPayload.permitNumber &&
          normalizeSchoolLocalId(parsedQr.schoolLocalId) === expectedPayload.schoolLocalId
        : true;

    const isIssued = isPermitBusinessIssued(found.status);
    const resultStatus = !isIssued ? 'NOT_ISSUED' : qrValid && qrMatches ? 'VERIFIED' : 'TAMPERED';

    await query(
      `INSERT INTO internship.permit_verification_logs
       (verifier_user_id, verifier_role_scope, query_type, permit_number, qr_payload, result_status,
        resolved_instance_id, resolved_case_id, resolved_item_id, resolved_school_local_id, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
      [
        userId,
        userRoleScope(req),
        queryType,
        normalizePermitNumber(found.tracking_code),
        qrPayloadRaw || null,
        resultStatus,
        found.instance_id,
        found.case_id,
        found.item_id,
        schoolLocalId || null,
        JSON.stringify({ qrValid, qrMatches, isIssued }),
      ],
    );

    return res.json({
      ok: true,
      data: {
        verificationStatus: resultStatus,
        permit: {
          permitNumber: found.tracking_code,
          caseId: found.case_id,
          itemId: found.item_id,
          instanceId: found.instance_id,
          status: found.status,
          school: found.school,
          province: found.province,
          region: found.region,
          periodType: found.period_type,
          periodTypeFa: periodLabelFa(found.period_type),
          locationScope: found.location_scope,
          locationScopeFa: locationLabelFa(found.location_scope),
          issuedAt: found.issued_at,
          schoolLocalId: schoolLocalId || null,
          planTitle: str(formData.caseTitle || formData.planTitle),
          grade: str(formData.grade),
          major: str(formData.major),
        },
      },
    });
  }),
);

router.get(
  '/verify/history',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const userId = str(req.user?.id);
    if (!userId) return res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    const viewGate = await assertModuleViewAccess(req, PERMIT_VERIFY_MODULE_ID);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const rows = await query<{
      id: string;
      query_type: string;
      permit_number: string | null;
      result_status: string;
      resolved_case_id: string | null;
      resolved_item_id: string | null;
      created_at: string;
      permit_status: string | null;
      school: string | null;
    }>(
      `SELECT l.id, l.query_type, l.permit_number, l.result_status, l.resolved_case_id, l.resolved_item_id,
              l.created_at, pr.status AS permit_status, pr.school
       FROM internship.permit_verification_logs l
       LEFT JOIN internship.permit_requests pr
         ON pr.case_id = l.resolved_case_id AND pr.item_id = l.resolved_item_id
       WHERE l.verifier_user_id = $1
       ORDER BY l.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    return res.json({ ok: true, data: { items: rows.rows, meta: { limit, offset, count: rows.rows.length } } });
  }),
);

export default router;
