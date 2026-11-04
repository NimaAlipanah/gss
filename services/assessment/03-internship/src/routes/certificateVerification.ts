import { Router, type IRouter, type Response } from 'express';
import { query } from '../db/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import {
  buildCertificateQrPayload,
  buildOpenBadgeAssertionUrl,
  normalizeCertificateNumber,
  resolvePublicOrigin,
  tryParseCertificateQrPayload,
  tryParseOpenBadgeAssertionRef,
  verifyCertificateQrPayload,
  verifyOpenBadgeAssertionSig,
} from '../lib/certificateVerification.js';
import { findCertificateById, findCertificateByNumber } from '../lib/studentCertificateRepo.js';
import { getCertificatePrintData } from '../lib/studentCertificateService.js';
import { resolveSchoolLocalId } from '../lib/studentCertificateProfileLookup.js';
import { openBadgeConfirmationFa } from '../lib/openBadgeCertificate.js';

const router: IRouter = Router();
const VERIFY_MODULE_IDS = ['permit_verification', 'certificate_issue'] as const;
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

async function assertCertificateVerifyView(
  req: AuthenticatedRequest,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  for (const moduleId of VERIFY_MODULE_IDS) {
    const gate = await assertModuleViewAccess(req, moduleId);
    if (gate.ok) return { ok: true };
  }
  const fallback = await assertModuleViewAccess(req, 'permit_verification');
  if (!fallback.ok) {
    return { ok: false, status: fallback.status, message: fallback.message };
  }
  return { ok: true };
}

