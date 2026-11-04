import { Router, type IRouter, type Response } from 'express';
import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import { findById, type LocationRegistrationRow } from '../lib/locationRegistrationsRepo.js';
import {
  buildLocationQrPayload,
  isLegacyUnsignedLocationQr,
  normalizeApprovalCode,
  normalizeSchoolLocalId,
  tryParseLocationQrPayload,
  verifyLocationQrPayload,
} from '../lib/locationVerification.js';
import {
  locationApprovalModeFa,
  locationOrgTypeFa,
  resolveLocationManagerName,
  resolveLocationOrgAddressForDisplay,
} from '../lib/locationApprovalPresentation.js';

const router: IRouter = Router();
const VERIFY_MODULE_IDS = ['permit_verification', 'location_review'] as const;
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

async function assertLocationVerifyView(
  req: AuthenticatedRequest,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  for (const moduleId of VERIFY_MODULE_IDS) {
    const gate = await assertModuleViewAccess(req, moduleId);
    if (gate.ok) return { ok: true };
  }
  const fallback = await assertModuleViewAccess(req, VERIFY_MODULE_IDS[0]);
  if (!fallback.ok) {
    return { ok: false, status: fallback.status, message: fallback.message };
  }
  return { ok: true };
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

function approvalCodeFromRow(row: LocationRegistrationRow): string {
  return (
    fdStr(row, 'approvalCode') ||
    normalizeApprovalCode(row.tracking_code) ||
    `LOC-${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`
  );
}

function schoolLocalIdFromRow(row: LocationRegistrationRow): string {
  return normalizeSchoolLocalId(fdStr(row, 'schoolLocalId'));
}

const STATUS_FA: Record<string, string> = {
  approved: 'تایید شده',
  submitted: 'ارسال شده',
  draft: 'پیش‌نویس',
  returned: 'بازگشت برای اصلاح',
  rejected: 'رد شده',
};

async function findLocationForVerification(
  registrationId: string,
  approvalCode: string,
): Promise<LocationRegistrationRow | null> {
  if (registrationId) {
    const byId = await findById(registrationId);
    if (byId) return byId;
  }
  if (!approvalCode) return null;

  const res = await query<LocationRegistrationRow>(
    `SELECT *
     FROM internship.location_registrations
     WHERE tracking_code = $1
        OR form_data->>'approvalCode' = $1
        OR id::text = $1
     LIMIT 1`,
    [approvalCode],
  );
  if (res.rows[0]) return res.rows[0];

  const suffixMatch = /^LOC-\d+-([A-F0-9]{8})$/i.exec(approvalCode);
  if (suffixMatch) {
    const suffix = suffixMatch[1].toLowerCase();
    const bySuffix = await query<LocationRegistrationRow>(
      `SELECT *
       FROM internship.location_registrations
       WHERE LOWER(REPLACE(id::text, '-', '')) LIKE $1
       LIMIT 1`,
      [`${suffix}%`],
    );
    if (bySuffix.rows[0]) return bySuffix.rows[0];
  }

  const fil = await query<{ registration_id: string }>(
    `SELECT registration_id
     FROM internship.finalized_internship_locations
     WHERE approval_code = $1
     LIMIT 1`,
    [approvalCode],
  );
  const filId = str(fil.rows[0]?.registration_id);
  if (filId) return findById(filId);
  return null;
}

router.post(
  '/verify',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const userId = str(req.user?.id);
    if (!userId) return res.status(401).json({ ok: false, message: 'عدم احراز هویت' });

    const viewGate = await assertLocationVerifyView(req);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const bucketKey = `${userId}|${str(req.ip)}`;
    const bucket = readRateBucket(bucketKey);
    if (bucket.length >= RATE_LIMIT_MAX_PER_WINDOW) {
      return res.status(429).json({
        ok: false,
        code: 'LOCATION_RECEIPT_VERIFY_RATE_LIMITED',
        message: 'تعداد استعلام بیش از حد مجاز است. یک دقیقه دیگر تلاش کنید.',
      });
    }
    bucket.push(Date.now());
    verifyRateBucket.set(bucketKey, bucket);

    const body = (req.body ?? {}) as Record<string, unknown>;
    const approvalCodeRaw = normalizeApprovalCode(body.approvalCode || body.trackingCode || body.permitNumber);
    const qrPayloadRaw = str(body.qrPayload);
    const parsedQr = tryParseLocationQrPayload(qrPayloadRaw);
    const queryType = parsedQr ? 'scan' : 'manual';
    const effectiveRegistrationId = str(parsedQr?.registrationId);
    const effectiveApprovalCode = parsedQr?.approvalCode || approvalCodeRaw;

    if (!effectiveRegistrationId && !effectiveApprovalCode) {
      return res.status(400).json({ ok: false, message: 'کد تایید یا محتوای QR الزامی است.' });
    }

    const found = await findLocationForVerification(effectiveRegistrationId, effectiveApprovalCode);

    if (!found) {
      await query(
        `INSERT INTO internship.location_verification_logs
         (verifier_user_id, verifier_role_scope, query_type, approval_code, qr_payload, result_status, meta)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [
          userId,
          userRoleScope(req),
          queryType,
          effectiveApprovalCode || null,
          qrPayloadRaw || null,
          'NOT_FOUND',
          '{}',
        ],
      );
      return res.status(404).json({
        ok: false,
        code: 'LOCATION_RECEIPT_NOT_FOUND',
        message: 'رسیدی با این کد یافت نشد.',
        data: { verificationStatus: 'NOT_FOUND', documentType: 'location_receipt' },
      });
    }

    const rowApprovalCode = approvalCodeFromRow(found);
    const schoolLocalId = schoolLocalIdFromRow(found);
    const expectedPayload = buildLocationQrPayload({
      registrationId: found.id,
      approvalCode: rowApprovalCode,
      schoolLocalId,
    });

    const isApproved = String(found.status || '').trim() === 'approved';
    let qrValid = true;
    let qrMatches = true;

    if (parsedQr) {
      const legacyUnsigned = isLegacyUnsignedLocationQr(parsedQr);
      if (legacyUnsigned) {
        qrMatches =
          (!parsedQr.registrationId || parsedQr.registrationId === found.id) &&
          (!parsedQr.approvalCode || normalizeApprovalCode(parsedQr.approvalCode) === rowApprovalCode);
        qrValid = qrMatches;
      } else {
        qrValid = verifyLocationQrPayload(parsedQr) && parsedQr.sig === expectedPayload.sig;
        qrMatches =
          parsedQr.registrationId === expectedPayload.registrationId &&
          normalizeApprovalCode(parsedQr.approvalCode) === expectedPayload.approvalCode &&
          normalizeSchoolLocalId(parsedQr.schoolLocalId) === expectedPayload.schoolLocalId;
      }
    }

    const resultStatus = !isApproved ? 'NOT_APPROVED' : qrValid && qrMatches ? 'VERIFIED' : 'TAMPERED';

    await query(
      `INSERT INTO internship.location_verification_logs
       (verifier_user_id, verifier_role_scope, query_type, approval_code, qr_payload, result_status,
        resolved_registration_id, resolved_school_local_id, meta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
      [
        userId,
        userRoleScope(req),
        queryType,
        rowApprovalCode,
        qrPayloadRaw || null,
        resultStatus,
        found.id,
        schoolLocalId || null,
        JSON.stringify({ qrValid, qrMatches, isApproved }),
      ],
    );

    const supervisorName = [fdStr(found, 'supervisorFirstName'), fdStr(found, 'supervisorLastName')]
      .filter(Boolean)
      .join(' ');
    const orgAddress = await resolveLocationOrgAddressForDisplay(found, { req });
    const managerName = (await resolveLocationManagerName(found)) || '—';

    return res.json({
      ok: true,
      data: {
        verificationStatus: resultStatus,
        documentType: 'location_receipt',
        locationReceipt: {
          registrationId: found.id,
          approvalCode: rowApprovalCode,
          status: found.status,
          statusFa: STATUS_FA[found.status] || found.status,
          studentName: found.student_name,
          nationalId: fdStr(found, 'nationalId') || fdStr(found, 'natCode'),
          school: found.school,
          province: found.province,
          region: found.region,
          schoolLocalId: schoolLocalId || null,
          orgName: found.org_name || fdStr(found, 'orgName'),
          orgTypeFa: locationOrgTypeFa(found),
          approvalModeFa: locationApprovalModeFa(found),
          orgAddress,
          activityField: fdStr(found, 'activityField'),
          supervisorName: supervisorName || '—',
          managerName,
          managerDecisionAt: found.manager_decision_at,
          grade: fdStr(found, 'grade'),
          major: fdStr(found, 'major'),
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
    const viewGate = await assertLocationVerifyView(req);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const rows = await query<{
      id: string;
      query_type: string;
      approval_code: string | null;
      result_status: string;
      resolved_registration_id: string | null;
      created_at: string;
      location_status: string | null;
      school: string | null;
      student_name: string | null;
    }>(
      `SELECT l.id, l.query_type, l.approval_code, l.result_status, l.resolved_registration_id,
              l.created_at, lr.status AS location_status, lr.school, lr.student_name
       FROM internship.location_verification_logs l
       LEFT JOIN internship.location_registrations lr ON lr.id = l.resolved_registration_id
       WHERE l.verifier_user_id = $1
       ORDER BY l.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    return res.json({ ok: true, data: { items: rows.rows, meta: { limit, offset, count: rows.rows.length } } });
  }),
);

export default router;
