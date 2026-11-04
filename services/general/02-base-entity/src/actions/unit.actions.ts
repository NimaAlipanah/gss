import { Op, WhereOptions } from 'sequelize'
import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Unit, UnitBranch, Person } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { UnitCreationAttributes } from '../models/Unit.js'
import { UnitBranchCreationAttributes } from '../models/UnitBranch.js'

const UNITS_VIEW = 'entity.unitsview'
const BRANCH_VIEW = 'entity.unitsbranchview'

type UnitWithPerson = Unit & { Person?: Person | null }


export async function findUnitById(id: string): Promise<{ rowid: number; randid: string } | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Unit.findOne({ where, attributes: ['row_id', 'rand_id'] })
  if (!row) return null
  return { rowid: row.row_id, randid: row.rand_id }
}

export async function listUnits(query: Record<string, unknown>) {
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

  const { count: total, rows } = await Unit.findAndCountAll({
    where: where as WhereOptions,
    replacements: Object.keys(replacements).length > 0 ? replacements : undefined,
    include: [{ model: Person, as: 'Person', required: false }],
    limit,
    offset,
    order: [['up', 'DESC']],
  })

  const data = rows.map((row) => mapUnitRow(unitWithPersonToViewRow(row as UnitWithPerson)))
  return { data, pagination: { page, limit, total } }
}

export async function getUnitById(id: string): Promise<Record<string, unknown> | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Unit.findOne({
    where,
    include: [{ model: Person, as: 'Person', required: false }],
  })
  if (!row) return null
  return unitWithPersonToViewRow(row as UnitWithPerson)
}

export async function createUnit(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  const version =
    body.version != null && String(body.version).trim() !== ''
      ? (body.version as string)
      : generateRandId()
  const row = await Unit.create({
    rand_id,
    pr_row_id: (body.pr_row_id as number) ?? null,
    pr_rand_id: (body.pr_rand_id as string) ?? null,
    path: (body.path as string[] | null) ?? null,
    content: (body.content as Record<string, unknown>) ?? {},
    meta: (body.meta as Record<string, unknown>) ?? null,
    version,
    status: (body.status as number) ?? 1,
  } as UnitCreationAttributes)
  return unitWithPersonToViewRow(row as UnitWithPerson)
}

export async function updateUnit(randId: string, body: Record<string, unknown>) {
  const row = await Unit.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.pr_row_id !== undefined) row.pr_row_id = body.pr_row_id as number | null
  if (body.pr_rand_id !== undefined) row.pr_rand_id = body.pr_rand_id as string | null
  if (body.path !== undefined) row.path = body.path as string[] | null
  if (body.content !== undefined) row.content = (body.content as Record<string, unknown>) ?? {}
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.version !== undefined) row.version = body.version as string | null
  if (body.status !== undefined) row.status = body.status as number
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export async function listBranches(unitRandId: string) {
  const rows = await UnitBranch.findAll({
    where: { nu_rand_id: unitRandId },
    include: [
      { model: Unit, as: 'Unit', required: false },
      { model: Person, as: 'Person', required: false },
    ],
    order: [['row_id', 'ASC']],
  })
  return rows.map((row) => mapBranchRow(branchWithUnitAndPersonToViewRow(row as UnitBranchWithUnitAndPerson)))
}

export async function addBranch(unitRandId: string, body: Record<string, unknown>) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  const row = await UnitBranch.create({
    rand_id,
    nu_rand_id: unitRandId,
    pr_rand_id: (body.pr_rand_id as string) ?? null,
    content: (body.content as Record<string, unknown>) ?? null,
    meta: (body.meta as Record<string, unknown>) ?? null,
    version: (body.version as string) ?? null,
    status: (body.status as number) ?? 1,
  } as UnitBranchCreationAttributes)
  return row
}

export async function getBranchById(
  unitRandId: string,
  branchId: string
): Promise<Record<string, unknown> | null> {
  const where = isRowId(branchId)
    ? { nu_rand_id: unitRandId, row_id: parseInt(branchId, 10) }
    : { nu_rand_id: unitRandId, rand_id: branchId }
  const row = await UnitBranch.findOne({
    where,
    include: [
      { model: Unit, as: 'Unit', required: false },
      { model: Person, as: 'Person', required: false },
    ],
  })
  if (!row) return null
  return branchWithUnitAndPersonToViewRow(row as UnitBranchWithUnitAndPerson)
}

export async function updateBranch(unitRandId: string, branchRandId: string, body: Record<string, unknown>) {
  const row = await UnitBranch.findOne({ where: { rand_id: branchRandId, nu_rand_id: unitRandId } })
  if (!row) return null
  if (body.pr_rand_id !== undefined) row.pr_rand_id = body.pr_rand_id as string | null
  if (body.content !== undefined) row.content = body.content as Record<string, unknown> | null
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.version !== undefined) row.version = body.version as string | null
  if (body.status !== undefined) row.status = body.status as number
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export async function deleteBranch(unitRandId: string, branchId: string): Promise<boolean> {
  const where = isRowId(branchId)
    ? { nu_rand_id: unitRandId, row_id: parseInt(branchId, 10) }
    : { nu_rand_id: unitRandId, rand_id: branchId }
  const deleted = await UnitBranch.destroy({ where })
  return deleted > 0
}

