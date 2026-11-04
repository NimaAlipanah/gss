import { Router, Request, Response } from 'express';
import { ApiAccessRule } from '../models';
import { Op } from 'sequelize';
import { validateAllowedRoleEntry } from '../lib/roleNotation';

const router = Router();
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*'];
const PATH_PREFIX_MAX_LEN = 512;

function validateAllowedRoles(allowed_roles: string[]): string | null {
  for (const entry of allowed_roles) {
    const result = validateAllowedRoleEntry(entry);
    if (!result.valid) return result.error ?? 'فرمت نقش نامعتبر است.';
  }
  return null;
}

function parseQueryInt(value: unknown, defaultValue: number): number {
  if (value === undefined || value === null) return defaultValue;
  const n = parseInt(String(value), 10);
  return Number.isNaN(n) ? defaultValue : Math.max(0, n);
}

/**
 * GET /rules — لیست قوانین با فیلتر و صفحه‌بندی
 * Query: path_prefix (اختیاری), method (اختیاری), limit, offset
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const pathPrefix = typeof req.query.path_prefix === 'string' ? req.query.path_prefix.trim() : undefined;
    const method = typeof req.query.method === 'string' ? req.query.method.toUpperCase() : undefined;
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where: Record<string, unknown> = {};
    if (pathPrefix) where.path_prefix = { [Op.iLike]: `%${pathPrefix}%` };
    if (method && method !== '*') where.method = { [Op.or]: [method, '*'] };

    const { rows, count } = await ApiAccessRule.findAndCountAll({
      where,
      limit,
      offset,
      order: [['path_prefix', 'ASC'], ['method', 'ASC']],
    });

    res.json({
      data: rows.map((r) => ({
        id: r.id,
        path_prefix: r.path_prefix,
        method: r.method,
        allowed_roles: r.allowed_roles ?? [],
        is_public: r.is_public,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List rules error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست قوانین.' });
  }
});

/**
 * GET /rules/validate-role?q=... — اعتبارسنجی یک مقدار نقش برای allowed_roles
 */
router.get('/validate-role', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ valid: false, error: 'پارامتر q الزامی است.' });
      return;
    }
    const result = validateAllowedRoleEntry(q);
    if (result.valid) {
      res.json({ valid: true, parsed: result.parsed });
    } else {
      res.json({ valid: false, error: result.error });
    }
  } catch (err) {
    console.error('Validate role error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در اعتبارسنجی.' });
  }
});

/**
 * GET /rules/:id — جزئیات یک قانون
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const rule = await ApiAccessRule.findByPk(id);
    if (!rule) {
      res.status(404).json({ error: 'Not Found', message: 'قانون یافت نشد.' });
      return;
    }
    res.json({
      id: rule.id,
      path_prefix: rule.path_prefix,
      method: rule.method,
      allowed_roles: rule.allowed_roles ?? [],
      is_public: rule.is_public,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    });
  } catch (err) {
    console.error('Get rule error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت قانون.' });
  }
});

/**
 * POST /rules — ایجاد قانون جدید
 * Body: { path_prefix, method?, allowed_roles?, is_public? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const path_prefix = typeof req.body.path_prefix === 'string' ? req.body.path_prefix.trim() : '';
    let method = typeof req.body.method === 'string' ? req.body.method.trim().toUpperCase() : '*';
    let allowed_roles: string[] = [];
    if (Array.isArray(req.body.allowed_roles)) {
      allowed_roles = req.body.allowed_roles.filter((r: unknown) => typeof r === 'string').map((r: string) => r.trim()).filter(Boolean);
    }
    const is_public = Boolean(req.body.is_public);

    if (!path_prefix) {
      res.status(400).json({ error: 'Bad Request', message: 'path_prefix الزامی است.' });
      return;
    }
    if (path_prefix.length > PATH_PREFIX_MAX_LEN) {
      res.status(400).json({ error: 'Bad Request', message: `path_prefix حداکثر ${PATH_PREFIX_MAX_LEN} کاراکتر مجاز است.` });
      return;
    }
    if (method && !ALLOWED_METHODS.includes(method)) {
      res.status(400).json({ error: 'Bad Request', message: `method باید یکی از موارد زیر باشد: ${ALLOWED_METHODS.join(', ')}` });
      return;
    }
    if (!method) method = '*';

    const roleError = validateAllowedRoles(allowed_roles);
    if (roleError) {
      res.status(400).json({ error: 'Bad Request', message: roleError });
      return;
    }

    const rule = await ApiAccessRule.create({
      path_prefix,
      method,
      allowed_roles,
      is_public,
    });

    res.status(201).json({
      id: rule.id,
      path_prefix: rule.path_prefix,
      method: rule.method,
      allowed_roles: rule.allowed_roles ?? [],
      is_public: rule.is_public,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    });
  } catch (err) {
    console.error('Create rule error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ایجاد قانون.' });
  }
});

/**
 * PATCH /rules/:id — به‌روزرسانی بخشی از قانون
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const rule = await ApiAccessRule.findByPk(id);
    if (!rule) {
      res.status(404).json({ error: 'Not Found', message: 'قانون یافت نشد.' });
      return;
    }

    if (req.body.path_prefix !== undefined) {
      const path_prefix = typeof req.body.path_prefix === 'string' ? req.body.path_prefix.trim() : '';
      if (!path_prefix) {
        res.status(400).json({ error: 'Bad Request', message: 'path_prefix نمی‌تواند خالی باشد.' });
        return;
      }
      if (path_prefix.length > PATH_PREFIX_MAX_LEN) {
        res.status(400).json({ error: 'Bad Request', message: `path_prefix حداکثر ${PATH_PREFIX_MAX_LEN} کاراکتر مجاز است.` });
        return;
      }
      rule.path_prefix = path_prefix;
    }
    if (req.body.method !== undefined) {
      const method = typeof req.body.method === 'string' ? req.body.method.trim().toUpperCase() : '*';
      if (method && !ALLOWED_METHODS.includes(method)) {
        res.status(400).json({ error: 'Bad Request', message: `method باید یکی از موارد زیر باشد: ${ALLOWED_METHODS.join(', ')}` });
        return;
      }
      rule.method = method || '*';
    }
    if (req.body.allowed_roles !== undefined) {
      const allowed_roles = Array.isArray(req.body.allowed_roles)
        ? req.body.allowed_roles.filter((r: unknown) => typeof r === 'string').map((r: string) => r.trim()).filter(Boolean)
        : [];
      const roleError = validateAllowedRoles(allowed_roles);
      if (roleError) {
        res.status(400).json({ error: 'Bad Request', message: roleError });
        return;
      }
      rule.allowed_roles = allowed_roles;
    }
    if (req.body.is_public !== undefined) {
      rule.is_public = Boolean(req.body.is_public);
    }

    await rule.save();

    res.json({
      id: rule.id,
      path_prefix: rule.path_prefix,
      method: rule.method,
      allowed_roles: rule.allowed_roles ?? [],
      is_public: rule.is_public,
      created_at: rule.created_at,
      updated_at: rule.updated_at,
    });
  } catch (err) {
    console.error('Update rule error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در به‌روزرسانی قانون.' });
  }
});

/**
 * DELETE /rules/:id — حذف قانون
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const rule = await ApiAccessRule.findByPk(id);
    if (!rule) {
      res.status(404).json({ error: 'Not Found', message: 'قانون یافت نشد.' });
      return;
    }
    await rule.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete rule error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در حذف قانون.' });
  }
});

export default router;
