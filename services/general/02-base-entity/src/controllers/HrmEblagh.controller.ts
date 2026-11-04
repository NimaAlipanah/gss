import type { Request, Response } from 'express'
import * as hrmEblaghActions from '../actions/hrmEblaghMoalemNemone.actions.js'
import { parseHrmEblaghLookupQuery } from '../lib/hrmEblaghMoalemNemone.js'

function readInput(req: Request): Record<string, unknown> {
  const query = (req.query ?? {}) as Record<string, unknown>
  const body = (req.body ?? {}) as Record<string, unknown>
  return { ...query, ...body }
}

export class HrmEblaghController {
  async lookupMoalemNemone(req: Request, res: Response): Promise<void> {
    try {
      const parsed = parseHrmEblaghLookupQuery(readInput(req))
      const data = await hrmEblaghActions.lookupHrmEblaghMoalemNemone(parsed)
      res.json({ ok: true, data })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در دریافت ابلاغ‌های HRM'
      const status = /الزامی است/.test(message) ? 400 : 500
      if (status >= 500) {
        console.error('hrm eblagh-moalem-nemone lookup:', err)
      }
      res.status(status).json({ ok: false, message })
    }
  }
}

export const hrmEblaghController = new HrmEblaghController()
