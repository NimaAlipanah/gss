import { Router, Request } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { generalPackController } from '../controllers/index.js'

export const generalPacksRouter = Router()

generalPacksRouter.get('/', verifyToken, (req: AuthRequest, res) => generalPackController.list(req, res))
generalPacksRouter.post('/', verifyToken, (req: AuthRequest, res) => generalPackController.create(req, res))
generalPacksRouter.get('/:id', verifyToken, (req: Request, res) => generalPackController.getById(req, res))
generalPacksRouter.patch('/:id', verifyToken, (req: Request, res) => generalPackController.update(req, res))
