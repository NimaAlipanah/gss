import { Op, WhereOptions } from 'sequelize'
import { sequelize } from '../config/database.js'
import { GeneralPack } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { GeneralPackCreationAttributes } from '../models/GeneralPack.js';

export async function findGeneralPackById(id: string): Promise<{ rowid: number; randid: string } | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await GeneralPack.findOne({ where, attributes: ['row_id', 'rand_id'] })
  if (!row) return null
  return { rowid: row.row_id, randid: row.rand_id }
}

export async function listGeneralPacks(query: Record<string, unknown>) {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const pr_rand_id = query.pr_rand_id as string | undefined
  const path_prefix = query.path as string | undefined

  const whereConditions: unknown[] = []
  const replacements: Record<string, unknown> = {}

  if (status !== undefined && status !== '') {
    whereConditions.push({ status: Number(status) })
  }
  if (pr_rand_id) {
    whereConditions.push({ pr_rand_id })
  }
  if (path_prefix) {
    replacements.path_prefix = `${path_prefix}%`
    whereConditions.push(
      sequelize.literal('(path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] LIKE :path_prefix)')
    )
  }

  const where =
    whereConditions.length > 0
      ? { [Op.and]: whereConditions }
      : undefined

  const { count: total, rows } = await GeneralPack.findAndCountAll({
    where: where as WhereOptions,
    replacements: Object.keys(replacements).length > 0 ? replacements : undefined,
    limit,
    offset,
    order: [['up', 'DESC']],
  })

  const data = rows.map((r) => toGeneralPackApi(r))
  return { data, pagination: { page, limit, total } }
}

export async function getGeneralPackById(id: string): Promise<GeneralPack | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  return GeneralPack.findOne({ where })
}

export async function createGeneralPack(body: Record<string, unknown>) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  return GeneralPack.create({
    rand_id,
    pr_row_id: (body.pr_row_id as number) ?? null,
    pr_rand_id: (body.pr_rand_id as string) ?? null,
    path: (body.path as string[] | null) ?? null,
    units: (body.units as number[] | undefined) ?? [],
    settings: (body.settings as Record<string, unknown>) ?? {},
    meta: (body.meta as Record<string, unknown>) ?? null,
    status: (body.status as number) ?? 1,
  } as GeneralPackCreationAttributes)
}

export async function updateGeneralPack(randId: string, body: Record<string, unknown>) {
  const row = await GeneralPack.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.pr_row_id !== undefined) row.pr_row_id = body.pr_row_id as number | null
  if (body.pr_rand_id !== undefined) row.pr_rand_id = body.pr_rand_id as string | null
  if (body.path !== undefined) row.path = body.path as string[] | null
  if (body.units !== undefined) row.units = (body.units as number[]) ?? []
  if (body.settings !== undefined) row.settings = (body.settings as Record<string, unknown>) ?? {}
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.status !== undefined) row.status = body.status as number
  await row.save()
  return row
}

export function toGeneralPackApi(row: Record<string, unknown> | GeneralPack) {
  if (row && typeof (row as GeneralPack).toJSON === 'function') {
    const r = ((row as unknown as GeneralPack).toJSON() as unknown) as Record<string, unknown>
    return {
      rowId: r.row_id,
      randId: r.rand_id,
      createdAt: r.cr,
      updatedAt: r.up,
      prRowId: r.pr_row_id,
      prRandId: r.pr_rand_id,
      status: r.status,
      meta: r.meta,
      path: r.path,
      units: r.units,
      settings: r.settings,
    }
  }
  const r = row as Record<string, unknown>
  return {
    rowId: r.rowid,
    randId: r.randid,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    prRowId: r.prrowid,
    prRandId: r.prrandid,
    status: r.status,
    meta: r.meta,
    path: r.path,
    units: r.units,
    settings: r.settings,
  }
}
