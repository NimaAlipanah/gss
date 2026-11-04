import { Router, Request, Response } from 'express';
import { GatewayApi } from '../models';
import { Op } from 'sequelize';

const router = Router();
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*'];
const PATH_MAX_LEN = 512;

function parseQueryInt(value: unknown, defaultValue: number): number {
  if (value === undefined || value === null) return defaultValue;
  const n = parseInt(String(value), 10);
  return Number.isNaN(n) ? defaultValue : Math.max(0, n);
}

/**
 * GET /gateway-apis — لیست APIهای ثبت‌شده در گیت‌وی با فیلتر و صفحه‌بندی
 * Query: path (اختیاری), method (اختیاری), is_enabled (اختیاری), limit, offset
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const pathFilter = typeof req.query.path === 'string' ? req.query.path.trim() : undefined;
    const method = typeof req.query.method === 'string' ? req.query.method.toUpperCase() : undefined;
    const isEnabled = req.query.is_enabled;
    let isEnabledFilter: boolean | undefined;
    if (isEnabled === 'true') isEnabledFilter = true;
    if (isEnabled === 'false') isEnabledFilter = false;
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where: Record<string, unknown> = {};
    if (pathFilter) where.path = { [Op.iLike]: `%${pathFilter}%` };
    if (method && method !== '*') where.method = { [Op.or]: [method, '*'] };
    if (isEnabledFilter !== undefined) where.is_enabled = isEnabledFilter;

    const { rows, count } = await GatewayApi.findAndCountAll({
      where,
      limit,
      offset,
      order: [['path', 'ASC'], ['method', 'ASC']],
    });

    res.json({
      data: rows.map((r) => ({
        id: r.id,
        path: r.path,
        method: r.method,
        is_enabled: r.is_enabled,
        first_seen_at: r.first_seen_at,
        last_seen_at: r.last_seen_at,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List gateway APIs error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست APIها.' });
  }
});

/**
 * GET /gateway-apis/:id — جزئیات یک API
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const api = await GatewayApi.findByPk(id);
    if (!api) {
      res.status(404).json({ error: 'Not Found', message: 'API یافت نشد.' });
      return;
    }
    res.json({
      id: api.id,
      path: api.path,
      method: api.method,
      is_enabled: api.is_enabled,
      first_seen_at: api.first_seen_at,
      last_seen_at: api.last_seen_at,
      created_at: api.created_at,
      updated_at: api.updated_at,
    });
  } catch (err) {
    console.error('Get gateway API error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت API.' });
  }
});

/**
 * PATCH /gateway-apis/:id — به‌روزرسانی (مثلاً فعال/غیرفعال کردن)
 * Body: { is_enabled?, path?, method? }
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const api = await GatewayApi.findByPk(id);
    if (!api) {
      res.status(404).json({ error: 'Not Found', message: 'API یافت نشد.' });
      return;
    }

    if (req.body.is_enabled !== undefined) {
      api.is_enabled = Boolean(req.body.is_enabled);
    }
    if (req.body.path !== undefined) {
      const path = typeof req.body.path === 'string' ? req.body.path.trim() : '';
      if (!path || path.length > PATH_MAX_LEN) {
        res.status(400).json({ error: 'Bad Request', message: 'path نامعتبر یا طولانی است.' });
        return;
      }
      api.path = path;
    }
    if (req.body.method !== undefined) {
      const method = typeof req.body.method === 'string' ? req.body.method.trim().toUpperCase() : api.method;
      if (method && !ALLOWED_METHODS.includes(method)) {
        res.status(400).json({ error: 'Bad Request', message: `method باید یکی از: ${ALLOWED_METHODS.join(', ')}` });
        return;
      }
      if (method) api.method = method;
    }

    await api.save();

    res.json({
      id: api.id,
      path: api.path,
      method: api.method,
      is_enabled: api.is_enabled,
      first_seen_at: api.first_seen_at,
      last_seen_at: api.last_seen_at,
      created_at: api.created_at,
      updated_at: api.updated_at,
    });
  } catch (err) {
    console.error('Update gateway API error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در به‌روزرسانی API.' });
  }
});

/**
 * DELETE /gateway-apis/:id — حذف از لیست (اختیاری؛ بعد از حذف با اولین فراخوانی دوباره اضافه می‌شود)
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const api = await GatewayApi.findByPk(id);
    if (!api) {
      res.status(404).json({ error: 'Not Found', message: 'API یافت نشد.' });
      return;
    }
    await api.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete gateway API error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در حذف API.' });
  }
});

export default router;
