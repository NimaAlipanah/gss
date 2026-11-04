import { Router, Request, Response } from 'express';
import { sequelize } from '../config/database';
import { Role } from '../models';
import { QueryTypes } from 'sequelize';

const router = Router();

function parseQueryInt(value: unknown, defaultValue: number): number {
  if (value === undefined || value === null) return defaultValue;
  const n = parseInt(String(value), 10);
  return Number.isNaN(n) ? defaultValue : Math.max(0, n);
}

/**
 * GET /roles — لیست نقش‌ها با صفحه‌بندی
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const { rows, count } = await Role.findAndCountAll({
      limit,
      offset,
      order: [['name', 'ASC']],
    });

    res.json({
      data: rows.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List roles error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست نقش‌ها.' });
  }
});

/**
 * GET /roles/:id — جزئیات یک نقش
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const role = await Role.findByPk(id);
    if (!role) {
      res.status(404).json({ error: 'Not Found', message: 'نقش یافت نشد.' });
      return;
    }
    res.json({
      id: role.id,
      name: role.name,
      title: role.title,
      description: role.description,
      created_at: role.created_at,
      updated_at: role.updated_at,
    });
  } catch (err) {
    console.error('Get role error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت نقش.' });
  }
});

/**
 * بررسی استفادهٔ نقش در user_roles یا در api_access_rules.allowed_roles
 */
async function isRoleInUse(roleId: number, roleName: string): Promise<{ inUserRoles: boolean; inRules: boolean }> {
  const [userRoles] = await sequelize.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM user_roles WHERE role_id = :roleId',
    { replacements: { roleId }, type: QueryTypes.SELECT }
  );
  const inUserRoles = parseInt(userRoles?.count ?? '0', 10) > 0;

  const [rules] = await sequelize.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM api_access_rules
     WHERE allowed_roles @> :roleJson::jsonb`,
    { replacements: { roleJson: JSON.stringify([roleName]) }, type: QueryTypes.SELECT }
  );
  const inRules = parseInt(rules?.count ?? '0', 10) > 0;

  return { inUserRoles, inRules };
}

/**
 * POST /roles — ایجاد نقش جدید
 * Body: { name, title?, description? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    const description = typeof req.body.description === 'string' ? req.body.description.trim() || null : null;

    if (!name) {
      res.status(400).json({ error: 'Bad Request', message: 'name الزامی است.' });
      return;
    }

    const existing = await Role.findOne({ where: { name } });
    if (existing) {
      res.status(409).json({ error: 'Conflict', message: 'نقش با این نام از قبل وجود دارد.' });
      return;
    }

    const role = await Role.create({ name, title, description });

    res.status(201).json({
      id: role.id,
      name: role.name,
      title: role.title,
      description: role.description,
      created_at: role.created_at,
      updated_at: role.updated_at,
    });
  } catch (err) {
    console.error('Create role error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ایجاد نقش.' });
  }
});

/**
 * PATCH /roles/:id — به‌روزرسانی نقش
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const role = await Role.findByPk(id);
    if (!role) {
      res.status(404).json({ error: 'Not Found', message: 'نقش یافت نشد.' });
      return;
    }

    if (req.body.name !== undefined) {
      const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Bad Request', message: 'name نمی‌تواند خالی باشد.' });
        return;
      }
      const existing = await Role.findOne({ where: { name } });
      if (existing && existing.id !== id) {
        res.status(409).json({ error: 'Conflict', message: 'نقش با این نام از قبل وجود دارد.' });
        return;
      }
      role.name = name;
    }
    if (req.body.title !== undefined) {
      role.title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    }
    if (req.body.description !== undefined) {
      role.description = typeof req.body.description === 'string' ? req.body.description.trim() || null : null;
    }

    await role.save();

    res.json({
      id: role.id,
      name: role.name,
      title: role.title,
      description: role.description,
      created_at: role.created_at,
      updated_at: role.updated_at,
    });
  } catch (err) {
    console.error('Update role error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در به‌روزرسانی نقش.' });
  }
});

/**
 * DELETE /roles/:id — حذف نقش؛ در صورت استفاده در user_roles یا قوانین → 409
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const role = await Role.findByPk(id);
    if (!role) {
      res.status(404).json({ error: 'Not Found', message: 'نقش یافت نشد.' });
      return;
    }

    const { inUserRoles, inRules } = await isRoleInUse(role.id, role.name);
    if (inUserRoles || inRules) {
      const reasons: string[] = [];
      if (inUserRoles) reasons.push('به کاربران اختصاص داده شده');
      if (inRules) reasons.push('در قوانین دسترسی استفاده شده');
      res.status(409).json({
        error: 'Conflict',
        message: `امکان حذف نقش وجود ندارد: ${reasons.join('؛ ')}.`,
      });
      return;
    }

    await role.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete role error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در حذف نقش.' });
  }
});

export default router;