router.post(
  '/verify',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const userId = str(req.user?.id);
    if (!userId) return res.status(401).json({ ok: false, message: 'عدم احراز هویت' });

    const viewGate = await assertCertificateVerifyView(req);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const bucketKey = `${userId}|${str(req.ip)}`;
    const bucket = readRateBucket(bucketKey);
    if (bucket.length >= RATE_LIMIT_MAX_PER_WINDOW) {
      return res.status(429).json({
        ok: false,
        code: 'CERTIFICATE_VERIFY_RATE_LIMITED',
        message: 'تعداد استعلام بیش از حد مجاز است. یک دقیقه دیگر تلاش کنید.',
      });
    }
    bucket.push(Date.now());
    verifyRateBucket.set(bucketKey, bucket);

    const body = (req.body ?? {}) as Record<string, unknown>;
    const certNumberRaw = normalizeCertificateNumber(body.certificateNumber || body.trackingCode);
    const qrPayloadRaw = str(body.qrPayload);
    const openBadgeRef = tryParseOpenBadgeAssertionRef(qrPayloadRaw);
    const parsedQr = openBadgeRef ? null : tryParseCertificateQrPayload(qrPayloadRaw);
    const queryType = openBadgeRef || parsedQr ? 'scan' : 'manual';
    const effectiveNumber = parsedQr?.certificateNumber || certNumberRaw;
    const effectiveCertId = openBadgeRef?.certificateId || parsedQr?.certificateId || '';

    if (!effectiveNumber && !effectiveCertId) {
      return res.status(400).json({ ok: false, message: 'شماره گواهی یا محتوای QR الزامی است.' });
    }

    const found =
      (effectiveCertId ? await findCertificateById(effectiveCertId) : null) ||
      (effectiveNumber ? await findCertificateByNumber(effectiveNumber) : null);

    if (!found || found.status !== 'issued') {
      await query(
        `INSERT INTO internship.certificate_verification_logs
           (verifier_user_id, verifier_role_scope, query_type, certificate_number, qr_payload, result_status, meta)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          userId,
          userRoleScope(req),
          queryType,
          effectiveNumber || null,
          qrPayloadRaw || null,
          'NOT_FOUND',
          JSON.stringify({ documentType: 'internship_certificate' }),
        ],
      );
      return res.status(404).json({
        ok: false,
        message: 'گواهی با این مشخصات یافت نشد.',
        data: { verificationStatus: 'NOT_FOUND', documentType: 'internship_certificate' },
      });
    }

    const schoolLocalId = await resolveSchoolLocalId(req, found.school_org_path);
    const expectedPayload = buildCertificateQrPayload({
      certificateId: found.id,
      certificateNumber: found.certificate_number,
      studentUserId: found.student_user_id,
      schoolLocalId,
    });

    let qrValid = true;
    let qrMatches = true;
    if (openBadgeRef) {
      qrValid = verifyOpenBadgeAssertionSig(openBadgeRef.certificateId, openBadgeRef.sig);
      qrMatches = qrValid && openBadgeRef.certificateId === found.id;
    } else if (parsedQr) {
      qrValid = verifyCertificateQrPayload(parsedQr);
      qrMatches =
        qrValid &&
        normalizeCertificateNumber(parsedQr.certificateNumber) === found.certificate_number &&
        (!parsedQr.certificateId || parsedQr.certificateId === found.id);
    }

    const printData = await getCertificatePrintData(req, found.id);

    await query(
      `INSERT INTO internship.certificate_verification_logs
         (verifier_user_id, verifier_role_scope, query_type, certificate_number, qr_payload,
          result_status, resolved_certificate_id, resolved_student_user_id, resolved_operational_class_id, meta)
       VALUES ($1, $2, $3, $4, $5, $6, $7::uuid, $8, $9::uuid, $10::jsonb)`,
      [
        userId,
        userRoleScope(req),
        queryType,
        found.certificate_number,
        qrPayloadRaw || null,
        qrValid && qrMatches ? 'VALID' : 'MISMATCH',
        found.id,
        found.student_user_id,
        found.operational_class_id,
        JSON.stringify({ qrValid, qrMatches, documentType: 'internship_certificate' }),
      ],
    );

    return res.json({
      ok: true,
      data: {
        verificationStatus: qrValid && qrMatches ? 'VALID' : 'MISMATCH',
        documentType: 'internship_certificate',
        certificate: {
          id: found.id,
          certificateNumber: found.certificate_number,
          issuedAt: found.issued_at,
          studentUserId: found.student_user_id,
        },
        printSummary: {
          studentName: printData.studentName,
          nationalId: printData.nationalId,
          school: printData.school,
          region: printData.region,
          province: printData.province,
          finalScore: printData.finalScore,
          passStatusFa: printData.passStatusFa,
        },
        qrValid,
        qrMatches,
        assertionUrl: buildOpenBadgeAssertionUrl({
          origin: resolvePublicOrigin(req),
          certificateId: found.id,
        }),
        confirmationFa:
          qrValid && qrMatches
            ? openBadgeConfirmationFa(printData.studentName)
            : 'این گواهینامه مورد تأیید نیست.',
      },
    });
  }),
);

router.get(
  '/verify/history',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const userId = str(req.user?.id);
    if (!userId) return res.status(401).json({ ok: false, message: 'عدم احراز هویت' });
    const viewGate = await assertCertificateVerifyView(req);
    if (!viewGate.ok) return res.status(viewGate.status).json({ ok: false, message: viewGate.message });

    const limit = Math.min(50, Math.max(1, parseInt(str(req.query.limit) || '20', 10) || 20));
    const r = await query<{
      id: string;
      query_type: string;
      certificate_number: string | null;
      result_status: string;
      created_at: string;
    }>(
      `SELECT id::text, query_type, certificate_number, result_status, created_at
       FROM internship.certificate_verification_logs
       WHERE verifier_user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit],
    );

    return res.json({
      ok: true,
      data: {
        items: r.rows.map((row) => ({
          id: row.id,
          queryType: row.query_type,
          certificateNumber: row.certificate_number,
          resultStatus: row.result_status,
          createdAt: row.created_at,
          documentType: 'internship_certificate',
        })),
      },
    });
  }),
);

export default router;
