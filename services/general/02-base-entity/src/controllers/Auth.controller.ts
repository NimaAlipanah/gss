import type { Request, Response } from 'express'
import {
  verifyPassword,
  getUserWithRole,
  generateToken,
  isSessionUser,
  type AuthRequest,
} from '../middleware/auth.js'
import * as authActions from '../actions/auth.actions.js'

export class AuthController {
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { natcode, password } = req.body
      if (!natcode || !password) {
        res.status(400).json({ ok: false, message: 'کد ملی و رمز عبور الزامی است' })
        return
      }
      const isValid = await verifyPassword(natcode, password)
      if (!isValid) {
        res.status(401).json({ ok: false, message: 'کد ملی یا رمز عبور اشتباه است' })
        return
      }
      const user = await getUserWithRole(natcode)
      if (!user) {
        res.status(401).json({
          ok: false,
          message: 'نقش فعالی برای این کاربر در سال تحصیلی جاری یافت نشد',
        })
        return
      }
      const token = generateToken(user)
      res.json({
        ok: true,
        message: 'ورود موفق',
        data: { token, user },
      })
    } catch (err) {
      console.error('Login error:', err)
      res.status(500).json({ ok: false, message: 'خطا در ورود به سیستم' })
    }
  }

  me(req: AuthRequest, res: Response): void {
    res.json({ ok: true, data: req.user })
  }

  logout(_req: AuthRequest, res: Response): void {
    res.json({ ok: true, message: 'خروج موفق' })
  }

  async mySchools(req: AuthRequest, res: Response): Promise<void> {
    try {
      const user = req.user!
      if (isSessionUser(user)) {
        res.json({ ok: true, data: [] })
        return
      }
      const schools = await authActions.getMySchools(user)
      res.json({ ok: true, data: schools })
    } catch (err) {
      console.error('Error fetching my schools:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست مدارس' })
    }
  }
}

export const authController = new AuthController()
