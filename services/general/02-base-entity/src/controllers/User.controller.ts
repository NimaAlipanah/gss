import type { Request, Response } from 'express'
import * as userActions from '../actions/user.actions.js'

export class UserController {
  async getByIds(req: Request, res: Response): Promise<void> {
    try {
      const idsParam = req.query.ids as string
      if (!idsParam || typeof idsParam !== 'string') {
        res.status(400).json({
          ok: false,
          message: 'پارامتر ids الزامی است (مقادیر با کاما جدا شوند)',
        })
        return
      }
      const ids = idsParam
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
      if (ids.length === 0) {
        res.json({ ok: true, data: [] })
        return
      }
      if (ids.length > 100) {
        res.status(400).json({ ok: false, message: 'حداکثر ۱۰۰ شناسه در هر درخواست' })
        return
      }
      const data = await userActions.getUsersByIds(ids)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('Error fetching users by ids:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت اطلاعات کاربران' })
    }
  }
}

export const userController = new UserController()
