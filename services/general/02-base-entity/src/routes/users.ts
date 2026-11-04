import { Router, Request } from 'express'
import { userController } from '../controllers/index.js'

export const usersRouter = Router()

usersRouter.get('/by-ids', (req: Request, res) => userController.getByIds(req, res))
