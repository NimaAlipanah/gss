import { Router } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { profileController } from '../controllers/index.js'

export const profilesRouter = Router()

profilesRouter.get('/', verifyToken, (req, res) => profileController.list(req, res))
profilesRouter.get('/:id', verifyToken, (req, res) => profileController.getById(req, res))
profilesRouter.post('/', verifyToken, (req, res) => profileController.create(req, res))
profilesRouter.patch('/:id', verifyToken, (req, res) => profileController.update(req, res))
profilesRouter.delete('/:id', verifyToken, (req, res) => profileController.remove(req, res))
