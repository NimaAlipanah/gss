import type { Response, NextFunction } from 'express'
import type { AuthRequest } from './auth.js'
import {
  PERSON_ACCESS_DENIED_MESSAGE,
  PersonAccessDeniedError,
  assertCanWriteFamilyOnPerson,
  getSessionUserId,
  isAllowedRestrictedPersonWrite,
  isElevatedAuthUser,
  isProductLookupPath,
  resolveCallerPerson,
} from '../lib/personSessionAccess.js'

/**
 * برای نشست فقط-student: mutationهای عمومی persons را می‌بندد؛
 * GETهای حساسِ :id در controller با ownership چک می‌شوند.
 * مسیرهای sync و family روی خود شخص برای ویزارد پیش‌ثبت‌نام باز می‌مانند.
 */
export async function enforceRestrictedPersonMutations(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const method = String(req.method || 'GET').toUpperCase()
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next()
    }

    if (isElevatedAuthUser(req.user)) {
      return next()
    }

    const routerPath = req.path || '/'
    if (!isAllowedRestrictedPersonWrite(method, routerPath)) {
      console.warn('[person-access] write denied', { method, path: routerPath, userId: getSessionUserId(req) })
      res.status(403).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
      return
    }

    // family write فقط روی خود caller
    const familyMatch = routerPath.match(/^\/([^/]+)\/family(?:\/|$)/)
    if (familyMatch) {
      const userId = getSessionUserId(req)
      if (!userId) {
        res.status(403).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
        return
      }
      const caller = await resolveCallerPerson(userId)
      if (!caller) {
        res.status(403).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
        return
      }
      await assertCanWriteFamilyOnPerson(caller, decodeURIComponent(familyMatch[1]!))
    }

    return next()
  } catch (err) {
    if (err instanceof PersonAccessDeniedError) {
      res.status(err.statusCode).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
      return
    }
    console.error('[person-access] middleware error', err)
    res.status(403).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
  }
}

export {
  isProductLookupPath,
  isElevatedAuthUser,
  resolveCallerPerson,
  getSessionUserId,
  PERSON_ACCESS_DENIED_MESSAGE,
  PersonAccessDeniedError,
}
