/**
 * منابع HRM در base-entity (خواندنی).
 * احراز: Gateway headers از طریق verifyToken.
 */
import { Router, type Request } from 'express'
import { verifyToken } from '../middleware/auth.js'
import { hrmEblaghController } from '../controllers/HrmEblagh.controller.js'

export const hrmRouter = Router()

/**
 * ابلاغ معلم نمونه — سال تحصیلی جاری (جدول سالانهٔ HRM).
 *
 * Query (حداقل یکی):
 *   ?prRandId=tda:...
 *   ?nationalId=0012345678
 *   ?employeeId=26249548
 *
 * آرایه هم پذیرفته می‌شود (تکرار پارامتر یا CSV در body برای POST).
 */
hrmRouter.get('/eblagh-moalem-nemone', verifyToken, (req: Request, res) =>
  hrmEblaghController.lookupMoalemNemone(req, res),
)

hrmRouter.post('/eblagh-moalem-nemone/lookup', verifyToken, (req: Request, res) =>
  hrmEblaghController.lookupMoalemNemone(req, res),
)
