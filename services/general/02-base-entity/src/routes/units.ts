import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { unitController } from '../controllers/index.js'

export const unitsRouter = Router()

unitsRouter.get('/:unitId/branches', verifyToken, (req: Request, res) => unitController.getBranches(req, res))
unitsRouter.post('/:unitId/branches', verifyToken, (req: Request, res) => unitController.addBranch(req, res))
unitsRouter.get('/:unitId/branches/:branchId', verifyToken, (req: Request, res) => unitController.getBranchById(req, res))
unitsRouter.patch('/:unitId/branches/:branchId', verifyToken, (req: Request, res) => unitController.updateBranch(req, res))
unitsRouter.delete('/:unitId/branches/:branchId', verifyToken, (req: Request, res) => unitController.deleteBranch(req, res))
unitsRouter.get('/', verifyToken, (req: AuthRequest, res) => unitController.list(req, res))
unitsRouter.post('/', verifyToken, (req: AuthRequest, res) => unitController.create(req, res))
unitsRouter.get('/:id', verifyToken, (req: Request, res) => unitController.getById(req, res))
unitsRouter.patch('/:id', verifyToken, (req: Request, res) => unitController.update(req, res))
