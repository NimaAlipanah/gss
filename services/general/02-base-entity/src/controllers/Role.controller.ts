import type { Request, Response } from 'express'
import * as roleActions from '../actions/role.actions.js'

function mapRoleToApi(row: { toJSON: () => Record<string, unknown> }) {
  const r = row.toJSON()
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    createdAt: r.cr,
    revSeq: r.rev_seq,
    updatedAt: r.up,
    status: r.status,
    startDate: r.start_date,
    endDate: r.end_date,
    name: r.name,
    title: r.title,
    path: r.path,
    branch: r.branch,
    meta: r.meta,
    scope: r.scope,
  }
}

export class RoleController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await roleActions.listRoles(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /roles:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست نقش‌ها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.roleId ?? req.params.id
      const row = await roleActions.getRoleByPk(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'نقش یافت نشد' })
        return
      }
      res.json({ ok: true, data: mapRoleToApi(row) })
    } catch (err) {
      console.error('GET /roles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت نقش' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const { name, title, path, branch, scope, start_date, end_date, meta, status, rand_id } = req.body
      if (!name || typeof name !== 'string' || !scope || typeof scope !== 'string') {
        res.status(400).json({ ok: false, message: 'name و scope الزامی هستند' })
        return
      }
      const row = await roleActions.createRole({
        name,
        title: title ?? null,
        path: path ?? null,
        branch: branch ?? null,
        scope,
        start_date: start_date ?? null,
        end_date: end_date ?? null,
        meta: meta ?? null,
        status: status ?? 1,
        rand_id: rand_id ?? undefined,
      })
      res.status(201).json({ ok: true, data: mapRoleToApi(row) })
    } catch (err: unknown) {
      console.error('POST /roles:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد نقش'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.roleId ?? req.params.id
      const existing = await roleActions.getRoleById(id)
      if (!existing) {
        res.status(404).json({ ok: false, message: 'نقش یافت نشد' })
        return
      }
      const { name, title, path, branch, scope, start_date, end_date, meta, status } = req.body
      const row = await roleActions.updateRole(existing.randId, {
        name,
        title,
        path,
        branch,
        scope,
        start_date,
        end_date,
        meta,
        status,
      })
      if (!row) {
        res.status(404).json({ ok: false, message: 'نقش یافت نشد' })
        return
      }
      res.json({ ok: true, data: mapRoleToApi(row) })
    } catch (err) {
      console.error('PATCH /roles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی نقش' })
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.roleId ?? req.params.id
      const ok = await roleActions.deleteRole(id)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'نقش یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /roles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف نقش' })
    }
  }
}

export const roleController = new RoleController()
