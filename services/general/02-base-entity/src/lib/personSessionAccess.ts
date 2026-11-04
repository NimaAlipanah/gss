import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import type { AuthRequest, AuthUser } from '../middleware/auth.js'
import { isSessionUser } from '../middleware/auth.js'

/** پاسخ مبهم برای کلاینت — جزئیات فقط در لاگ سرور. */
export const PERSON_ACCESS_DENIED_MESSAGE = 'خطا در دریافت اطلاعات شخص'

export class PersonAccessDeniedError extends Error {
  readonly statusCode = 403

  constructor(detail?: string) {
    super(detail || 'person_access_denied')
    this.name = 'PersonAccessDeniedError'
  }
}

export class PersonListQueryDeniedError extends Error {
  readonly statusCode = 400

  constructor(detail?: string) {
    super(detail || 'person_list_query_denied')
    this.name = 'PersonListQueryDeniedError'
  }
}

export type CallerPerson = {
  randId: string
  natcode: string
  rowId: number
}

/**
 * هر نقش غیر از `roles.student` (با یا بدون @) = نشست پرسنلی/ادمین → دسترسی کامل.
 * فقط student (تزریقی والد یا UPRO دانش‌آموز) → محدود.
 */
export function isElevatedBaseEntityRoles(roles: string[] | undefined | null): boolean {
  if (!Array.isArray(roles) || roles.length === 0) return false
  for (const raw of roles) {
    const br = String(raw || '')
      .split('@')[0]
      ?.trim()
      .toLowerCase()
    if (!br) continue
    if (br === 'roles.student') continue
    return true
  }
  return false
}

export function sessionRolesFromAuthUser(user: AuthUser | undefined): string[] {
  if (!user) return []
  if (isSessionUser(user)) return Array.isArray(user.roles) ? user.roles : []
  const branch = user.role?.branch
  return branch ? [String(branch)] : []
}

export function isElevatedAuthUser(user: AuthUser | undefined): boolean {
  return isElevatedBaseEntityRoles(sessionRolesFromAuthUser(user))
}

/** مسیر نسبی زیر router `/persons` — مثلاً `/sync-from-inquiry` یا `/abc/family`. */
export function isAllowedRestrictedPersonWrite(method: string, routerPath: string): boolean {
  const m = String(method || 'GET').toUpperCase()
  const p = routerPath.startsWith('/') ? routerPath : `/${routerPath}`

  if (m === 'POST' && (p === '/sync-from-inquiry' || p === '/sync-address-from-inquiry')) {
    return true
  }

  // رابطهٔ خانوادگی فقط روی خود شخص (والد) — id در middleware چک می‌شود
  if (
    (m === 'POST' && /^\/[^/]+\/family\/?$/.test(p)) ||
    (m === 'PATCH' && /^\/[^/]+\/family\/[^/]+\/?$/.test(p)) ||
    (m === 'DELETE' && /^\/[^/]+\/family\/[^/]+\/?$/.test(p))
  ) {
    return true
  }

  return false
}

/** lookupهای محصولی که قبل از لینک family هم لازم‌اند (ویزارد پیش‌ثبت‌نام). */
export function isProductLookupPath(routerPath: string): boolean {
  const p = routerPath.startsWith('/') ? routerPath : `/${routerPath}`
  return (
    p === '/prereg-student-family' ||
    p === '/totalschool-students/lookup' ||
    p === '/stats/homo-birth-date-range' ||
    p === '/display-names'
  )
}

export function assertRestrictedListQuery(query: Record<string, unknown>): void {
  const search = query.search != null ? String(query.search).trim() : ''
  if (search) {
    throw new PersonListQueryDeniedError('restricted_list_search_forbidden')
  }
  const natcode = query.natcode != null ? String(query.natcode).trim() : ''
  const randId = query.rand_id != null ? String(query.rand_id).trim() : ''
  if (!natcode && !randId) {
    // status alone یا page alone — رد (پیام مبهم در controller)
    throw new PersonListQueryDeniedError('restricted_list_requires_identity')
  }
}

