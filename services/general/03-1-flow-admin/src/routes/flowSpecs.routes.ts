import { Router, IRouter } from 'express';
import { flowSpecController } from '../controllers/index.js';
import { flowSpecRepository } from '../repositories/index.js';
import { resolveWorkspaceId } from '../workspaces/resolveWorkspace.js';

const router: IRouter = Router();

router.get('/domains', async (_req, res) => {
  try {
    const domains = await flowSpecRepository.getDistinctDomains(resolveWorkspaceId(_req));
    res.json({ domains });
  } catch (error) {
    console.error('Error fetching domains:', error);
    res.status(500).json({ error: 'خطا در دریافت لیست دامین‌ها' });
  }
});

router.get('/', (req, res) => flowSpecController.list(req, res));
router.get('/:id', (req, res) => flowSpecController.getById(req, res));
router.get('/by-key/:key', (req, res) => flowSpecController.getByKey(req, res));
router.post('/', (req, res) => flowSpecController.create(req, res));
router.put('/:id', (req, res) => flowSpecController.update(req, res));
router.post('/:id/publish', (req, res) => flowSpecController.publish(req, res));
router.post('/:id/archive', (req, res) => flowSpecController.archive(req, res));
router.post('/:id/clone', (req, res) => flowSpecController.clone(req, res));
router.post('/:id/revert-to-draft', (req, res) => flowSpecController.revertToDraft(req, res));
router.delete('/:id', (req, res) => flowSpecController.delete(req, res));

export default router;
