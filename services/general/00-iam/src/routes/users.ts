import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { User, Role } from '../models';
import { Op, type WhereOptions } from 'sequelize';

const router = Router();
const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 6;

function parseQueryInt(value: unknown, defaultValue: number): number {
  if (value === undefined || value === null) return defaultValue;
  const n = parseInt(String(value), 10);
  return Number.isNaN(n) ? defaultValue : Math.max(0, n);
}

/**
 * GET /users — لیست کاربران با فیلتر و صفحه‌بندی
 * Query: q (جستجو در display_name و persons_ucid), status, limit, offset
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const statusFilter = req.query.status;
    let statusNum: number | undefined;
    if (statusFilter !== undefined && statusFilter !== '') {
      const s = parseInt(String(statusFilter), 10);
      if (!Number.isNaN(s)) statusNum = s;
    }
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where = {
      ...(statusNum !== undefined ? { status: statusNum } : {}),
      ...(q
        ? {
            [Op.or]: [
              { display_name: { [Op.iLike]: `%${q}%` } },
              { persons_ucid: { [Op.iLike]: `%${q}%` } },
              { ucid: { [Op.iLike]: `%${q}%` } },
            ],
          }
        : {}),
    } as WhereOptions;

    const { rows, count } = await User.findAndCountAll({
      where,
      limit,
      offset,
      order: [['id', 'ASC']],
      include: [{ model: Role, as: 'Roles', attributes: ['id', 'name'], through: { attributes: [] } }],
      attributes: ['id', 'ucid', 'persons_ucid', 'display_name', 'status', 'created_at', 'updated_at'],
    });

    res.json({
      data: rows.map((u) => {
        const user = u.get({ plain: true }) as User & { Roles?: { id: number; name: string }[] };
        return {
          id: user.id,
          ucid: user.ucid,
          persons_ucid: user.persons_ucid,
          display_name: user.display_name,
          status: user.status,
          roles: (user.Roles || []).map((r) => r.name),
          created_at: user.created_at,
          updated_at: user.updated_at,
        };
      }),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست کاربران.' });
  }
});

/**
 * POST /users — ایجاد کاربر جدید
 * Body: { persons_ucid, password, display_name?, status? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const persons_ucid = typeof req.body.persons_ucid === 'string' ? req.body.persons_ucid.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!persons_ucid) {
      res.status(400).json({ error: 'Bad Request', message: 'persons_ucid الزامی است.' });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: 'Bad Request',
        message: `رمز عبور باید حداقل ${MIN_PASSWORD_LENGTH} کاراکتر باشد.`,
      });
      return;
    }
    const existing = await User.findOne({ where: { persons_ucid } });
    if (existing) {
      res.status(400).json({ error: 'Bad Request', message: 'کاربری با این شناسهٔ شخص (persons_ucid) قبلاً ثبت شده است.' });
      return;
    }
    const display_name = typeof req.body.display_name === 'string' ? req.body.display_name.trim() || null : null;
    const status = typeof req.body.status === 'number' ? req.body.status : 1;
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      ucid: persons_ucid,
      persons_ucid,
      password_hash,
      display_name,
      status,
    });
    const plain = user.get({ plain: true });
    res.status(201).json({
      id: plain.id,
      ucid: plain.ucid,
      persons_ucid: plain.persons_ucid,
      display_name: plain.display_name,
      status: plain.status,
      created_at: plain.created_at,
      updated_at: plain.updated_at,
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ایجاد کاربر.' });
  }
});

/**
 * GET /users/:id — جزئیات یک کاربر (بدون password_hash)
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const user = await User.findByPk(id, {
      include: [{ model: Role, as: 'Roles', attributes: ['id', 'name'], through: { attributes: [] } }],
      attributes: ['id', 'ucid', 'persons_ucid', 'display_name', 'status', 'created_at', 'updated_at'],
    });
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'کاربر یافت نشد.' });
      return;
    }
    const plain = user.get({ plain: true }) as User & { Roles?: { id: number; name: string }[] };
    res.json({
      id: plain.id,
      ucid: plain.ucid,
      persons_ucid: plain.persons_ucid,
      display_name: plain.display_name,
      status: plain.status,
      roles: (plain.Roles || []).map((r) => r.name),
      created_at: plain.created_at,
      updated_at: plain.updated_at,
    });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت کاربر.' });
  }
});

/**
 * PATCH /users/:id — به‌روزرسانی نمایش‌نام و وضعیت
 * Body: { display_name?, status? }
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const user = await User.findByPk(id);
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'کاربر یافت نشد.' });
      return;
    }
    if (req.body.display_name !== undefined) {
      user.display_name = typeof req.body.display_name === 'string' ? req.body.display_name.trim() || null : user.display_name;
    }
    if (req.body.status !== undefined) {
      const s = parseInt(String(req.body.status), 10);
      if (!Number.isNaN(s)) user.status = s;
    }
    if (req.body.persons_ucid !== undefined) {
      const v = typeof req.body.persons_ucid === 'string' ? req.body.persons_ucid.trim() : '';
      if (v) user.persons_ucid = v;
    }
    await user.save();
    const plain = user.get({ plain: true });
    res.json({
      id: plain.id,
      ucid: plain.ucid,
      persons_ucid: plain.persons_ucid,
      display_name: plain.display_name,
      status: plain.status,
      created_at: plain.created_at,
      updated_at: plain.updated_at,
    });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در به‌روزرسانی کاربر.' });
  }
});

/**
 * POST /users/:id/reset-password — بازنشانی رمز عبور
 * Body: { new_password }
 */
router.post('/:id/reset-password', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const newPassword = typeof req.body.new_password === 'string' ? req.body.new_password : '';
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: 'Bad Request',
        message: `رمز عبور باید حداقل ${MIN_PASSWORD_LENGTH} کاراکتر باشد.`,
      });
      return;
    }
    const user = await User.findByPk(id);
    if (!user) {
      res.status(404).json({ error: 'Not Found', message: 'کاربر یافت نشد.' });
      return;
    }
    const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.password_hash = hash;
    await user.save();
    res.json({ success: true, message: 'رمز عبور با موفقیت تغییر کرد.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در بازنشانی رمز عبور.' });
  }
});

export default router;
