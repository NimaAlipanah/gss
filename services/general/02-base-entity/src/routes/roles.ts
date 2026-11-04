import { Router } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { roleController } from '../controllers/index.js'

export const rolesRouter = Router()

rolesRouter.get('/', verifyToken, (req: AuthRequest, res) => roleController.list(req, res))
rolesRouter.post('/', verifyToken, (req: AuthRequest, res) => roleController.create(req, res))
rolesRouter.get('/:id', verifyToken, (req, res) => roleController.getById(req, res))
rolesRouter.patch('/:id', verifyToken, (req, res) => roleController.update(req, res))
rolesRouter.delete('/:id', verifyToken, (req, res) => roleController.remove(req, res))
