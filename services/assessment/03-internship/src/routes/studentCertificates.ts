import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { assertModuleViewAccess } from '../lib/internshipModuleAccess.js';
import { activeSchoolOrgPath } from '../lib/schoolRoster.js';
import {
  confirmCertificatePrint,
  getCertificatePrintData,
  issueAllEligibleCertificates,
  issueStudentCertificate,
  listCertificateClassesForManager,
  listCertificateStudentsForClass,
  listMyCertificates,
  rethrowCertificateError,
  StudentCertificateError,
} from '../lib/studentCertificateService.js';
import { certificateRowToApi } from '../lib/studentCertificateRepo.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function handleError(res: Response, err: unknown) {
  if (err instanceof StudentCertificateError) {
    return res.status(err.status).json({ ok: false, message: err.message, code: err.code });
  }
  throw err;
}

router.get(
  '/me',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'student_certificate');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    try {
      const data = await listMyCertificates(req);
      return res.json({ ok: true, data });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

router.get(
  '/classes',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const viewGate = await assertModuleViewAccess(req, 'certificate_issue');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    const schoolOrgPath = activeSchoolOrgPath(req);
    if (!schoolOrgPath) {
      return res.status(403).json({ ok: false, message: 'مسیر سازمانی مدرسه یافت نشد.' });
    }
    try {
      const classes = await listCertificateClassesForManager(req, schoolOrgPath);
      return res.json({ ok: true, data: { classes } });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

router.get(
  '/classes/:classId/students',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    const viewGate = await assertModuleViewAccess(req, 'certificate_issue');
    if (!viewGate.ok) {
      return res.status(viewGate.status).json({ ok: false, message: viewGate.message });
    }
    try {
      const students = await listCertificateStudentsForClass(req, classId);
      return res.json({ ok: true, data: { students } });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

router.post(
  '/classes/:classId/students/:studentUserId/issue',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    const studentUserId = str(req.params.studentUserId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    if (!studentUserId) {
      return res.status(400).json({ ok: false, message: 'شناسه هنرجو الزامی است.' });
    }
    try {
      const row = await issueStudentCertificate({
        req,
        operationalClassId: classId,
        studentUserId,
      });
      return res.json({ ok: true, data: { certificate: certificateRowToApi(row) } });
    } catch (err) {
      rethrowCertificateError(err);
      return handleError(res, err);
    }
  }),
);

router.post(
  '/classes/:classId/issue-all',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const classId = str(req.params.classId);
    if (!isUuid(classId)) {
      return res.status(400).json({ ok: false, message: 'شناسه کلاس نامعتبر است.' });
    }
    try {
      const result = await issueAllEligibleCertificates({ req, operationalClassId: classId });
      return res.json({
        ok: true,
        data: {
          issued: result.issued.map(certificateRowToApi),
          skipped: result.skipped,
        },
      });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

router.get(
  '/:certificateId/print-data',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const certificateId = str(req.params.certificateId);
    if (!isUuid(certificateId)) {
      return res.status(400).json({ ok: false, message: 'شناسه گواهی نامعتبر است.' });
    }
    try {
      const data = await getCertificatePrintData(req, certificateId);
      return res.json({ ok: true, data });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

/** قبل از چاپ — بازخوانی authoritative از سرور (ضد دستکاری DOM) */
router.post(
  '/:certificateId/confirm-print',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const certificateId = str(req.params.certificateId);
    if (!isUuid(certificateId)) {
      return res.status(400).json({ ok: false, message: 'شناسه گواهی نامعتبر است.' });
    }
    try {
      const data = await confirmCertificatePrint(req, certificateId);
      return res.json({ ok: true, data });
    } catch (err) {
      return handleError(res, err);
    }
  }),
);

export default router;
