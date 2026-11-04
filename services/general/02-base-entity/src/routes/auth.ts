import { Router } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { authController } from '../controllers/index.js'

export const authRouter = Router()

authRouter.post('/login', (req, res) => authController.login(req, res))
authRouter.get('/me', verifyToken, (req: AuthRequest, res) => authController.me(req, res))
authRouter.post('/logout', verifyToken, (req: AuthRequest, res) => authController.logout(req, res))
authRouter.get('/my-schools', verifyToken, (req: AuthRequest, res) => authController.mySchools(req, res))
