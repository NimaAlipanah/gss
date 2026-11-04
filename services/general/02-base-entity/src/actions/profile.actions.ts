import { Op, literal, type WhereOptions } from 'sequelize'
import { sequelize } from '../config/database.js'
import models, { PersonOrganProfile } from '../models/index.js'
import { invalidateStudentProfileScopeRoleCacheForPerson } from '../lib/redisHttpCache/baseEntityCacheKeys.js'

export type ListProfilesOrganScope = 'province' | 'district'

export interface ListProfilesParams {
  pr_rand_id?: string
  or_rand_id?: string
  branch?: string
  /** پیشوند کامل branch — مثلاً apps.pre-register → LIKE 'apps.pre-register%' */
  branch_prefix?: string
  /**
   * شناسهٔ دامنهٔ اپ (بدون پیشوند apps.) — مثلاً pre-register
   * → apps.pre-register% یا pre-register.% (برای IAM/UPRO رایج)
   */
  branch_base?: string
  /** همراه با organ_scope — فیلتر سطح استان/منطقه روی ستون or_path */
  organ_path?: string
  organ_scope?: ListProfilesOrganScope
  status?: number
  page?: number
  limit?: number
}

export interface ProfileApi {
  rowId: number
  prRandId: string | null
  orRandId: string | null
  organName?: string
  orPath: string[] | null
  branch: string
  status: number
  startDate: string | null
  endDate: string | null
  meta: Record<string, unknown> | null
  createdAt: string | null
}

/** الگوهای LIKE برای branch_base (slug دامنه، بدون وابستگی به نام اپ خاص). */
export function branchBaseLikePatterns(base: string): string[] {
  const slug = String(base || '').trim().toLowerCase()
  if (!slug || /[%_]/.test(slug)) return []
  return [`apps.${slug}%`, `${slug}.%`]
}

function toProfileApi(row: PersonOrganProfile & { Organ: { name: string } }): ProfileApi {
  return {
    rowId: row.row_id,
    prRandId: row.pr_rand_id,
    orRandId: row.or_rand_id,
    organName: row.Organ?.name ?? undefined,
    orPath: row.or_path,
    branch: row.branch,
    status: row.status ?? 1,
    startDate: row.start_date ? new Date(row.start_date).toISOString().slice(0, 10) : null,
    endDate: row.end_date ? new Date(row.end_date).toISOString().slice(0, 10) : null,
    meta: row.meta,
    createdAt: row.cr ? new Date(row.cr).toISOString() : null,
  }
}

export async function listProfiles(params: ListProfilesParams) {
  const {
    pr_rand_id,
    or_rand_id,
    branch,
    branch_prefix,
    branch_base,
    organ_path,
    organ_scope,
    status,
    page = 1,
    limit = 50,
  } = params

  const conditions: WhereOptions[] = []
  if (pr_rand_id) conditions.push({ pr_rand_id })
  if (or_rand_id) conditions.push({ or_rand_id })
  if (status != null) conditions.push({ status })

  if (branch) {
    conditions.push({ branch })
  } else if (branch_prefix) {
    const prefix = String(branch_prefix).trim()
    if (prefix) {
      conditions.push({ branch: { [Op.like]: `${prefix}%` } })
    }
  } else if (branch_base) {
    const patterns = branchBaseLikePatterns(branch_base)
    if (patterns.length === 1) {
      conditions.push({ branch: { [Op.like]: patterns[0] } })
    } else if (patterns.length > 1) {
      conditions.push({
        [Op.or]: patterns.map((p) => ({ branch: { [Op.like]: p } })),
      })
    }
  }

  const op = organ_path?.trim()
  if (op && (organ_scope === 'province' || organ_scope === 'district')) {
    const esc = sequelize.escape(op)
    if (organ_scope === 'province') {
      conditions.push(
        literal(
          `(or_path IS NOT NULL AND cardinality(or_path) = 1 AND or_path[1] = ${esc})`,
        ) as WhereOptions,
      )
    } else {
      // منطقه: تخصیص HQ معمولاً یک segment است (مثلاً {IR2O2O8Oh})؛ دادهٔ قدیمی دو segment دارد.
      conditions.push(
        literal(
          `(or_path IS NOT NULL AND (
            (cardinality(or_path) = 1 AND or_path[1] = ${esc})
            OR (cardinality(or_path) >= 2 AND or_path[cardinality(or_path)] = ${esc})
          ))`,
        ) as WhereOptions,
      )
    }
  }

  const narrowOrder =
    Boolean(branch) ||
    Boolean(branch_prefix) ||
    Boolean(branch_base) ||
    Boolean(op && organ_scope)

  const where: WhereOptions =
    conditions.length === 0 ? {} : conditions.length === 1 ? conditions[0]! : { [Op.and]: conditions }

  const offset = (page - 1) * limit
  const order: [string, string][] = narrowOrder ? [['row_id', 'DESC']] : [['row_id', 'ASC']]
  const { count: total, rows } = await PersonOrganProfile.findAndCountAll({
    where,
    order,
    limit: Math.min(limit, 100),
    offset,
    include: [
      {
        model: models.Organ,
        as: 'Organ',
        attributes: ['rand_id', 'name'],
      },
    ],
  })
  return {
    data: rows.map((row) => toProfileApi(row as PersonOrganProfile & { Organ: { name: string } })),
    pagination: { page, limit, total },
  }
}

