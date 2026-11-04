import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { OrganClass } from '../models/index.js'
import { generateRandId, paginationParams } from '../lib/utils.js'

const ORGAN_CLASS_TABLE = 'entity.ir_organ_class'

export async function listOrganClasses(query: Record<string, unknown>) {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const or_rand_id = query.or_rand_id as string | undefined
  const path_prefix = query.path as string | undefined

  const conditions: string[] = ['1=1']
  const params: unknown[] = []
  let idx = 1
  if (status !== undefined && status !== '') {
    conditions.push(`status = $${idx++}`)
    params.push(status)
  }
  if (or_rand_id) {
    conditions.push(`orrandid = $${idx++}`)
    params.push(or_rand_id)
  }
  if (path_prefix) {
    conditions.push(`(path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] LIKE $${idx})`)
    params.push(`${path_prefix}%`)
    idx++
  }
  const where = conditions.join(' AND ')

  const [countRow] = await sequelize.query<{ total: string }>(
    `SELECT COUNT(*)::int AS total FROM ${ORGAN_CLASS_TABLE} WHERE ${where}`,
    { bind: params, type: QueryTypes.SELECT }
  )
  const total = Number(countRow?.total ?? 0)
  params.push(limit, offset)
  const rows = await sequelize.query<Record<string, unknown>>(
    `SELECT
       row_id AS rowid,
       rand_id AS randid,
       cr AS createdat,
       up AS updatedat,
       rev_seq AS revisionsequence,
       status,
       name,
       path,
       or_rand_id AS orrandid,
       or_path AS orpath,
       meta
     FROM ${ORGAN_CLASS_TABLE} WHERE ${where} ORDER BY up DESC LIMIT $${idx} OFFSET $${idx + 1}`,
    { bind: params, type: QueryTypes.SELECT }
  )
  const data = rows.map((r) => ({
    rowId: r.rowid,
    randId: r.randid,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    revisionSequence: r.revisionsequence,
    status: r.status,
    name: r.name,
    path: r.path,
    orRandId: r.orrandid,
    orPath: r.orpath,
    meta: r.meta,
  }))
  return { data, pagination: { page, limit, total } }
}

export async function getOrganClassByPk(id: string) {
  const isNum = /^\d+$/.test(id)
  if (isNum) return OrganClass.findByPk(parseInt(id, 10))
  return OrganClass.findOne({ where: { rand_id: id } })
}

export async function createOrganClass(body: {
  name?: string | null
  path?: string[] | null
  or_rand_id?: string | null
  or_path?: string[] | null
  meta?: unknown
  status?: number
  rand_id?: string
}) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  return OrganClass.create({
    rand_id,
    name: (body.name && String(body.name).trim()) || '',
    path: body.path ?? null,
    or_rand_id: body.or_rand_id ?? null,
    or_path: body.or_path ?? null,
    meta: (body.meta as Record<string, unknown>) ?? null,
    status: body.status ?? 1,
  })
}

export async function updateOrganClass(randId: string, body: Partial<{
  name: string
  path: string[] | null
  or_rand_id: string | null
  or_path: string[] | null
  meta: unknown
  status: number
}>) {
  const row = await OrganClass.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.name !== undefined) row.name = body.name
  if (body.path !== undefined) row.path = body.path
  if (body.or_rand_id !== undefined) row.or_rand_id = body.or_rand_id
  if (body.or_path !== undefined) row.or_path = body.or_path
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.status !== undefined) row.status = body.status
  await row.save()
  return row
}
