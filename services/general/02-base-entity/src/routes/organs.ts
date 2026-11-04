import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { organController } from '../controllers/index.js'

export const organsRouter = Router()

organsRouter.get('/hierarchy', verifyToken, (req: AuthRequest, res) => organController.getHierarchy(req, res))
organsRouter.get('/children-count', verifyToken, (req: AuthRequest, res) => organController.getChildrenCount(req, res))
organsRouter.get('/by-paths', verifyToken, (req: AuthRequest, res) => organController.getByPaths(req, res))
organsRouter.get('/details-by-paths', verifyToken, (req: AuthRequest, res) =>
  organController.getDetailsByPaths(req, res),
)
organsRouter.get('/local-ids-by-paths', verifyToken, (req: AuthRequest, res) =>
  organController.getLocalIdsByPaths(req, res),
)
organsRouter.get('/by-local-ids', verifyToken, (req: AuthRequest, res) => organController.getByLocalIds(req, res))
organsRouter.get('/school-profile', verifyToken, (req: AuthRequest, res) => organController.getSchoolProfile(req, res))
organsRouter.get('/vocational-check', verifyToken, (req: AuthRequest, res) =>
  organController.getVocationalCheck(req, res),
)
organsRouter.get('/:organId/financial', verifyToken, (req: Request, res) => organController.getFinancial(req, res))
organsRouter.post('/:organId/financial', verifyToken, (req: Request, res) => organController.addFinancial(req, res))
organsRouter.get('/', verifyToken, (req: AuthRequest, res) => organController.list(req, res))
organsRouter.post('/', verifyToken, (req: AuthRequest, res) => organController.create(req, res))
organsRouter.get('/:id', verifyToken, (req: Request, res) => organController.getById(req, res))
organsRouter.patch('/:id', verifyToken, (req: Request, res) => organController.update(req, res))