export async function getProfileByPk(id: number): Promise<PersonOrganProfile | null> {
  return PersonOrganProfile.findByPk(id)
}

function normalizeOrganPathKey(path: string): string {
  return String(path || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
}

/** آیا or_path همان واحد سازمانی (استان/منطقه) را نشان می‌دهد؟ */
export function profileMatchesOrganPath(
  orPath: string[] | null | undefined,
  organPath: string,
): boolean {
  const organ = normalizeOrganPathKey(organPath)
  if (!organ || !Array.isArray(orPath) || orPath.length === 0) return false
  const segments = orPath.map((s) => normalizeOrganPathKey(s))
  if (segments.length === 1) return segments[0] === organ
  return segments[segments.length - 1] === organ
}

export function organPathKeyFromOrPath(orPath: string[] | null | undefined): string {
  if (!Array.isArray(orPath) || orPath.length === 0) return ''
  return normalizeOrganPathKey(orPath[orPath.length - 1] ?? '')
}

export async function findProfileAtOrganScope(params: {
  pr_rand_id: string
  or_rand_id: string
  branch: string
  organ_path: string
}): Promise<PersonOrganProfile | null> {
  const rows = await PersonOrganProfile.findAll({
    where: {
      pr_rand_id: params.pr_rand_id,
      or_rand_id: params.or_rand_id,
      branch: params.branch,
    },
    order: [['row_id', 'DESC']],
  })
  return rows.find((r) => profileMatchesOrganPath(r.or_path, params.organ_path)) ?? null
}

export type AssignProfileResult =
  | { kind: 'created'; row: PersonOrganProfile }
  | { kind: 'reactivated'; row: PersonOrganProfile }
  | { kind: 'already_active'; row: PersonOrganProfile }

export async function assignProfileAtOrgan(body: {
  pr_rand_id: string
  or_rand_id: string
  branch: string
  or_path?: string[] | null
  status?: number
  start_date?: string | null
  meta?: Record<string, unknown> | null
}): Promise<AssignProfileResult> {
  const orPath = body.or_path ?? []
  const organPath = organPathKeyFromOrPath(orPath)
  const targetStatus = body.status ?? 1

  if (organPath) {
    const existing = await findProfileAtOrganScope({
      pr_rand_id: body.pr_rand_id,
      or_rand_id: body.or_rand_id,
      branch: body.branch,
      organ_path: organPath,
    })
    if (existing) {
      if (existing.status === 1) {
        return { kind: 'already_active', row: existing }
      }
      existing.status = targetStatus
      if (orPath.length > 0) existing.or_path = orPath
      if (body.start_date) existing.start_date = new Date(body.start_date)
      else if (!existing.start_date) existing.start_date = new Date('2025-01-01')
      if (body.meta !== undefined) existing.meta = body.meta
      await existing.save()
      await invalidateStudentProfileScopeRoleCacheForPerson(body.pr_rand_id)
      return { kind: 'reactivated', row: existing }
    }
  }

  const row = await PersonOrganProfile.create({
    pr_rand_id: body.pr_rand_id,
    or_rand_id: body.or_rand_id,
    branch: body.branch,
    or_path: orPath,
    status: targetStatus,
    start_date: body.start_date ? new Date(body.start_date) : new Date('2025-01-01'),
    meta: body.meta ?? null,
    up_by: 'system',
    up_ip: 'no',
  })
  await invalidateStudentProfileScopeRoleCacheForPerson(body.pr_rand_id)
  return { kind: 'created', row }
}

export async function createProfile(body: {
  pr_rand_id: string
  or_rand_id: string
  branch: string
  or_path?: string[] | null
  status?: number
  start_date?: string | null
  meta?: Record<string, unknown> | null
}) {
  const result = await assignProfileAtOrgan(body)
  if (result.kind === 'already_active') {
    const err = new Error('PROFILE_ALREADY_ACTIVE') as Error & { code?: string; row?: PersonOrganProfile }
    err.code = 'PROFILE_ALREADY_ACTIVE'
    err.row = result.row
    throw err
  }
  return result.row
}

export async function updateProfile(
  id: number,
  body: Partial<{
    pr_rand_id: string
    or_rand_id: string
    branch: string
    or_path: string[] | null
    status: number
    meta: Record<string, unknown> | null
  }>
) {
  const row = await PersonOrganProfile.findByPk(id)
  if (!row) return null
  if (body.pr_rand_id !== undefined) row.pr_rand_id = body.pr_rand_id
  if (body.or_rand_id !== undefined) row.or_rand_id = body.or_rand_id
  if (body.branch !== undefined) row.branch = body.branch
  if (body.or_path !== undefined) row.or_path = body.or_path
  if (body.status !== undefined) row.status = body.status
  if (body.meta !== undefined) row.meta = body.meta
  await row.save()
  if (row.pr_rand_id) await invalidateStudentProfileScopeRoleCacheForPerson(row.pr_rand_id)
  return row
}

export async function deleteProfile(id: number): Promise<boolean> {
  const row = await PersonOrganProfile.findByPk(id)
  const prRandId = row?.pr_rand_id ? String(row.pr_rand_id).trim() : ''
  const n = await PersonOrganProfile.destroy({ where: { row_id: id } })
  if (n > 0 && prRandId) await invalidateStudentProfileScopeRoleCacheForPerson(prRandId)
  return n > 0
}

export { toProfileApi }
