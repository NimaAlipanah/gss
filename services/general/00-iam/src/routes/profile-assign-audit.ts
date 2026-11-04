import { Router, Request, Response } from 'express';
import { ProfileAssignAudit } from '../models';

const router = Router();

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
 * POST / — ثبت لاگ اعطای مستقیم پروفایل (وقتی فرانت مستقیماً پروفایل را در base-entity ایجاد کرده)
 * Body: { pr_rand_id, or_rand_id, branch? }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const actorId = getCurrentUserId(req);
    if (!actorId) {
      res.status(401).json({ error: 'Unauthorized', message: 'کاربر احراز نشده است.' });
      return;
    }
    const pr_rand_id = typeof req.body.pr_rand_id === 'string' ? req.body.pr_rand_id.trim() : '';
    const or_rand_id = typeof req.body.or_rand_id === 'string' ? req.body.or_rand_id.trim() : '';
    if (!pr_rand_id || !or_rand_id) {
      res.status(400).json({ error: 'Bad Request', message: 'pr_rand_id و or_rand_id الزامی هستند.' });
      return;
    }
    const branch = typeof req.body.branch === 'string' ? req.body.branch.trim() || 'default' : 'default';
    await ProfileAssignAudit.create({
      actor_user_id: actorId,
      action_type: 'direct_assign',
      person_rand_id: pr_rand_id,
      or_rand_id,
      branch,
      request_id: null,
    });
    res.status(201).json({ ok: true, message: 'لاگ ثبت شد.' });
  } catch (err) {
    console.error('Create profile-assign-audit error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در ثبت لاگ.' });
  }
});

/**
 * GET / — لیست لاگ اعطای پروفایل
 * Query: my (فقط اقدامات خود کاربر), limit, offset
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = getCurrentUserId(req);
    const my = req.query.my === 'true' || req.query.my === '1';
    const limit = Math.min(parseQueryInt(req.query.limit, 50), 100);
    const offset = parseQueryInt(req.query.offset, 0);

    const where: Record<string, unknown> = {};
    if (my && userId != null) where.actor_user_id = userId;

    const { rows, count } = await ProfileAssignAudit.findAndCountAll({
      where,
      limit,
      offset,
      order: [['id', 'DESC']],
    });

    const list = rows.map((r) => ({
      id: r.id,
      actor_user_id: r.actor_user_id,
      action_type: r.action_type,
      person_rand_id: r.person_rand_id,
      or_rand_id: r.or_rand_id,
      branch: r.branch,
      request_id: r.request_id,
      created_at: r.created_at,
    }));

    res.json({ data: list, total: count, limit, offset });
  } catch (err) {
    console.error('List profile-assign-audit error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست.' });
  }
});

export default router;
