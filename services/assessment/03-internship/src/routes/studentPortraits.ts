import { Router, type IRouter, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  buildSidaStudentPhotoUrl,
  isLikelyRealSidaStudentPhoto,
} from '../lib/sidaStudentPhotoUrl.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** پروکسی عکس پرسنلی سیدا — مرورگر مستقیم به CDN دسترسی ندارد */
router.get(
  '/sida',
  asyncRoute(async (req: AuthenticatedRequest, res: Response) => {
    const schoolLocalId = str(req.query.schoolLocalId ?? req.query.schoolId);
    const nationalCode = str(req.query.nationalCode ?? req.query.nationalId);
    const upstream = buildSidaStudentPhotoUrl(schoolLocalId, nationalCode);
    if (!upstream) {
      return res.status(400).json({ ok: false, message: 'کد مدرسه یا کد ملی نامعتبر است.' });
    }

    let upstreamRes: globalThis.Response;
    try {
      upstreamRes = await fetch(upstream, {
        signal: AbortSignal.timeout(20_000),
        headers: { Accept: 'image/*' },
      });
    } catch {
      return res.status(502).json({ ok: false, message: 'دریافت عکس از سیدا ناموفق بود.' });
    }

    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status === 404 ? 404 : 502).json({
        ok: false,
        message: 'عکس دانش‌آموز در سیدا یافت نشد.',
      });
    }

    const contentType = upstreamRes.headers.get('content-type') || 'image/jpeg';
    const body = Buffer.from(await upstreamRes.arrayBuffer());
    // placeholder خالی سیدا را عکس واقعی حساب نکن → فرانت تمپلت خالی نشان می‌دهد
    if (!isLikelyRealSidaStudentPhoto(body, contentType)) {
      return res.status(404).json({
        ok: false,
        message: 'عکس دانش‌آموز در سیدا یافت نشد.',
      });
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(body);
  }),
);

export default router;
