import { Op, WhereOptions } from 'sequelize'
import { sequelize } from '../config/database.js'
import { PacksConfig, Pack } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { PacksConfigCreationAttributes } from '../models/PacksConfig.js'

type PacksConfigWithPack = PacksConfig & { Pack?: Pack | null }

function configWithPackToViewRow(row: PacksConfigWithPack): Record<string, unknown> {
  const t = row.get({ plain: true }) as unknown as Record<string, unknown>
  const pack = (row as PacksConfigWithPack).Pack
  const packJson = pack
    ? (pack.get ? (pack.get({ plain: true }) as unknown as Record<string, unknown>) : (pack as unknown as Record<string, unknown>))
    : null
  return {
    rowid: t.row_id,
    randid: t.rand_id,
    pack: t.pack,
    config: t.config,
    status: t.status,
    startdate: t.start_date,
    enddate: t.end_date,
    createdat: t.cr,
    updatedat: t.up,
    revisionsequence: t.rev_seq,
    report: t.report,
    cartable: t.cartable,
    packrowid: packJson?.row_id ?? null,
    packrandid: packJson?.rand_id ?? null,
    packcreatedat: packJson?.cr ?? null,
    packupdatedat: packJson?.up ?? null,
    packprrowid: packJson?.pr_row_id ?? null,
    packprrandid: packJson?.pr_rand_id ?? null,
    packstatus: packJson?.status ?? null,
    packmeta: packJson?.meta ?? null,
    packpath: packJson?.path ?? null,
    packunits: packJson?.units ?? null,
    packsettings: packJson?.settings ?? null,
    packaccesscontrol: packJson?.ac ?? null,
  }
}

function mapRow(r: Record<string, unknown>) {
  return {
    rowId: r.rowid,
    randId: r.randid,
    pack: r.pack,
    config: r.config,
    status: r.status,
    startDate: r.startdate,
    endDate: r.enddate,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    revisionSequence: r.revisionsequence,
    report: r.report,
    cartable: r.cartable,
    packRowId: r.packrowid,
    packRandId: r.packrandid,
    packCreatedAt: r.packcreatedat,
    packUpdatedAt: r.packupdatedat,
    packPrRowId: r.packprrowid,
    packPrRandId: r.packprrandid,
    packStatus: r.packstatus,
    packMeta: r.packmeta,
    packPath: r.packpath,
    packUnits: r.packunits,
    packSettings: r.packsettings,
    packAccessControl: r.packaccesscontrol,
  }
}

export async function findPacksConfigById(id: string): Promise<{ rowid: number; randid: string } | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await PacksConfig.findOne({ where, attributes: ['row_id', 'rand_id'] })
  if (!row) return null
  return { rowid: row.row_id, randid: row.rand_id }
}

export async function listPacksConfig(query: Record<string, unknown>) {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const pack_rand_id = query.pack_rand_id as string | undefined
  const start_date_from = query.start_date_from as string | undefined
  const start_date_to = query.start_date_to as string | undefined

  const whereConditions: unknown[] = []
  const replacements: Record<string, unknown> = {}

  if (status !== undefined && status !== '') {
    whereConditions.push({ status: Number(status) })
  }
  if (pack_rand_id) {
    replacements.pack_rand_id = pack_rand_id
    whereConditions.push(
      sequelize.literal('(rand_id = :pack_rand_id OR :pack_rand_id = ANY(pack))')
    )
  }
  if (start_date_from) {
    whereConditions.push({ start_date: { [Op.gte]: start_date_from } })
  }
  if (start_date_to) {
    whereConditions.push({ start_date: { [Op.lte]: start_date_to } })
  }

  const where =
    whereConditions.length > 0
      ? { [Op.and]: whereConditions }
      : undefined

  const { count: total, rows } = await PacksConfig.findAndCountAll({
    where: where as WhereOptions,
    replacements: Object.keys(replacements).length > 0 ? replacements : undefined,
    include: [{ model: Pack, as: 'Pack', required: false }],
    limit,
    offset,
    order: [['up', 'DESC']],
  })

  const data = rows.map((row) => mapRow(configWithPackToViewRow(row as PacksConfigWithPack)))
  return { data, pagination: { page, limit, total } }
}

export async function getPacksConfigById(id: string): Promise<Record<string, unknown> | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await PacksConfig.findOne({
    where,
    include: [{ model: Pack, as: 'Pack', required: false }],
  })
  if (!row) return null
  return configWithPackToViewRow(row as PacksConfigWithPack)
}

export async function createPacksConfig(body: Record<string, unknown>) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  return PacksConfig.create({
    rand_id,
    pack: (body.pack as string[]) ?? [],
    config: (body.config as Record<string, unknown>) ?? null,
    status: (body.status as number) ?? 1,
    start_date: body.start_date ? new Date(body.start_date as string) : new Date(),
    end_date: body.end_date ? new Date(body.end_date as string) : null,
    report: (body.report as Record<string, unknown>) ?? {},
    cartable: (body.cartable as Record<string, unknown>) ?? {},
  } as PacksConfigCreationAttributes)
}

export async function updatePacksConfig(randId: string, body: Record<string, unknown>) {
  const row = await PacksConfig.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.pack !== undefined) row.pack = (body.pack as string[]) ?? []
  if (body.config !== undefined) row.config = body.config as Record<string, unknown> | null
  if (body.status !== undefined) row.status = body.status as number
  if (body.start_date !== undefined) row.start_date = body.start_date ? new Date(body.start_date as string) : row.start_date
  if (body.end_date !== undefined) row.end_date = body.end_date ? new Date(body.end_date as string) : null
  if (body.report !== undefined) row.report = (body.report as Record<string, unknown>) ?? {}
  if (body.cartable !== undefined) row.cartable = (body.cartable as Record<string, unknown>) ?? {}
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export function toPacksConfigApi(row: Record<string, unknown> | PacksConfig) {
  if (row && typeof (row as PacksConfig).toJSON === 'function') {
    const r = ((row as unknown as PacksConfig).toJSON() as unknown) as Record<string, unknown>
    return {
      rowId: r.row_id,
      randId: r.rand_id,
      pack: r.pack,
      config: r.config,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      createdAt: r.cr,
      updatedAt: r.up,
      revisionSequence: r.rev_seq,
      report: r.report,
      cartable: r.cartable,
    }
  }
  return mapRow(row as Record<string, unknown>)
}