export async function findBranchByUnitAndId(unitRandId: string, branchId: string): Promise<{ randid: string } | null> {
  const where = isRowId(branchId)
    ? { nu_rand_id: unitRandId, row_id: parseInt(branchId, 10) }
    : { nu_rand_id: unitRandId, rand_id: branchId }
  const row = await UnitBranch.findOne({ where, attributes: ['rand_id'] })
  return row ? { randid: row.rand_id } : null
}

export function toUnitApi(row: Record<string, unknown>) {
  return mapUnitRow(row)
}

export function toUnitFromModel(row: Unit) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    createdAt: r.cr,
    updatedAt: r.up,
    prRowId: r.pr_row_id,
    prRandId: r.pr_rand_id,
    status: r.status,
    content: r.content,
    meta: r.meta,
    path: r.path,
    version: r.version,
    revisionSequence: r.rev_seq,
  }
}

export function toBranchApi(row: Record<string, unknown> | UnitBranch) {
  if (row && typeof (row as UnitBranch).toJSON === 'function') {
    const r = ((row as unknown as UnitBranch).toJSON() as unknown) as Record<string, unknown>
    return {
      rowId: r.row_id,
      randId: r.rand_id,
      nuRandId: r.nu_rand_id,
      createdAt: r.cr,
      updatedAt: r.up,
      prRandId: r.pr_rand_id,
      status: r.status,
      content: r.content,
      meta: r.meta,
      version: r.version,
      revisionSequence: r.rev_seq,
    }
  }
  return mapBranchRow(row as Record<string, unknown>)
}






function unitWithPersonToViewRow(row: UnitWithPerson): Record<string, unknown> {
  const u = row.get({ plain: true }) as unknown as Record<string, unknown>
  const person = (row as UnitWithPerson).Person
  const personJson = person
    ? (person.get ? (person.get({ plain: true }) as unknown as Record<string, unknown>) : (person as unknown as Record<string, unknown>))
    : null
  return {
    rowid: u.row_id,
    randid: u.rand_id,
    createdat: u.cr,
    updatedat: u.up,
    prrowid: u.pr_row_id,
    prrandid: u.pr_rand_id,
    status: u.status,
    content: u.content,
    meta: u.meta,
    path: u.path,
    version: u.version,
    revisionsequence: u.rev_seq,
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



type UnitBranchWithUnitAndPerson = UnitBranch & { Unit?: Unit | null; Person?: Person | null }

function branchWithUnitAndPersonToViewRow(row: UnitBranchWithUnitAndPerson): Record<string, unknown> {
  const b = row.get({ plain: true }) as unknown as Record<string, unknown>
  const unit = (row as UnitBranchWithUnitAndPerson).Unit
  const unitJson = unit
    ? (unit.get ? (unit.get({ plain: true }) as unknown as Record<string, unknown>) : (unit as unknown as Record<string, unknown>))
    : null
  const person = (row as UnitBranchWithUnitAndPerson).Person
  const personJson = person
    ? (person.get ? (person.get({ plain: true }) as unknown as Record<string, unknown>) : (person as unknown as Record<string, unknown>))
    : null
  return {
    rowid: b.row_id,
    randid: b.rand_id,
    nurandid: b.nu_rand_id,
    createdat: b.cr,
    updatedat: b.up,
    prrandid: b.pr_rand_id,
    status: b.status,
    content: b.content,
    meta: b.meta,
    version: b.version,
    revisionsequence: b.rev_seq,
    unitrowid: unitJson?.row_id ?? null,
    unitrandid: unitJson?.rand_id ?? null,
    unitcreatedat: unitJson?.cr ?? null,
    unitupdatedat: unitJson?.up ?? null,
    unitparentrowid: unitJson?.pr_row_id ?? null,
    unitparentrandid: unitJson?.pr_rand_id ?? null,
    unitstatus: unitJson?.status ?? null,
    unitcontent: unitJson?.content ?? null,
    unitmeta: unitJson?.meta ?? null,
    path: unitJson?.path ?? null,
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

function mapBranchRow(r: Record<string, unknown>) {
  return {
    rowId: r.rowid,
    randId: r.randid,
    nuRandId: r.nurandid,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    prRandId: r.prrandid,
    status: r.status,
    content: r.content,
    meta: r.meta,
    version: r.version,
    revisionSequence: r.revisionsequence,
    unitRowId: r.unitrowid,
    unitRandId: r.unitrandid,
    unitCreatedAt: r.unitcreatedat,
    unitUpdatedAt: r.unitupdatedat,
    unitParentRowId: r.unitparentrowid,
    unitParentRandId: r.unitparentrandid,
    unitStatus: r.unitstatus,
    unitContent: r.unitcontent,
    unitMeta: r.unitmeta,
    path: r.path,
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


function mapUnitRow(r: Record<string, unknown>) {
  return {
    rowId: r.rowid,
    randId: r.randid,
    createdAt: r.createdat,
    updatedAt: r.updatedat,
    prRowId: r.prrowid,
    prRandId: r.prrandid,
    status: r.status,
    content: r.content,
    meta: r.meta,
    path: r.path,
    version: r.version,
    revisionSequence: r.revisionsequence,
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
