import type { Request, Response } from 'express'
import * as unitActions from '../actions/unit.actions.js'

export class UnitController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await unitActions.listUnits(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /units:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست واحدها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.unitId ?? req.params.id
      const row = await unitActions.getUnitById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      res.json({ ok: true, data: unitActions.toUnitApi(row) })
    } catch (err) {
      console.error('GET /units/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت واحد' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await unitActions.createUnit(req.body as Record<string, unknown>)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در ایجاد واحد' })
        return
      }
      res.status(201).json({ ok: true, data: unitActions.toUnitApi(row) })
    } catch (err: unknown) {
      console.error('POST /units:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد واحد'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.unitId ?? req.params.id
      const unit = await unitActions.findUnitById(id)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!Object.keys(body).length) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await unitActions.updateUnit(unit.randid, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: unitActions.toUnitFromModel(row) })
    } catch (err) {
      console.error('PATCH /units/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی واحد' })
    }
  }

  async getBranches(req: Request, res: Response): Promise<void> {
    try {
      const unitId = req.params.unitId
      const unit = await unitActions.findUnitById(unitId)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const data = await unitActions.listBranches(unit.randid)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /units/:unitId/branches:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت شاخه‌ها' })
    }
  }

  async addBranch(req: Request, res: Response): Promise<void> {
    try {
      const unitId = req.params.unitId
      const unit = await unitActions.findUnitById(unitId)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const row = await unitActions.addBranch(unit.randid, req.body as Record<string, unknown>)
      res.status(201).json({ ok: true, data: unitActions.toBranchApi(row) })
    } catch (err: unknown) {
      console.error('POST /units/:unitId/branches:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id تکراری است'
        : 'خطا در ایجاد شاخه'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async getBranchById(req: Request, res: Response): Promise<void> {
    try {
      const unitId = req.params.unitId
      const branchId = req.params.branchId
      const unit = await unitActions.findUnitById(unitId)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const row = await unitActions.getBranchById(unit.randid, branchId)
      if (!row || row.nurandid !== unit.randid) {
        res.status(404).json({ ok: false, message: 'شاخه یافت نشد' })
        return
      }
      res.json({ ok: true, data: unitActions.toBranchApi(row) })
    } catch (err) {
      console.error('GET /units/:unitId/branches/:branchId:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت شاخه' })
    }
  }

  async updateBranch(req: Request, res: Response): Promise<void> {
    try {
      const unitId = req.params.unitId
      const branchId = req.params.branchId
      const unit = await unitActions.findUnitById(unitId)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const ref = await unitActions.findBranchByUnitAndId(unit.randid, branchId)
      if (!ref) {
        res.status(404).json({ ok: false, message: 'شاخه یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!Object.keys(body).length) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await unitActions.updateBranch(unit.randid, ref.randid, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: unitActions.toBranchApi(row) })
    } catch (err) {
      console.error('PATCH /units/:unitId/branches/:branchId:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی شاخه' })
    }
  }

  async deleteBranch(req: Request, res: Response): Promise<void> {
    try {
      const unitId = req.params.unitId
      const branchId = req.params.branchId
      const unit = await unitActions.findUnitById(unitId)
      if (!unit) {
        res.status(404).json({ ok: false, message: 'واحد یافت نشد' })
        return
      }
      const ok = await unitActions.deleteBranch(unit.randid, branchId)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'شاخه یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /units/:unitId/branches/:branchId:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف شاخه' })
    }
  }
}

export const unitController = new UnitController()
