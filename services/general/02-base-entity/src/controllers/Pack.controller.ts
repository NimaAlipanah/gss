import type { Request, Response } from 'express'
import * as packActions from '../actions/pack.actions.js'

export class PackController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await packActions.listPacks(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /packs:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست پک‌ها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const row = await packActions.getPackById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'پک یافت نشد' })
        return
      }
      res.json({ ok: true, data: packActions.toPackApi(row) })
    } catch (err) {
      console.error('GET /packs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت پک' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await packActions.createPack(req.body as Record<string, unknown>)
      res.status(201).json({ ok: true, data: packActions.toPackApi(row) })
    } catch (err: unknown) {
      console.error('POST /packs:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد پک'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id
      const pack = await packActions.findPackById(id)
      if (!pack) {
        res.status(404).json({ ok: false, message: 'پک یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!Object.keys(body).length) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await packActions.updatePack(pack.randid, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: packActions.toPackApi(row) })
    } catch (err) {
      console.error('PATCH /packs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی پک' })
    }
  }
}

export const packController = new PackController()
