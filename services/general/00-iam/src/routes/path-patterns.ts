import { Router, Request, Response } from 'express';
import { sequelize } from '../config/database';
import { GatewayPathPattern } from '../models';
import { Op } from 'sequelize';

const router = Router();
const PREFIX_MAX_LEN = 512;
const PARAM_NAME_MAX_LEN = 64;

function parseQueryInt(value: unknown, defaultValue: number): number {
  if (value === undefined || value === null) return defaultValue;
  const n = parseInt(String(value), 10);
  return Number.isNaN(n) ? defaultValue : Math.max(0, n);
}

/**
 * GET /path-patterns — لیست الگوهای مسیر با فیلتر و صفحه‌بندی
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const prefixFilter = typeof req.query.prefix === 'string' ? req.query.prefix.trim() : undefined;
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where: Record<string, unknown> = {};
    if (prefixFilter) where.prefix = { [Op.iLike]: `%${prefixFilter}%` };

    const { rows, count } = await GatewayPathPattern.findAndCountAll({
      where,
      limit,
      offset,
      order: [
        [sequelize.literal('LENGTH(prefix)'), 'DESC'],
        ['sort_order', 'ASC'],
        ['id', 'ASC'],
      ],
    });

    res.json({
      data: rows.map((r) => ({
        id: r.id,
        prefix: r.prefix,
        param_name: r.param_name,
        sort_order: r.sort_order,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List path patterns error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست الگوها.' });
  }
});

/**
 * GET /path-patterns/:id — جزئیات یک الگو
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const row = await GatewayPathPattern.findByPk(id);
    if (!row) {
      res.status(404).json({ error: 'Not Found', message: 'الگو یافت نشد.' });
      return;
    }
    res.json({
      id: row.id,
      prefix: row.prefix,
      param_name: row.param_name,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Get path pattern error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت الگو.' });
  }
});

/**
 * POST /path-patterns — ایجاد الگوی جدید
 * Body: { prefix, param_name, sort_order? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    let prefix = typeof req.body.prefix === 'string' ? req.body.prefix.trim() : '';
    if (!prefix.endsWith('/')) prefix += '/';
    const param_name = typeof req.body.param_name === 'string' ? req.body.param_name.trim() : '';
    const sort_order = typeof req.body.sort_order === 'number' ? req.body.sort_order : null;

    if (!prefix || prefix.length > PREFIX_MAX_LEN) {
      res.status(400).json({ error: 'Bad Request', message: 'prefix الزامی و حداکثر ' + PREFIX_MAX_LEN + ' کاراکتر.' });
      return;
    }
    if (!param_name || param_name.length > PARAM_NAME_MAX_LEN) {
      res.status(400).json({ error: 'Bad Request', message: 'param_name الزامی و حداکثر ' + PARAM_NAME_MAX_LEN + ' کاراکتر.' });
      return;
    }

    const existing = await GatewayPathPattern.findOne({ where: { prefix } });
    if (existing) {
      res.status(400).json({ error: 'Bad Request', message: 'این پیشوند قبلاً ثبت شده است.' });
      return;
    }

    const row = await GatewayPathPattern.create({ prefix, param_name, sort_order });
    res.status(201).json({
      id: row.id,
      prefix: row.prefix,
      param_name: row.param_name,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Create path pattern error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ایجاد الگو.' });
  }
});

/**
 * PATCH /path-patterns/:id — به‌روزرسانی
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const row = await GatewayPathPattern.findByPk(id);
    if (!row) {
      res.status(404).json({ error: 'Not Found', message: 'الگو یافت نشد.' });
      return;
    }

    if (req.body.prefix !== undefined) {
      let prefix = typeof req.body.prefix === 'string' ? req.body.prefix.trim() : '';
      if (!prefix.endsWith('/')) prefix += '/';
      if (!prefix || prefix.length > PREFIX_MAX_LEN) {
        res.status(400).json({ error: 'Bad Request', message: 'prefix نامعتبر.' });
        return;
      }
      const existing = await GatewayPathPattern.findOne({ where: { prefix } });
      if (existing && existing.id !== id) {
        res.status(400).json({ error: 'Bad Request', message: 'این پیشوند قبلاً ثبت شده است.' });
        return;
      }
      row.prefix = prefix;
    }
    if (req.body.param_name !== undefined) {
      const v = typeof req.body.param_name === 'string' ? req.body.param_name.trim() : '';
      if (!v || v.length > PARAM_NAME_MAX_LEN) {
        res.status(400).json({ error: 'Bad Request', message: 'param_name نامعتبر.' });
        return;
      }
      row.param_name = v;
    }
    if (req.body.sort_order !== undefined) row.sort_order = req.body.sort_order;

    await row.save();
    res.json({
      id: row.id,
      prefix: row.prefix,
      param_name: row.param_name,
      sort_order: row.sort_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Update path pattern error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در به‌روزرسانی الگو.' });
  }
});

/**
 * DELETE /path-patterns/:id — حذف
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const row = await GatewayPathPattern.findByPk(id);
    if (!row) {
      res.status(404).json({ error: 'Not Found', message: 'الگو یافت نشد.' });
      return;
    }
    await row.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete path pattern error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در حذف الگو.' });
  }
});

export default router;
