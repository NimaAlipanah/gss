import { Op, WhereOptions } from 'sequelize'
import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Pack, Person } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { PackCreationAttributes } from '../models/Pack.js'

const VIEW = 'entity.packsview'

export async function findPackById(id: string): Promise<{ rowid: number; randid: string } | null> {
  const [row] = await sequelize.query<{ rowid: number; randid: string }>(
    `SELECT rowid, randid FROM ${VIEW} WHERE ${isRowId(id) ? 'rowid = :id' : 'randid = :id'}`,
    { replacements: { id: isRowId(id) ? parseInt(id, 10) : id }, type: QueryTypes.SELECT }
  )
  return row ?? null
}

type PackWithPerson = Pack & { Person?: Person | null }

function packWithPersonToViewRow(row: PackWithPerson): Record<string, unknown> {
  const p = row.get({ plain: true }) as unknown as Record<string, unknown>
  const person = (row as PackWithPerson).Person
  const personJson = person
    ? (person.get ? (person.get({ plain: true }) as unknown as Record<string, unknown>) : (person as unknown as Record<string, unknown>))
    : null
  return {
    rowid: p.row_id,
    randid: p.rand_id,
    createdat: p.cr,
    updatedat: p.up,
    revisionsequence: p.rev_seq,
    prrowid: p.pr_row_id,
    prrandid: p.pr_rand_id,
    status: p.status,
    meta: p.meta,
    path: p.path,
    units: p.units,
    settings: p.settings,
    accesscontrol: p.ac,
    personrowid: personJson?.row_id ?? null,
    personcreatedat: personJson?.cr ?? null,
    personrevisionsequence: personJson?.rev_seq ?? null,
    personupdatedat: personJson?.up ?? null,
    personnationalname: personJson?.natname ?? null,
    personnationalcode: personJson?.natcode ?? null,
    personfirstname: personJson?.fname ?? null,
    personlastname: personJson?.lname ?? null,
    personfathername: personJson?.father_name ?? null,
    personsource: personJson?.source ?? null,
    personaltrandid: personJson?.alt_rand_id ?? null,
    personstatus: personJson?.status ?? null,
  }
}

export async function listPacks(query: Record<string, unknown>) {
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

  const { count: total, rows } = await Pack.findAndCountAll({
    where: where as WhereOptions,
    replacements: Object.keys(replacements).length > 0 ? replacements : undefined,
    include: [{ model: Person, as: 'Person', required: false }],
    limit,
    offset,
    order: [['up', 'DESC']],
  })

  const data = rows.map((row) => mapPackRow(packWithPersonToViewRow(row as PackWithPerson)))
  return { data, pagination: { page, limit, total } }
}

export async function getPackById(id: string): Promise<Record<string, unknown> | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Pack.findOne({
    where,
    include: [{ model: Person, as: 'Person', required: false }],
  })
  if (!row) return null
  return packWithPersonToViewRow(row as PackWithPerson)
}

export async function createPack(body: Record<string, unknown>) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  return Pack.create({
    rand_id,
    pr_row_id: (body.pr_row_id as number) ?? null,
    pr_rand_id: (body.pr_rand_id as string) ?? null,
    path: (body.path as string[] | null) ?? null,
    units: (body.units as number[] | undefined) ?? [],
    settings: (body.settings as Record<string, unknown>) ?? {},
    ac: (body.ac as Record<string, unknown>) ?? null,
    meta: (body.meta as Record<string, unknown>) ?? null,
    status: (body.status as number) ?? 1,
  } as PackCreationAttributes)
}

export async function updatePack(randId: string, body: Record<string, unknown>) {
  const row = await Pack.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.pr_row_id !== undefined) row.pr_row_id = body.pr_row_id as number | null
  if (body.pr_rand_id !== undefined) row.pr_rand_id = body.pr_rand_id as string | null
  if (body.path !== undefined) row.path = body.path as string[] | null
  if (body.units !== undefined) row.units = (body.units as number[]) ?? []
  if (body.settings !== undefined) row.settings = (body.settings as Record<string, unknown>) ?? {}
  if (body.ac !== undefined) row.ac = body.ac as Record<string, unknown> | null
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.status !== undefined) row.status = body.status as number
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

function mapPackRow(r: Record<string, unknown>) {
  return {
    rowId: r.rowid,
    randId: r.randid,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    revisionSequence: r.revisionsequence,
    prRowId: r.prrowid,
    prRandId: r.prrandid,
    status: r.status,
    meta: r.meta,
    path: r.path,
    units: r.units,
    settings: r.settings,
    accessControl: r.accesscontrol,
    personRowId: r.personrowid,
    personCreatedAt: r.personcreatedat,
    personRevisionSequence: r.personrevisionsequence,
    personUpdatedAt: r.personupdatedat,
    personNationalName: r.personnationalname,
    personNationalCode: r.personnationalcode,
    personFirstName: r.personfirstname,
    personLastName: r.personlastname,
    personFatherName: r.personfathername,
    personSource: r.personsource,
    personAltRandId: r.personaltrandid,
    personStatus: r.personstatus,
  }
}

export function toPackApi(row: Record<string, unknown> | Pack) {
  if (row && typeof (row as Pack).toJSON === 'function') {
    const r = ((row as unknown as Pack).toJSON() as unknown) as Record<string, unknown>
    return {
      rowId: r.row_id,
      randId: r.rand_id,
      createdAt: r.cr,
      updatedAt: r.up,
      revisionSequence: r.rev_seq,
      prRowId: r.pr_row_id,
      prRandId: r.pr_rand_id,
      status: r.status,
      meta: r.meta,
      path: r.path,
      units: r.units,
      settings: r.settings,
      accessControl: r.ac,
    }
  }
  return mapPackRow(row as Record<string, unknown>)
}
