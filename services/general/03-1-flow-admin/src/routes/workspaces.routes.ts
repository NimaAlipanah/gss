import { Router, Request, Response } from 'express';
import { workspaceRepository } from '../repositories/index.js';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  try {
    const items = await workspaceRepository.findAll();
    res.json({ items });
  } catch (error) {
    console.error('Error fetching workspaces:', error);
    res.status(500).json({ error: 'خطا در دریافت ورک‌اسپیس‌ها' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { key, name, description } = req.body;
    if (!key || !name) {
      res.status(400).json({ error: 'کلید و نام ورک‌اسپیس الزامی است' });
      return;
    }

    const item = await workspaceRepository.create({
      key,
      name,
      description: description || null,
      isDefault: false,
      isActive: true,
    });
    res.status(201).json(item);
  } catch (error: any) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      res.status(409).json({ error: 'کلید ورک‌اسپیس تکراری است' });
      return;
    }
    console.error('Error creating workspace:', error);
    res.status(500).json({ error: 'خطا در ایجاد ورک‌اسپیس' });
  }
});

export default router;
