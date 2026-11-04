import { Router } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { organClassController } from '../controllers/index.js'

export const organClassesRouter = Router()

organClassesRouter.get('/', verifyToken, (req: AuthRequest, res) => organClassController.list(req, res))
organClassesRouter.post('/', verifyToken, (req: AuthRequest, res) => organClassController.create(req, res))
organClassesRouter.get('/:id', verifyToken, (req, res) => organClassController.getById(req, res))
organClassesRouter.patch('/:id', verifyToken, (req, res) => organClassController.update(req, res))
