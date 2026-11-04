import type { Request, Response } from 'express'
import * as profileActions from '../actions/profile.actions.js'
import { PersonOrganProfile } from '../models/PersonOrganProfile.js'

export class ProfileController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const {
        pr_rand_id,
        or_rand_id,
        branch,
        branch_prefix,
        branch_base,
        organ_path,
        organ_scope,
        status,
        page,
        limit,
      } = req.query
      const scopeRaw = organ_scope != null ? String(organ_scope) : undefined
      const organScope =
        scopeRaw === 'province' || scopeRaw === 'district' ? scopeRaw : undefined
      const result = await profileActions.listProfiles({
        pr_rand_id: pr_rand_id as string | undefined,
        or_rand_id: or_rand_id as string | undefined,
        branch: branch as string | undefined,
        branch_prefix: branch_prefix as string | undefined,
        branch_base: branch_base != null ? String(branch_base) : undefined,
        organ_path: organ_path != null ? String(organ_path) : undefined,
        organ_scope: organScope,
        status: status != null ? parseInt(String(status), 10) : undefined,
        page: page != null ? parseInt(String(page), 10) : undefined,
        limit: limit != null ? parseInt(String(limit), 10) : undefined,
      })
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /profiles:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست پروفایل‌ها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10)
      if (Number.isNaN(id)) {
        res.status(400).json({ ok: false, message: 'شناسه نامعتبر' })
        return
      }
      const row = await profileActions.getProfileByPk(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'پروفایل یافت نشد' })
        return
      }
      res.json({ ok: true, data: profileActions.toProfileApi(row as PersonOrganProfile & { Organ: { name: string } }) })
    } catch (err) {
      console.error('GET /profiles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت پروفایل' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as Record<string, unknown>
      if (!body.pr_rand_id || !body.or_rand_id || !body.branch) {
        res.status(400).json({ ok: false, message: 'pr_rand_id، or_rand_id و branch الزامی هستند' })
        return
      }
      const payload = {
        pr_rand_id: String(body.pr_rand_id),
        or_rand_id: String(body.or_rand_id),
        branch: String(body.branch),
        or_path: Array.isArray(body.or_path) ? (body.or_path as string[]) : undefined,
        status: body.status != null ? Number(body.status) : undefined,
        start_date: typeof body.start_date === 'string' ? body.start_date : undefined,
        meta: (body.meta as Record<string, unknown>) ?? undefined,
      }
      const result = await profileActions.assignProfileAtOrgan(payload)
      const row = result.row as PersonOrganProfile & { Organ?: { name: string } }

      if (result.kind === 'already_active') {
        const scopeRaw = body.organ_scope != null ? String(body.organ_scope) : ''
        const scopeLabel =
          scopeRaw === 'province' ? 'استان' : scopeRaw === 'district' ? 'منطقه' : 'استان/منطقه'
        res.status(409).json({
          ok: false,
          code: 'PROFILE_ALREADY_ACTIVE',
          message: `این شخص قبلاً این نقش را در این ${scopeLabel} به‌صورت فعال دارد.`,
          data: profileActions.toProfileApi(row as PersonOrganProfile & { Organ: { name: string } }),
        })
        return
      }

      const message =
        result.kind === 'reactivated'
          ? 'این نقش قبلاً غیرفعال بود و اکنون دوباره فعال شد.'
          : 'نقش کاربر با موفقیت ثبت شد.'
      const statusCode = result.kind === 'created' ? 201 : 200
      res.status(statusCode).json({
        ok: true,
        message,
        data: profileActions.toProfileApi(row as PersonOrganProfile & { Organ: { name: string } }),
      })
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'PROFILE_ALREADY_ACTIVE') {
        res.status(409).json({
          ok: false,
          code: 'PROFILE_ALREADY_ACTIVE',
          message: 'این شخص قبلاً این نقش را در این استان/منطقه به‌صورت فعال دارد.',
        })
        return
      }
      console.error('POST /profiles:', err)
      res.status(500).json({ ok: false, message: 'خطا در ایجاد پروفایل' })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10)
      if (Number.isNaN(id)) {
        res.status(400).json({ ok: false, message: 'شناسه نامعتبر' })
        return
      }
      const body = req.body as Record<string, unknown>
      const row = await profileActions.updateProfile(id, {
        pr_rand_id: body.pr_rand_id as string | undefined,
        or_rand_id: body.or_rand_id as string | undefined,
        branch: body.branch as string | undefined,
        or_path: body.or_path as string[] | undefined,
        status: body.status != null ? Number(body.status) : undefined,
        meta: body.meta as Record<string, unknown> | undefined,
      })
      if (!row) {
        res.status(404).json({ ok: false, message: 'پروفایل یافت نشد' })
        return
      }
      res.json({ ok: true, data: profileActions.toProfileApi(row as PersonOrganProfile & { Organ: { name: string } }) })
    } catch (err) {
      console.error('PATCH /profiles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی پروفایل' })
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10)
      if (Number.isNaN(id)) {
        res.status(400).json({ ok: false, message: 'شناسه نامعتبر' })
        return
      }
      const ok = await profileActions.deleteProfile(id)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'پروفایل یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /profiles/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف پروفایل' })
    }
  }
}

export const profileController = new ProfileController()
