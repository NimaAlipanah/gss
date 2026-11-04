import type { Request, Response } from 'express'
import * as generalPackActions from '../actions/general-pack.actions.js'

export class GeneralPackController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await generalPackActions.listGeneralPacks(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /general-packs:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست پک‌های عمومی' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const row = await generalPackActions.getGeneralPackById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'پک عمومی یافت نشد' })
        return
      }
      res.json({ ok: true, data: generalPackActions.toGeneralPackApi(row) })
    } catch (err) {
      console.error('GET /general-packs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت پک عمومی' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await generalPackActions.createGeneralPack(req.body as Record<string, unknown>)
      res.status(201).json({ ok: true, data: generalPackActions.toGeneralPackApi(row) })
    } catch (err: unknown) {
      console.error('POST /general-packs:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد پک عمومی'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const pack = await generalPackActions.findGeneralPackById(id)
      if (!pack) {
        res.status(404).json({ ok: false, message: 'پک عمومی یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!Object.keys(body).length) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await generalPackActions.updateGeneralPack(pack.randid, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: generalPackActions.toGeneralPackApi(row) })
    } catch (err) {
      console.error('PATCH /general-packs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی پک عمومی' })
    }
  }
}

export const generalPackController = new GeneralPackController()
