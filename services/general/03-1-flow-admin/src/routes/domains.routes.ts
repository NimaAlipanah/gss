import { Router, Request, Response, IRouter } from 'express';
import { domainRepository } from '../repositories/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { active } = req.query;
    const isActive = active === 'true' ? true : active === 'false' ? false : undefined;
    const workspaceId = resolveWorkspaceId(req);
    
    const domains = await domainRepository.findAll({ workspaceId, isActive });
    res.json({ items: domains });
  } catch (error) {
    console.error('Error fetching domains:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست دامین‌ها' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const domain = await domainRepository.findById(id, resolveWorkspaceId(req));
    
    if (!domain) {
      res.status(404).json({ error: 'دامین یافت نشد' });
      return;
    }
    
    res.json(domain);
  } catch (error) {
    console.error('Error fetching domain:', error);
    res.status(500).json({ error: 'خطا در دریافت دامین' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const { id, name, description, basename, config } = req.body;
    const workspaceId = resolveWorkspaceId(req);
    
    if (!id || !name || !basename) {
      res.status(400).json({ error: 'شناسه، نام و basename الزامی هستند' });
      return;
    }
    
    const existing = await domainRepository.findById(id, workspaceId);
    if (existing) {
      res.status(409).json({ error: 'دامین با این شناسه قبلاً وجود دارد' });
      return;
    }
    
    const domain = await domainRepository.create({
      id,
      workspaceId,
      name,
      description,
      basename,
      config: config || {},
    });
    
    res.status(201).json(domain);
  } catch (error) {
    console.error('Error creating domain:', error);
    res.status(500).json({ error: 'خطا در ایجاد دامین' });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, basename, config, isActive } = req.body;
    
    const workspaceId = resolveWorkspaceId(req);
    const existing = await domainRepository.findById(id, workspaceId);
    if (!existing) {
      res.status(404).json({ error: 'دامین یافت نشد' });
      return;
    }
    
    const [, [updated]] = await domainRepository.update(id, {
      name,
      description,
      basename,
      config,
      isActive,
    }, workspaceId);
    
    res.json(updated);
  } catch (error) {
    console.error('Error updating domain:', error);
    res.status(500).json({ error: 'خطا در بروزرسانی دامین' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const deleted = await domainRepository.delete(id, resolveWorkspaceId(req));
    if (!deleted) {
      res.status(404).json({ error: 'دامین یافت نشد' });
      return;
    }
    
    res.json({ message: 'دامین حذف شد' });
  } catch (error) {
    console.error('Error deleting domain:', error);
    res.status(500).json({ error: 'خطا در حذف دامین' });
  }
});

export default router;
