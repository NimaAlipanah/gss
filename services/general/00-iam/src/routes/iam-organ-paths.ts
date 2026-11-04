import { Router, Request, Response } from 'express';
import { IamOrganPath } from '../models';
import { Op } from 'sequelize';

const router = Router();

function parseQueryInt(v: unknown, def: number): number {
  const n = parseInt(String(v ?? def), 10);
  return Number.isNaN(n) ? def : Math.max(0, n);
}

router.get('/', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const limit = Math.min(parseQueryInt(req.query.limit, 100), 500);
    const offset = parseQueryInt(req.query.offset, 0);
    const where = q ? { [Op.or]: [{ path: { [Op.iLike]: `%${q}%` } }, { title: { [Op.iLike]: `%${q}%` } }] } : {};
    const { rows, count } = await IamOrganPath.findAndCountAll({
      where,
      limit,
      offset,
      order: [['path', 'ASC']],
    });
    res.json({
      data: rows.map((r) => ({ id: r.id, path: r.path, title: r.title, created_at: r.created_at, updated_at: r.updated_at })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List iam-organ-paths error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست مسیرهای سازمانی.' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamOrganPath.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'مسیر سازمانی یافت نشد.' });
    res.json({ id: row.id, path: row.path, title: row.title, created_at: row.created_at, updated_at: row.updated_at });
  } catch (err) {
    console.error('Get iam-organ-path error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const path = typeof req.body.path === 'string' ? req.body.path.trim() : '';
    const title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    if (!path) return res.status(400).json({ error: 'Bad Request', message: 'path الزامی است.' });
    const existing = await IamOrganPath.findOne({ where: { path } });
    if (existing) return res.status(409).json({ error: 'Conflict', message: 'مسیر با این مقدار وجود دارد.' });
    const row = await IamOrganPath.create({ path, title });
    res.status(201).json({ id: row.id, path: row.path, title: row.title, created_at: row.created_at, updated_at: row.updated_at });
  } catch (err) {
    console.error('Create iam-organ-path error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamOrganPath.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'مسیر سازمانی یافت نشد.' });
    if (req.body.path !== undefined) {
      const path = typeof req.body.path === 'string' ? req.body.path.trim() : '';
      if (!path) return res.status(400).json({ error: 'Bad Request', message: 'path نمی‌تواند خالی باشد.' });
      const existing = await IamOrganPath.findOne({ where: { path } });
      if (existing && existing.id !== id) return res.status(409).json({ error: 'Conflict', message: 'مسیر با این مقدار وجود دارد.' });
      row.path = path;
    }
    if (req.body.title !== undefined) row.title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    await row.save();
    res.json({ id: row.id, path: row.path, title: row.title, created_at: row.created_at, updated_at: row.updated_at });
  } catch (err) {
    console.error('Update iam-organ-path error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamOrganPath.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'مسیر سازمانی یافت نشد.' });
    await row.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete iam-organ-path error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
