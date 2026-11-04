import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { pool } from '../db/index.js'

const JWT_SECRET = process.env.JWT_SECRET || 'medu-app-secret-key-change-in-production'

export interface UserPayload {
  randId: string
  natcode: string
  fname: string
  lname: string
  role: {
    branch: string
    orgRandId: string
    orgPath: string[]
    orgName: string
    orgLocalId: string
    level: 'school' | 'district' | 'province' | 'hq'
  }
}

/** کاربر لاگین‌شده از طریق Gateway (session) — فقط شناسه و نقش‌ها از هدرها. */
export interface SessionUser {
  userId: number | string
  roles: string[]
}

export type AuthUser = UserPayload | SessionUser

export function isSessionUser(u: AuthUser): u is SessionUser {
  return 'userId' in u && 'roles' in u && !('randId' in u)
}

export interface AuthRequest extends Request {
  user?: AuthUser
}

export function getAccessLevel(path: string[]): 'school' | 'district' | 'province' | 'hq' {
  if (!path || path.length === 0) return 'school'

  const firstPath = path[0]
  const depth = (firstPath.match(/O/g) || []).length

  if (depth <= 1) return 'hq'
  if (depth === 2) return 'province'
  if (depth === 3) return 'district'
  return 'school'
}

export function generateToken(payload: UserPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' })
}

/**
 * احراز هویت: اول هدرهای X-User-Id و X-User-Roles از Gateway (session) را چک می‌کند؛
 * در غیر این صورت توکن Bearer را بررسی می‌کند.
 */
export function verifyToken(req: AuthRequest, res: Response, next: NextFunction) {
  const xUserId = req.headers['x-user-id']
  if (xUserId != null && xUserId !== '') {
    // const userId = parseInt(String(xUserId), 10)
    // if (!Number.isNaN(userId)) {
    const userId = Array.isArray(xUserId) ? String(xUserId[0] ?? '') : String(xUserId);
    if (userId) {
      const rolesHeader = req.headers['x-user-roles']
      const roles = typeof rolesHeader === 'string'
        ? rolesHeader.split(',').map((r) => r.trim()).filter(Boolean)
        : []
      req.user = { userId, roles }
      return next()
    }
  }

  // If Gateway session headers are missing, deny explicitly (avoid hanging requests).
  return res.status(401).json({
    ok: false,
    message: 'احراز هویت نشده. هدرهای Gateway (X-User-Id/X-User-Roles) ارسال نشده‌اند.',
  })

  // const authHeader = req.headers.authorization
  // if (!authHeader || !authHeader.startsWith('Bearer ')) {
  //   return res.status(401).json({
  //     ok: false,
  //     message: 'احراز هویت نشده. وارد شوید یا توکن ارسال کنید.',
  //   })
  // }

  // const token = authHeader.split(' ')[1]
  // try {
  //   const decoded = jwt.verify(token, JWT_SECRET) as UserPayload
  //   req.user = decoded
  //   next()
  // } catch {
  //   return res.status(401).json({
  //     ok: false,
  //     message: 'توکن نامعتبر یا منقضی شده',
  //   })
  // }
}

export function requireLevel(...allowedLevels: ('school' | 'district' | 'province' | 'hq')[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        ok: false,
        message: 'احراز هویت نشده',
      })
    }
    if (isSessionUser(req.user)) {
      return next()
    }
    if (!allowedLevels.includes(req.user.role.level)) {
      return res.status(403).json({
        ok: false,
        message: 'سطح دسترسی کافی ندارید',
      })
    }
    next()
  }
}

export async function getUserWithRole(natcode: string): Promise<UserPayload | null> {
  const currentYear = '1404'

  const result = await pool.query(
    `SELECT 
      p.rand_id,
      p.natcode,
      p.fname,
      p.lname,
      pop.branch,
      pop.or_rand_id,
      pop.or_path,
      o.name as org_name,
      o.local_id as org_local_id
    FROM entity.persons p
    JOIN upro.person_organ_profiles pop ON p.rand_id = pop.pr_rand_id
    JOIN entity.ir_organs o ON pop.or_rand_id = o.rand_id
    WHERE p.natcode = $1
      AND pop.status = 1
      AND (pop.meta->$2->>'status')::int = 1
    ORDER BY 
      CASE pop.branch 
        WHEN 'roles.admin' THEN 1 
        WHEN 'roles.expert' THEN 2 
        ELSE 3 
      END
    LIMIT 1`,
    [natcode, currentYear]
  )

  if (result.rows.length === 0) {
    return null
  }

  const row = result.rows[0]

  return {
    randId: row.rand_id,
    natcode: row.natcode,
    fname: row.fname,
    lname: row.lname,
    role: {
      branch: row.branch,
      orgRandId: row.or_rand_id,
      orgPath: row.or_path,
      orgName: row.org_name,
      orgLocalId: row.org_local_id,
      level: getAccessLevel(row.or_path),
    },
  }
}

export async function verifyPassword(natcode: string, password: string): Promise<boolean> {
  const bcrypt = await import('bcryptjs')

  const result = await pool.query(
    'SELECT password_hash FROM entity.persons WHERE natcode = $1',
    [natcode]
  )

  if (result.rows.length === 0 || !result.rows[0].password_hash) {
    return false
  }

  return bcrypt.default.compare(password, result.rows[0].password_hash)
}

export async function getAllUserRoles(userRandId: string): Promise<Array<{
  orgRandId: string
  orgPath: string[]
  orgName: string
  orgLocalId: string
  branch: string
  level: 'school' | 'district' | 'province' | 'hq'
}>> {
  const currentYear = '1404'

  const result = await pool.query(
    `SELECT 
      pop.or_rand_id,
      pop.or_path,
      pop.branch,
      o.name as org_name,
      o.local_id as org_local_id
    FROM upro.person_organ_profiles pop
    JOIN entity.ir_organs o ON pop.or_rand_id = o.rand_id
    WHERE pop.pr_rand_id = $1
      AND pop.status = 1
      AND (pop.meta->$2->>'status')::int = 1
    ORDER BY 
      CASE pop.branch 
        WHEN 'roles.admin' THEN 1 
        WHEN 'roles.expert' THEN 2 
        ELSE 3 
      END`,
    [userRandId, currentYear]
  )

  return result.rows.map(row => ({
    orgRandId: row.or_rand_id,
    orgPath: row.or_path,
    orgName: row.org_name,
    orgLocalId: row.org_local_id,
    branch: row.branch,
    level: getAccessLevel(row.or_path),
  }))
}
