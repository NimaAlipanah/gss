import type { Request, Response } from 'express'
import * as packsConfigActions from '../actions/packs-config.actions.js'

export class PacksConfigController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await packsConfigActions.listPacksConfig(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /packs-config:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست پیکربندی پک‌ها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const row = await packsConfigActions.getPacksConfigById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'پیکربندی یافت نشد' })
        return
      }
      res.json({ ok: true, data: packsConfigActions.toPacksConfigApi(row) })
    } catch (err) {
      console.error('GET /packs-config/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت پیکربندی' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await packsConfigActions.createPacksConfig(req.body as Record<string, unknown>)
      res.status(201).json({ ok: true, data: packsConfigActions.toPacksConfigApi(row) })
    } catch (err: unknown) {
      console.error('POST /packs-config:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد پیکربندی'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const config = await packsConfigActions.findPacksConfigById(id)
      if (!config) {
        res.status(404).json({ ok: false, message: 'پیکربندی یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!Object.keys(body).length) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await packsConfigActions.updatePacksConfig(config.randid, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: packsConfigActions.toPacksConfigApi(row) })
    } catch (err) {
      console.error('PATCH /packs-config/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی پیکربندی' })
    }
  }
}

export const packsConfigController = new PacksConfigController()
