import type { Request, Response } from 'express'
import * as organActions from '../actions/organ.actions.js'

export class OrganController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const result = await organActions.listOrgans(req.query as Record<string, unknown>)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /organs:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست سازمان‌ها' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.organId ?? req.params.id
      const row = await organActions.getOrganById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'سازمان یافت نشد' })
        return
      }
      res.json({ ok: true, data: organActions.toOrganApi(row) })
    } catch (err) {
      console.error('GET /organs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت سازمان' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await organActions.createOrgan(req.body as Record<string, unknown>)
      res.status(201).json({ ok: true, data: organActions.toOrganApi(row) })
    } catch (err: unknown) {
      console.error('POST /organs:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'rand_id یا local_id تکراری است'
        : 'خطا در ایجاد سازمان'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.organId ?? req.params.id
      const organ = await organActions.findOrganById(id)
      if (!organ) {
        res.status(404).json({ ok: false, message: 'سازمان یافت نشد' })
        return
      }
      const row = await organActions.updateOrgan(organ.randid, req.body as Record<string, unknown>)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: organActions.toOrganApi(row) })
    } catch (err) {
      console.error('PATCH /organs/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی سازمان' })
    }
  }

  async getFinancial(req: Request, res: Response): Promise<void> {
    try {
      const organId = req.params.organId
      const organ = await organActions.findOrganById(organId)
      if (!organ) {
        res.status(404).json({ ok: false, message: 'سازمان یافت نشد' })
        return
      }
      const data = await organActions.getOrganFinancial(organ.randid)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/:organId/financial:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت دادهٔ مالی' })
    }
  }

  async addFinancial(req: Request, res: Response): Promise<void> {
    try {
      const organId = req.params.organId
      const organ = await organActions.findOrganById(organId)
      if (!organ) {
        res.status(404).json({ ok: false, message: 'سازمان یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!body.key || body.value === undefined) {
        res.status(400).json({ ok: false, message: 'key و value الزامی هستند' })
        return
      }
      const row = await organActions.addOrganFinancial(organ.randid, {
        key: String(body.key),
        value: body.value,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در افزودن رکورد مالی' })
        return
      }
      res.status(201).json({
        ok: true,
        data: {
          rowId: row.rowid,
          randId: row.randid,
          key: row.key,
          value: row.value,
          status: row.status,
          updatedAt: row.updatedat,
        },
      })
    } catch (err) {
      console.error('POST /organs/:organId/financial:', err)
      res.status(500).json({ ok: false, message: 'خطا در افزودن رکورد مالی' })
    }
  }

  async getHierarchy(req: Request, res: Response): Promise<void> {
    try {
      const { parentPath, userPath, userLevel, vocational_only, vocationalOnly, school_kind } =
        req.query as {
          parentPath?: string
          userPath?: string
          userLevel?: string
          vocational_only?: string
          vocationalOnly?: string
          school_kind?: string
        }
      const vocationalOnlyFlag = organActions.parseVocationalOnlyQuery({
        vocational_only,
        vocationalOnly,
        school_kind,
      })
      const effectivePath =
        (parentPath && typeof parentPath === 'string' ? parentPath : null) ??
        (userPath && typeof userPath === 'string' ? userPath : null) ??
        ((userLevel === 'hq' || userLevel === '0') ? 'IR2O2' : null)
      if (!effectivePath) {
        res.status(400).json({ ok: false, message: 'یکی از پارامترهای parentPath، userPath یا userLevel (hq/0) الزامی است' })
        return
      }
      const {
        cacheGetOrSet,
        organHierarchyRedisKey,
        setHttpCacheHeader,
        shouldBypassHttpCache,
        ttlGeneralHttpCacheSeconds,
      } = await import('../lib/redisHttpCache/index.js')
      const cacheKey = organHierarchyRedisKey({
        parentPath: typeof parentPath === 'string' ? parentPath : undefined,
        userPath: typeof userPath === 'string' ? userPath : undefined,
        userLevel: typeof userLevel === 'string' ? userLevel : undefined,
        vocationalOnly: vocationalOnlyFlag,
      })
      const { value: payload, fromCache } = await cacheGetOrSet(
        cacheKey,
        ttlGeneralHttpCacheSeconds(),
        async () => {
          const result = await organActions.getHierarchy({
            parentPath: effectivePath,
            vocationalOnly: vocationalOnlyFlag,
          })
          if ('error' in result) {
            return { error: result.error } as const
          }
          let items = (result.items as Record<string, unknown>[]).map((r) => ({
            randId: r.rand_id,
            localId: r.local_id,
            name: r.name,
            path: r.path,
          }))
          if (result.type === 'districts') {
            const paths = items.map((item) => String(item.path ?? '')).filter(Boolean)
            try {
              const counts = await organActions.getChildrenCountsByPaths(
                paths,
                result.basePath,
                vocationalOnlyFlag,
              )
              items = items.map((item) => ({
                ...item,
                childrenCount: counts[String(item.path ?? '')] ?? 0,
              }))
            } catch (countErr) {
              console.error('GET /organs/hierarchy childrenCount:', countErr)
            }
          }
          return { type: result.type, basePath: result.basePath, items }
        },
        { bypass: shouldBypassHttpCache(req) },
      )
      if (payload && typeof payload === 'object' && 'error' in payload && payload.error) {
        res.status(400).json({ ok: false, message: payload.error })
        return
      }
      setHttpCacheHeader(res, fromCache)
      res.json({ ok: true, data: payload })
    } catch (err) {
      console.error('GET /organs/hierarchy:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت سلسله‌مراتب' })
    }
  }

  async getChildrenCount(req: Request, res: Response): Promise<void> {
    try {
      const path = req.query.path
      if (!path || typeof path !== 'string') {
        res.status(400).json({ ok: false, message: 'پارامتر path الزامی است' })
        return
      }
      const vocationalOnlyFlag = organActions.parseVocationalOnlyQuery(req.query as Record<string, unknown>)
      const count = await organActions.getChildrenCount(path, vocationalOnlyFlag)
      res.json({ ok: true, data: { count } })
    } catch (err) {
      console.error('GET /organs/children-count:', err)
      res.status(500).json({ ok: false, message: 'خطا در شمارش' })
    }
  }

  /** GET /organs/by-local-ids?local_ids=11802110,96014916 — نام نمایشی با local_id (دسته‌ای) */
  async getByLocalIds(req: Request, res: Response): Promise<void> {
    try {
      const param = req.query.local_ids ?? req.query.localIds
      const localIds =
        typeof param === 'string'
          ? param.split(',').map((p) => p.trim()).filter(Boolean)
          : Array.isArray(param)
            ? param.map((p) => String(p).trim()).filter(Boolean)
            : []
      const data = await organActions.getOrganNamesByLocalIds(localIds)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/by-local-ids:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت نام سازمان‌ها' })
    }
  }

  /** GET /organs/local-ids-by-paths?paths=IR2O2,IR2O2O8 — کد واحد (local_id) به ازای مسیر */
  async getLocalIdsByPaths(req: Request, res: Response): Promise<void> {
    try {
      const pathsParam = req.query.paths
      const paths =
        typeof pathsParam === 'string'
          ? pathsParam.split(',').map((p) => p.trim()).filter(Boolean)
          : Array.isArray(pathsParam)
            ? pathsParam.map((p) => String(p).trim()).filter(Boolean)
            : []
      const data = await organActions.getOrganLocalIdsByPaths(paths)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/local-ids-by-paths:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت کد واحد سازمان‌ها' })
    }
  }

  /** GET /organs/details-by-paths?paths=... — رکورد کامل organ برای لیست مدارس (دسته‌ای) */
  async getDetailsByPaths(req: Request, res: Response): Promise<void> {
    try {
      const pathsParam = req.query.paths
      const paths =
        typeof pathsParam === 'string'
          ? pathsParam.split(',').map((p) => p.trim()).filter(Boolean)
          : Array.isArray(pathsParam)
            ? pathsParam.map((p) => String(p).trim()).filter(Boolean)
            : []
      const data = await organActions.getOrgansByPaths(paths)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/details-by-paths:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت جزئیات سازمان‌ها' })
    }
  }

  /** GET /organs/by-paths?paths=IR2O2,IR2O2O8 — برای برچسب سوییچر نقش (path → name) */
  async getByPaths(req: Request, res: Response): Promise<void> {
    try {
      const pathsParam = req.query.paths
      const paths =
        typeof pathsParam === 'string'
          ? pathsParam.split(',').map((p) => p.trim()).filter(Boolean)
          : Array.isArray(pathsParam)
            ? pathsParam.map((p) => String(p).trim()).filter(Boolean)
            : []
      const data = await organActions.getOrganNamesByPaths(paths)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/by-paths:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت نام سازمان‌ها' })
    }
  }

  /** GET /organs/school-profile?path=IR2O2O... — متادیتای مدرسه از sida2 */
  async getSchoolProfile(req: Request, res: Response): Promise<void> {
    try {
      const path = String((req.query as any)?.path ?? '').trim()
      if (!path) {
        res.status(400).json({ ok: false, message: 'پارامتر path الزامی است' })
        return
      }
      const data = await organActions.getSchoolProfileByPath(path)
      if (!data) {
        res.status(404).json({ ok: false, message: 'مدرسه یافت نشد' })
        return
      }
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/school-profile:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت پروفایل مدرسه' })
    }
  }

  /** GET /organs/vocational-check?paths=IR2O2O8OhO3w,... — آیا مسیر، هنرستان (فنی‌حرفه‌ای/کاردانش) است */
  async getVocationalCheck(req: Request, res: Response): Promise<void> {
    try {
      const pathsParam = req.query.paths ?? req.query.path
      const paths =
        typeof pathsParam === 'string'
          ? pathsParam.split(',').map((p) => p.trim()).filter(Boolean)
          : Array.isArray(pathsParam)
            ? pathsParam.map((p) => String(p).trim()).filter(Boolean)
            : []
      if (paths.length === 0) {
        res.status(400).json({ ok: false, message: 'پارامتر paths الزامی است' })
        return
      }
      const vocational = await organActions.filterVocationalSchoolPaths(paths)
      const data = Object.fromEntries(paths.map((p) => [p, vocational.has(p)]))
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /organs/vocational-check:', err)
      res.status(500).json({ ok: false, message: 'خطا در بررسی نوع مدرسه' })
    }
  }
}

export const organController = new OrganController()
