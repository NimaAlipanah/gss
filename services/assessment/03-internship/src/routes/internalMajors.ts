/**
 * API داخلی سرور-به-سرور برای کاتالوگ رشته (مثلاً پیش‌ثبت‌نام پایه دهم).
 * قبل از auth کاربر mount می‌شود؛ فقط با x-internal-secret.
 */
import { Router, type IRouter } from 'express';
import { asyncRoute } from '../middleware/auth.js';
import {
  listMajorsByGuidanceFieldArea,
  resolveCatalogGroupKeysForFieldArea,
} from '../lib/majorInternshipCatalogRepo.js';

const router: IRouter = Router();

function readInternalSecret(): string {
  return (
    process.env.FLOW_RUNTIME_INTERNAL_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    ''
  ).trim();
}

function requireInternalSecret(req: { headers: Record<string, unknown> }, res: {
  status: (code: number) => { json: (body: unknown) => void };
}, next: () => void): void {
  const expected = readInternalSecret();
  const got = String(
    req.headers['x-internal-secret'] ?? req.headers['x-flow-internal-secret'] ?? '',
  ).trim();
  if (!expected || got !== expected) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  next();
}

router.use(requireInternalSecret);

/**
 * GET /internal/majors/by-field-area?fieldArea=sanat|khadamat|keshavarzi|honar
 */
router.get(
  '/majors/by-field-area',
  asyncRoute(async (req, res) => {
    const fieldArea = String(req.query.fieldArea ?? '').trim().toLowerCase();
    if (!fieldArea) {
      res.status(400).json({ ok: false, message: 'پارامتر fieldArea الزامی است' });
      return;
    }
    const groupKeys = resolveCatalogGroupKeysForFieldArea(fieldArea);
    if (!groupKeys.length) {
      res.status(400).json({
        ok: false,
        message: 'fieldArea نامعتبر است؛ یکی از sanat، khadamat، keshavarzi، honar را بفرستید.',
      });
      return;
    }
    const items = await listMajorsByGuidanceFieldArea(fieldArea);
    res.json({
      ok: true,
      data: {
        fieldArea,
        groupKeys,
        items,
      },
    });
  }),
);

export default router;
