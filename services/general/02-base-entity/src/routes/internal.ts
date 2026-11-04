/**
 * مسیرهای داخلی برای فراخوانی از سرویس‌های دیگر (مثلاً IAM در زمان تایید درخواست).
 * با هدر X-Internal-Secret احراز می‌شود.
 */
import { Router, Request, Response } from 'express'
import * as profileActions from '../actions/profile.actions.js'
import { PersonOrganProfile } from '../models/PersonOrganProfile.js'
import { internalLookupRouter } from './internalLookup.js'

const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || 'change-me-internal'

function internalAuth(req: Request, res: Response, next: () => void) {
  const secret = req.headers['x-internal-secret']
  if (secret !== INTERNAL_SECRET) {
    res.status(403).json({ ok: false, message: 'Forbidden' })
    return
  }
  next()
}

export const internalRouter = Router()
internalRouter.use(internalAuth)
internalRouter.use('/lookup', internalLookupRouter)

/** ایجاد پروفایل شخص-سازمان (فراخوانی از IAM پس از تایید درخواست) */
internalRouter.post('/profiles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    if (!body.pr_rand_id || !body.or_rand_id) {
      res.status(400).json({ ok: false, message: 'pr_rand_id و or_rand_id الزامی هستند' })
      return
    }
    const row = await profileActions.createProfile({
      pr_rand_id: String(body.pr_rand_id),
      or_rand_id: String(body.or_rand_id),
      branch: body.branch ? String(body.branch) : 'default',
      or_path: Array.isArray(body.or_path) ? body.or_path : undefined,
      status: body.status != null ? Number(body.status) : 1,
      start_date: typeof body.start_date === 'string' ? body.start_date : undefined,
      meta: (body.meta as Record<string, unknown>) ?? undefined,
    })
    res.status(201).json({
      ok: true,
      data: profileActions.toProfileApi(row as PersonOrganProfile & { Organ: { name: string } }),
    })
  } catch (err) {
    console.error('Internal POST /profiles:', err)
    res.status(500).json({ ok: false, message: 'خطا در ایجاد پروفایل' })
  }
})
