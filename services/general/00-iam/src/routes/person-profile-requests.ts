import { Router, Request, Response } from 'express';
import { PersonProfileRequest, User, UserRole, ProfileAssignAudit } from '../models';
import { Op } from 'sequelize';

const router = Router();

const STATUS_PENDING = 'pending';
const STATUS_APPROVED = 'approved';
const STATUS_REJECTED = 'rejected';

function getCurrentUserId(req: Request): number | null {
  const h = req.headers['x-user-id'];
  if (h == null) return null;
  const n = parseInt(String(h), 10);
  return Number.isNaN(n) ? null : n;
}

function parseQueryInt(v: unknown, def: number): number {
  const n = parseInt(String(v ?? def), 10);
  return Number.isNaN(n) ? def : Math.max(0, n);
}

/**
 * POST / — ثبت درخواست جدید (کارشناس)
 * Body: { person_rand_id, or_rand_id, role_id?, branch? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const userId = getCurrentUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized', message: 'کاربر احراز نشده است.' });
      return;
    }
    const person_rand_id = typeof req.body.person_rand_id === 'string' ? req.body.person_rand_id.trim() : '';
    const or_rand_id = typeof req.body.or_rand_id === 'string' ? req.body.or_rand_id.trim() : '';
    if (!person_rand_id || !or_rand_id) {
      res.status(400).json({ error: 'Bad Request', message: 'person_rand_id و or_rand_id الزامی هستند.' });
      return;
    }
    const role_id = req.body.role_id != null ? parseInt(String(req.body.role_id), 10) : null;
    const branch = typeof req.body.branch === 'string' ? req.body.branch.trim() || 'default' : 'default';

    const row = await PersonProfileRequest.create({
      requester_user_id: userId,
      person_rand_id,
      or_rand_id,
      role_id: Number.isNaN(role_id) ? null : role_id,
      branch,
      status: STATUS_PENDING,
    });
    res.status(201).json({
      id: row.id,
      requester_user_id: row.requester_user_id,
      person_rand_id: row.person_rand_id,
      or_rand_id: row.or_rand_id,
      role_id: row.role_id,
      branch: row.branch,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Create person-profile-request error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ثبت درخواست.' });
  }
});

/**
 * GET / — لیست درخواست‌ها
 * Query: my (فقط درخواست‌های من), status (pending|approved|rejected)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = getCurrentUserId(req);
    const my = req.query.my === 'true' || req.query.my === '1';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : undefined;
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where: Record<string, unknown> = {};
    if (my && userId != null) where.requester_user_id = userId;
    if (status && [STATUS_PENDING, STATUS_APPROVED, STATUS_REJECTED].includes(status)) where.status = status;

    const { rows, count } = await PersonProfileRequest.findAndCountAll({
      where,
      limit,
      offset,
      order: [['id', 'DESC']],
    });

    const list = rows.map((r) => ({
      id: r.id,
      requester_user_id: r.requester_user_id,
      person_rand_id: r.person_rand_id,
      or_rand_id: r.or_rand_id,
      role_id: r.role_id,
      branch: r.branch,
      status: r.status,
      reviewed_by_user_id: r.reviewed_by_user_id,
      reviewed_at: r.reviewed_at,
      comment: r.comment,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));

    res.json({ data: list, total: count, limit, offset });
  } catch (err) {
    console.error('List person-profile-requests error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست.' });
  }
});

/**
 * GET /:id — جزئیات یک درخواست
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const row = await PersonProfileRequest.findByPk(id);
    if (!row) {
      res.status(404).json({ error: 'Not Found', message: 'درخواست یافت نشد.' });
      return;
    }
    res.json({
      id: row.id,
      requester_user_id: row.requester_user_id,
      person_rand_id: row.person_rand_id,
      or_rand_id: row.or_rand_id,
      role_id: row.role_id,
      branch: row.branch,
      status: row.status,
      reviewed_by_user_id: row.reviewed_by_user_id,
      reviewed_at: row.reviewed_at,
      comment: row.comment,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Get person-profile-request error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * PATCH /:id/review — تایید یا رد درخواست (مدیر)
 * Body: { status: 'approved'|'rejected', comment? }
 */
router.patch('/:id/review', async (req: Request, res: Response) => {
  try {
    const reviewerId = getCurrentUserId(req);
    if (!reviewerId) {
      res.status(401).json({ error: 'Unauthorized', message: 'کاربر احراز نشده است.' });
      return;
    }
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
      return;
    }
    const status = req.body.status === STATUS_APPROVED ? STATUS_APPROVED : req.body.status === STATUS_REJECTED ? STATUS_REJECTED : null;
    if (!status) {
      res.status(400).json({ error: 'Bad Request', message: 'وضعیت باید approved یا rejected باشد.' });
      return;
    }

    const row = await PersonProfileRequest.findByPk(id);
    if (!row) {
      res.status(404).json({ error: 'Not Found', message: 'درخواست یافت نشد.' });
      return;
    }
    if (row.status !== STATUS_PENDING) {
      res.status(400).json({ error: 'Bad Request', message: 'این درخواست قبلاً بررسی شده است.' });
      return;
    }

    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() || null : null;
    row.status = status;
    row.reviewed_by_user_id = reviewerId;
    row.reviewed_at = new Date();
    row.comment = comment;
    await row.save();

    if (status === STATUS_APPROVED) {
      // پروفایل توسط فرانت مستقیماً در base-entity ایجاد می‌شود؛ اینجا فقط لاگ و نقش را ثبت می‌کنیم.
      await ProfileAssignAudit.create({
        actor_user_id: reviewerId,
        action_type: 'approve',
        person_rand_id: row.person_rand_id,
        or_rand_id: row.or_rand_id,
        branch: row.branch,
        request_id: row.id,
      });
      if (row.role_id != null) {
        const user = await User.findOne({ where: { persons_ucid: row.person_rand_id } });
        if (user) {
          await UserRole.findOrCreate({
            where: { user_id: user.id, role_id: row.role_id },
            defaults: { user_id: user.id, role_id: row.role_id },
          });
        }
      }
    }

    res.json({
      id: row.id,
      status: row.status,
      reviewed_by_user_id: row.reviewed_by_user_id,
      reviewed_at: row.reviewed_at,
      comment: row.comment,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Review person-profile-request error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ثبت نظر.' });
  }
});

export default router;
