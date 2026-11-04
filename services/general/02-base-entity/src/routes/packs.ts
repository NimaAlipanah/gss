import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { packController } from '../controllers/index.js'

export const packsRouter = Router()

packsRouter.get('/', verifyToken, (req: AuthRequest, res) => packController.list(req, res))
packsRouter.post('/', verifyToken, (req: AuthRequest, res) => packController.create(req, res))
packsRouter.get('/:id', verifyToken, (req: Request, res) => packController.getById(req, res))
packsRouter.patch('/:id', verifyToken, (req: Request, res) => packController.update(req, res))
