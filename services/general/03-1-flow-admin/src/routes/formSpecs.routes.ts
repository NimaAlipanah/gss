import { Router, IRouter } from 'express';
import { formSpecController } from '../controllers/index.js';
import { formSpecRepository } from '../repositories/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

router.get('/domains', async (_req, res) => {
  try {
    const domains = await formSpecRepository.getDistinctDomains(resolveWorkspaceId(_req));
    res.json({ domains });
  } catch (error) {
    console.error('Error fetching domains:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست دامین‌ها' });
  }
});

router.get('/versions/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const status = (req.query.status as 'PUBLISHED' | 'DRAFT' | 'ARCHIVED') || undefined;
    const items = await formSpecRepository.findAllVersionsByKey(key, status, resolveWorkspaceId(req));
    res.json(items);
  } catch (error) {
    console.error('Error fetching form versions:', error);
    res.status(500).json({ error: 'خطا در دریافت نسخه‌های فرم' });
  }
});

router.get('/', (req, res) => formSpecController.list(req, res));
router.get('/by-key/:key', (req, res) => formSpecController.getByKey(req, res));
router.get('/:id', (req, res) => formSpecController.getById(req, res));
router.post('/', (req, res) => formSpecController.create(req, res));
router.put('/:id', (req, res) => formSpecController.update(req, res));
router.post('/:id/publish', (req, res) => formSpecController.publish(req, res));
router.post('/:id/revert-to-draft', (req, res) => formSpecController.revertToDraft(req, res));
router.delete('/:id', (req, res) => formSpecController.delete(req, res));

export default router;