export async function resolveCallerPerson(userId: string): Promise<CallerPerson | null> {
  const id = String(userId || '').trim()
  if (!id) return null
  const rows = await sequelize.query<{ rand_id: string; natcode: string; row_id: number }>(
    `SELECT rand_id, natcode, row_id
     FROM entity.persons
     WHERE rand_id = $1 OR natcode = $1
     LIMIT 1`,
    { bind: [id], type: QueryTypes.SELECT },
  )
  const row = rows[0]
  if (!row?.rand_id) return null
  return {
    randId: String(row.rand_id),
    natcode: String(row.natcode ?? ''),
    rowId: Number(row.row_id),
  }
}

async function loadFamilyLinkedRandIds(callerRandId: string): Promise<Set<string>> {
  const out = new Set<string>([callerRandId])
  const asParent = await sequelize.query<{ family_rand_id: string }>(
    `SELECT family_rand_id
     FROM entity.persons_family
     WHERE rand_id = $1
       AND status = 1
       AND family_rand_id IS NOT NULL
       AND BTRIM(family_rand_id) <> ''`,
    { bind: [callerRandId], type: QueryTypes.SELECT },
  )
  for (const r of asParent) {
    if (r.family_rand_id) out.add(String(r.family_rand_id))
  }
  const asChild = await sequelize.query<{ rand_id: string }>(
    `SELECT rand_id
     FROM entity.persons_family
     WHERE family_rand_id = $1
       AND status = 1
       AND rand_id IS NOT NULL
       AND BTRIM(rand_id) <> ''`,
    { bind: [callerRandId], type: QueryTypes.SELECT },
  )
  for (const r of asChild) {
    if (r.rand_id) out.add(String(r.rand_id))
  }
  return out
}

export async function buildAllowedPersonKeys(caller: CallerPerson): Promise<Set<string>> {
  const randIds = await loadFamilyLinkedRandIds(caller.randId)
  const keys = new Set<string>()
  keys.add(caller.randId)
  keys.add(String(caller.rowId))
  if (caller.natcode) keys.add(caller.natcode)

  const linked = [...randIds].filter((id) => id !== caller.randId)
  if (linked.length === 0) return keys

  const rows = await sequelize.query<{ rand_id: string; natcode: string; row_id: number }>(
    `SELECT rand_id, natcode, row_id
     FROM entity.persons
     WHERE rand_id = ANY($1::text[])`,
    { bind: [linked], type: QueryTypes.SELECT },
  )
  for (const r of rows) {
    keys.add(String(r.rand_id))
    keys.add(String(r.row_id))
    if (r.natcode) keys.add(String(r.natcode))
  }
  return keys
}

export function personKeyAllowed(keys: Set<string>, personKey: string): boolean {
  const k = String(personKey || '').trim()
  if (!k) return false
  if (keys.has(k)) return true
  const digits = k.replace(/\D/g, '')
  if (digits && keys.has(digits)) return true
  return false
}

export async function assertCanReadPersonKey(caller: CallerPerson, personKey: string): Promise<void> {
  const keys = await buildAllowedPersonKeys(caller)
  if (!personKeyAllowed(keys, personKey)) {
    throw new PersonAccessDeniedError('read_not_in_family_scope')
  }
}

export async function assertCanWriteFamilyOnPerson(caller: CallerPerson, personKey: string): Promise<void> {
  const k = String(personKey || '').trim()
  if (
    k === caller.randId ||
    k === String(caller.rowId) ||
    (caller.natcode && (k === caller.natcode || k.replace(/\D/g, '') === caller.natcode))
  ) {
    return
  }
  throw new PersonAccessDeniedError('family_write_not_self')
}

export function getSessionUserId(req: AuthRequest): string | null {
  const u = req.user
  if (!u) return null
  if (isSessionUser(u)) return String(u.userId || '').trim() || null
  return String(u.randId || '').trim() || null
}

/** برای GETهای persons/:id* — پرسنل آزاد؛ student فقط خود و خانواده. */
export async function assertReadPersonAccess(req: AuthRequest, personKey: string): Promise<void> {
  if (isElevatedAuthUser(req.user)) return
  const userId = getSessionUserId(req)
  if (!userId) throw new PersonAccessDeniedError('missing_user')
  const caller = await resolveCallerPerson(userId)
  if (!caller) throw new PersonAccessDeniedError('caller_not_found')
  await assertCanReadPersonKey(caller, personKey)
}
