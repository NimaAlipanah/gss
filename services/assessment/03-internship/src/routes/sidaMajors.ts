import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  getMajorLabelsByIds,
  getMajorRecordsByIds,
  listMajorsByGuidanceFieldArea,
  resolveCatalogGroupKeysForFieldArea,
} from '../lib/majorInternshipCatalogRepo.js';

const router: IRouter = Router();

function parseIdsParam(raw: unknown): string[] {
  const s = String(raw ?? '').trim();
  if (!s) return [];
  return [...new Set(s.split(/[,،\s]+/).map((x) => x.trim()).filter(Boolean))];
}

/**
 * GET /majors/labels?ids=35091,35101
 * برچسب فارسی رشته‌ها از internship.major_internship_catalog
 */
router.get(
  '/labels',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const ids = parseIdsParam(req.query.ids);
    if (!ids.length) {
      res.status(400).json({ ok: false, message: 'پارامتر ids الزامی است' });
      return;
    }
    if (ids.length > 500) {
      res.status(400).json({ ok: false, message: 'حداکثر ۵۰۰ شناسه در هر درخواست' });
      return;
    }
    const labels = await getMajorLabelsByIds(ids);
    res.json({ ok: true, data: labels });
  }),
);

/**
 * GET /majors/by-ids?ids=35091 — متادیتای کامل (اختیاری برای UI پیشرفته)
 */
router.get(
  '/by-ids',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const ids = parseIdsParam(req.query.ids);
    if (!ids.length) {
      res.status(400).json({ ok: false, message: 'پارامتر ids الزامی است' });
      return;
    }
    if (ids.length > 200) {
      res.status(400).json({ ok: false, message: 'حداکثر ۲۰۰ شناسه در هر درخواست' });
      return;
    }
    const records = await getMajorRecordsByIds(ids);
    res.json({ ok: true, data: records });
  }),
);

/**
 * GET /majors/by-field-area?fieldArea=sanat|khadamat|keshavarzi|honar
 * فهرست رشته‌های جزئی برای کومبوی هدایت پایه دهم (پیش‌ثبت‌نام)
 */
router.get(
  '/by-field-area',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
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
