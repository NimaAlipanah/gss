import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { packsConfigController } from '../controllers/index.js'

export const packsConfigRouter = Router()

packsConfigRouter.get('/', verifyToken, (req: AuthRequest, res) => packsConfigController.list(req, res))
packsConfigRouter.post('/', verifyToken, (req: AuthRequest, res) => packsConfigController.create(req, res))
packsConfigRouter.get('/:id', verifyToken, (req: Request, res) => packsConfigController.getById(req, res))
packsConfigRouter.patch('/:id', verifyToken, (req: Request, res) => packsConfigController.update(req, res))
