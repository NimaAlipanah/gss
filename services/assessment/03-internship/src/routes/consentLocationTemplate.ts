/**
 * ذخیره/حذف فرم مرجع رضایت‌نامه — مسیر ریشهٔ internship (نه زیر /config)
 * تا از قوانین محدود Gateway روی prefix /api/v1/internship/config عبور کند.
 * GET خواندن همچنان از /config/consent-location-template است.
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { requireConsentLocationTemplateWrite } from '../lib/consentLocationTemplateAccess.js';
import {
  deleteConsentLocationTemplateFromDb,
  parseConsentLocationTemplatePayload,
  saveConsentLocationTemplateToDb,
} from '../lib/internshipConsentLocationTemplate.js';

const router: IRouter = Router();

function writeGate(req: import('express').Request, res: import('express').Response, next: () => void): void {
  requireConsentLocationTemplateWrite(req as AuthenticatedRequest, res, next);
}

router.put('/', writeGate, asyncRoute(saveHandler));
router.post('/', writeGate, asyncRoute(saveHandler));
router.delete('/', writeGate, asyncRoute(deleteHandler));
router.post('/delete', writeGate, asyncRoute(deleteHandler));

async function saveHandler(req: AuthenticatedRequest, res: import('express').Response) {
  try {
    const parsed = parseConsentLocationTemplatePayload(req.body?.data ?? req.body, req.user?.id);
    if (!parsed) {
      return res.status(400).json({ ok: false, message: 'اطلاعات فرم مرجع نامعتبر است.' });
    }
    await saveConsentLocationTemplateToDb(parsed);
    return res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT/POST /consent-location-template:', e);
    return res.status(400).json({
      ok: false,
      message: e instanceof Error ? e.message : 'خطا در ذخیره فرم مرجع',
    });
  }
}

async function deleteHandler(_req: AuthenticatedRequest, res: import('express').Response) {
  try {
    await deleteConsentLocationTemplateFromDb();
    return res.json({ ok: true, data: null });
  } catch (e) {
    console.error('DELETE /consent-location-template:', e);
    return res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در حذف فرم مرجع' });
  }
}

export default router;
