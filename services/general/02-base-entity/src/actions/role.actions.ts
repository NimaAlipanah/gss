import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Role } from '../models/index.js'
import { generateRandId, paginationParams } from '../lib/utils.js'

const ROLE_TABLE = 'entity.ir_roles'

export interface ListRolesParams {
  page?: number
  limit?: number
  status?: string
  branch?: string
  scope?: string
  path?: string
}

export interface ListRolesResult {
  data: Array<{
    rowId: number
    randId: string
    createdAt?: string
    revSeq?: number
    updatedAt?: string
    status: number
    startDate?: string | null
    endDate?: string | null
    name: string
    title?: string | null
    path?: string[] | null
    branch?: string | null
    meta?: unknown
    scope: string
  }>
  pagination: { page: number; limit: number; total: number }
}

export async function listRoles(query: Record<string, unknown>): Promise<ListRolesResult> {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const branch = query.branch as string | undefined
  const scope = query.scope as string | undefined
  const path_prefix = query.path as string | undefined

  const conditions: string[] = ['1=1']
  const params: unknown[] = []
  let idx = 1
  if (status !== undefined && status !== '') {
    conditions.push(`status = $${idx++}`)
    params.push(status)
  }
  if (branch) {
    conditions.push(`branch = $${idx++}`)
    params.push(branch)
  }
  if (scope) {
    conditions.push(`scope = $${idx++}`)
    params.push(scope)
  }
  if (path_prefix) {
    conditions.push(`(path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] LIKE $${idx})`)
    params.push(`${path_prefix}%`)
    idx++
  }
  const where = conditions.join(' AND ')

  const [countRows] = await sequelize.query<{ total: string }>(
    `SELECT COUNT(*)::int AS total FROM ${ROLE_TABLE} WHERE ${where}`,
    { bind: params, type: QueryTypes.SELECT }
  )
  const total = Number(countRows?.total ?? 0)

  params.push(limit, offset)
  const rows = await sequelize.query<Record<string, unknown>>(
    `SELECT
       row_id AS rowid,
       rand_id AS randid,
       cr AS createdat,
       rev_seq AS revseq,
       up AS updatedat,
       status,
       start_date AS startdate,
       end_date AS enddate,
       name,
       title,
       path,
       branch,
       meta,
       scope
     FROM ${ROLE_TABLE} WHERE ${where} ORDER BY up DESC LIMIT $${idx} OFFSET $${idx + 1}`,
    { bind: params, type: QueryTypes.SELECT }
  )

  const data = rows.map((r) => ({
    rowId: r.rowid as number,
    randId: r.randid as string,
    createdAt: r.createdat as string | undefined,
    revSeq: r.revseq as number | undefined,
    updatedAt: r.updatedat as string | undefined,
    status: r.status as number,
    startDate: r.startdate as string | null | undefined,
    endDate: r.enddate as string | null | undefined,
    name: r.name as string,
    title: r.title as string | null | undefined,
    path: r.path as string[] | null | undefined,
    branch: r.branch as string | null | undefined,
    meta: r.meta,
    scope: r.scope as string,
  }))

  return { data, pagination: { page, limit, total } }
}

export async function getRoleById(id: string): Promise<{ rowId: number; randId: string } | null> {
  const isNum = /^\d+$/.test(id)
  const [row] = await sequelize.query<{ rowid: number; randid: string }>(
    `SELECT row_id AS rowid, rand_id AS randid FROM entity.ir_roles WHERE ${isNum ? 'row_id = :id' : 'rand_id = :id'}`,
    { replacements: { id: isNum ? parseInt(id, 10) : id }, type: QueryTypes.SELECT }
  )
  return row ? { rowId: row.rowid, randId: row.randid } : null
}

export async function getRoleByPk(id: string) {
  const isNum = /^\d+$/.test(id)
  if (isNum) {
    return Role.findByPk(parseInt(id, 10))
  }
  return Role.findOne({ where: { rand_id: id } })
}

export async function createRole(body: {
  name: string
  title?: string | null
  path?: string[] | null
  branch?: string | null
  scope: string
  start_date?: string | null
  end_date?: string | null
  meta?: unknown
  status?: number
  rand_id?: string
}) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  const row = await Role.create({
    rand_id,
    name: body.name.trim(),
    title: body.title ?? null,
    path: body.path ?? null,
    branch: body.branch ?? null,
    scope: body.scope.trim(),
    start_date: body.start_date ? new Date(body.start_date) : null,
    end_date: body.end_date ? new Date(body.end_date) : null,
    meta: (body.meta as Record<string, unknown>) ?? null,
    status: body.status ?? 1,
  })
  return row
}

export async function updateRole(randId: string, body: Partial<{
  name: string
  title: string | null
  path: string[] | null
  branch: string | null
  scope: string
  start_date: string | null
  end_date: string | null
  meta: unknown
  status: number
}>) {
  const row = await Role.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.name !== undefined) row.name = body.name
  if (body.title !== undefined) row.title = body.title
  if (body.path !== undefined) row.path = body.path
  if (body.branch !== undefined) row.branch = body.branch
  if (body.scope !== undefined) row.scope = body.scope
  if (body.start_date !== undefined) row.start_date = body.start_date ? new Date(body.start_date) : null
  if (body.end_date !== undefined) row.end_date = body.end_date ? new Date(body.end_date) : null
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.status !== undefined) row.status = body.status
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export async function deleteRole(id: string): Promise<boolean> {
  const isNum = /^\d+$/.test(id)
  const where = isNum ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const n = await Role.destroy({ where })
  return n > 0
}
