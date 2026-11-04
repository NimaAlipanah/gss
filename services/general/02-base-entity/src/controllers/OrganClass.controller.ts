import type { Request, Response } from 'express'
import * as organClassActions from '../actions/organ-class.actions.js'

function toApi(row: { toJSON: () => Record<string, unknown> }) {
  const r = row.toJSON()
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    createdAt: r.cr,
    updatedAt: r.up,
    revisionSequence: r.rev_seq,
    status: r.status,
    name: r.name,
    path: r.path,
    orRandId: r.or_rand_id,
    orPath: r.or_path,
    meta: r.meta,
  }
}

export class OrganClassController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await organClassActions.listOrganClasses(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /organ-classes:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست طبقات سازمان' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.organClassId ?? req.params.id
      const row = await organClassActions.getOrganClassByPk(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'طبقه یافت نشد' })
        return
      }
      res.json({ ok: true, data: toApi(row) })
    } catch (err) {
      console.error('GET /organ-classes/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت طبقه' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const { name, path, or_rand_id, or_path, meta, status, rand_id } = req.body
      const row = await organClassActions.createOrganClass({
        name: name ?? null,
        path: path ?? null,
        or_rand_id: or_rand_id ?? null,
        or_path: or_path ?? null,
        meta: meta ?? null,
        status: status ?? 1,
        rand_id: rand_id ?? undefined,
      })
      res.status(201).json({ ok: true, data: toApi(row) })
    } catch (err: unknown) {
      console.error('POST /organ-classes:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد طبقه'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.organClassId ?? req.params.id
      const existing = await organClassActions.getOrganClassByPk(id)
      if (!existing) {
        res.status(404).json({ ok: false, message: 'طبقه یافت نشد' })
        return
      }
      const { name, path, or_rand_id, or_path, meta, status } = req.body
      const row = await organClassActions.updateOrganClass(existing.rand_id, {
        name,
        path,
        or_rand_id,
        or_path,
        meta,
        status,
      })
      if (!row) {
        res.status(404).json({ ok: false, message: 'طبقه یافت نشد' })
        return
      }
      res.json({ ok: true, data: toApi(row) })
    } catch (err) {
      console.error('PATCH /organ-classes/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی طبقه' })
    }
  }
}

export const organClassController = new OrganClassController()
