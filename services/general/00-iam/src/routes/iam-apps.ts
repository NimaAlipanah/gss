import { Router, Request, Response } from 'express';
import { IamApp } from '../models';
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
    const where = q ? { name: { [Op.iLike]: `%${q}%` } } : {};
    const { rows, count } = await IamApp.findAndCountAll({
      where,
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
        related_roles: (Array.isArray((r as any).related_roles) ? (r as any).related_roles : null) as string[] | null,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: count,
      limit,
      offset,
    });
  } catch (err) {
    console.error('List iam-apps error:', err);
    res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت لیست اپ‌ها.' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamApp.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'اپ یافت نشد.' });
    res.json({
      id: row.id,
      name: row.name,
      title: row.title,
      description: row.description,
      related_roles: (Array.isArray((row as any).related_roles) ? (row as any).related_roles : null) as string[] | null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Get iam-app error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    const description = typeof req.body.description === 'string' ? req.body.description.trim() || null : null;
    const relatedRolesBody = req.body.related_roles;
    const related_roles = Array.isArray(relatedRolesBody)
      ? relatedRolesBody
          .map((v) => (typeof v === 'string' ? v.trim() : ''))
          .filter((v) => v.length > 0)
      : null;
    if (!name) return res.status(400).json({ error: 'Bad Request', message: 'name الزامی است.' });
    const existing = await IamApp.findOne({ where: { name } });
    if (existing) return res.status(409).json({ error: 'Conflict', message: 'اپ با این نام وجود دارد.' });
    const row = await IamApp.create({ name, title, description, related_roles });
    res.status(201).json({
      id: row.id,
      name: row.name,
      title: row.title,
      description: row.description,
      related_roles: (Array.isArray((row as any).related_roles) ? (row as any).related_roles : null) as string[] | null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Create iam-app error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamApp.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'اپ یافت نشد.' });
    if (req.body.name !== undefined) {
      const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      if (!name) return res.status(400).json({ error: 'Bad Request', message: 'name نمی‌تواند خالی باشد.' });
      const existing = await IamApp.findOne({ where: { name } });
      if (existing && existing.id !== id) return res.status(409).json({ error: 'Conflict', message: 'اپ با این نام وجود دارد.' });
      row.name = name;
    }
    if (req.body.title !== undefined) row.title = typeof req.body.title === 'string' ? req.body.title.trim() || null : null;
    if (req.body.description !== undefined) {
      row.description = typeof req.body.description === 'string' ? req.body.description.trim() || null : null;
    }
    if (req.body.related_roles !== undefined) {
      const relatedRolesBody = req.body.related_roles;
      const related_roles = Array.isArray(relatedRolesBody)
        ? relatedRolesBody
            .map((v) => (typeof v === 'string' ? v.trim() : ''))
            .filter((v) => v.length > 0)
        : null;
      (row as any).related_roles = related_roles;
    }
    await row.save();
    res.json({
      id: row.id,
      name: row.name,
      title: row.title,
      description: row.description,
      related_roles: (Array.isArray((row as any).related_roles) ? (row as any).related_roles : null) as string[] | null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    });
  } catch (err) {
    console.error('Update iam-app error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Bad Request', message: 'شناسه نامعتبر.' });
    const row = await IamApp.findByPk(id);
    if (!row) return res.status(404).json({ error: 'Not Found', message: 'اپ یافت نشد.' });
    await row.destroy();
    res.status(204).send();
  } catch (err) {
    console.error('Delete iam-app error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

export default router;
