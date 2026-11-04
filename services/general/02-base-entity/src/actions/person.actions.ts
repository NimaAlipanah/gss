import { QueryTypes, Op, WhereOptions, type Transaction } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Person, PersonAddress, PersonContact, PersonDemographic, PersonFamily, PersonProfession } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { schoolGradeSelectionFromPopMetaList } from '../lib/uproYearMeta.js'

export {
  schoolGradeFromPopMetaList,
  schoolGradeSelectionFromPopMetaList,
} from '../lib/uproYearMeta.js'

const PERSONS_TABLE = 'entity.persons'
const SENSITIVE_DEMOGRAPHIC_KEYS = ['disability', 'ethnicity_language', 'economic_proxy', 'migration']

/** بدون ستون cr — روی DBهای قدیمی‌تر تست که alter_base_entity.sql اجرا نشده هنوز cr ندارند. */
const PERSONS_HOMO_READ_SQL = `SELECT row_id, rand_id, rev_seq, up, gender, birth_date, birth_meta, status
  FROM entity.persons_homo WHERE rand_id = :rand_id LIMIT 1`

export async function readPersonHomoByRandId(
  randId: string,
  opts?: { transaction?: Transaction },
): Promise<Record<string, unknown> | null> {
  const rows = await sequelize.query<Record<string, unknown>>(PERSONS_HOMO_READ_SQL, {
    replacements: { rand_id: randId },
    type: QueryTypes.SELECT,
    transaction: opts?.transaction,
  })
  return rows[0] ?? null
}

export async function findPersonById(id: string): Promise<{ row_id: number; rand_id: string } | null> {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Person.findOne({ where, attributes: ['row_id', 'rand_id'] })
  return row ?? null
}

export async function findPersonByNationalCode(natcode: string): Promise<Person | null> {
  const t = String(natcode ?? '').replace(/\D/g, '')
  if (!t) return null
  const row = await Person.findOne({ where: { natcode: t } })
  return row ?? null
}

/** لیست اشخاص بدون معیار جستجو/فیلتر مجاز نیست (جلوگیری از اسکن کل جدول). */
export class ListPersonsQueryRejectedError extends Error {
  readonly statusCode = 400

  constructor() {
    super('list_persons_query_rejected')
    this.name = 'ListPersonsQueryRejectedError'
  }
}

function personsListWhereHasCriteria(where: WhereOptions): boolean {
  return Object.keys(where).length > 0
}

export async function listPersons(query: Record<string, unknown>) {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const natcode = query.natcode as string | undefined
  const rand_id = query.rand_id as string | undefined
  const search = query.search as string | undefined
  const where: WhereOptions = {}
  if (status !== undefined && status !== '') {
    ; (where as any).status = status
  }
  if (natcode) {
    ; (where as any).natcode = natcode
  }
  if (rand_id) {
    ; (where as any).rand_id = rand_id
  }
  if (search && String(search).trim()) {
    const term = `%${String(search).trim()}%`
      ; (where as any)[Op.or] = [
        { fname: { [Op.iLike]: term } },
        { lname: { [Op.iLike]: term } },
        { natcode: { [Op.iLike]: term } },
        sequelize.literal(
          `rand_id IN (SELECT rand_id FROM entity.persons_contacts WHERE value ILIKE ${sequelize.escape(term)})`
        ),
      ]
  }

  if (!personsListWhereHasCriteria(where)) {
    throw new ListPersonsQueryRejectedError()
  }

  const { rows, count } = await Person.findAndCountAll({
    where,
    order: [['up', 'DESC']],
    limit,
    offset,
  })
  const data = rows.map(toPersonApiFromModel)
  return { data, pagination: { page, limit, total: count } }
}

export type PreRegPersonBundle = {
  person: ReturnType<typeof mapPersonRow>
  demographics: ReturnType<typeof mapPersonDemographicsRow> | { gender: null; birthDate: null; birthMeta: null } 
  contacts: Array<ReturnType<typeof mapPersonContactRow>>
}

function normalizeRelationship(r: unknown): 'FATHER' | 'MOTHER' | 'UNKNOWN' {
  const raw = String(r ?? '').trim()
  if (!raw) return 'UNKNOWN'
  const s = raw.toLowerCase()
  const u = raw.toUpperCase()
  if (['father', 'dad', 'pedar', 'پدر', 'p', 'f', 'fa'].includes(s) || u === 'FA' || u === 'FATHER') {
    return 'FATHER'
  }
  if (['mother', 'mom', 'madar', 'مادر', 'm', 'mo', 'ma'].includes(s) || u === 'MO' || u === 'MOTHER') {
    return 'MOTHER'
  }
  return 'UNKNOWN'
}

function isSpouseFamilyRelationship(r: unknown): boolean {
  const u = String(r ?? '').trim().toUpperCase()
  return u === 'HU' || u === 'SPOUSE' || u === 'HUSBAND' || u === 'WIFE'
}

/** رابطهٔ والد↔فرزند (نه همسر) — CH/CU و مشابه */
function isParentChildFamilyRelationship(r: unknown): boolean {
  if (isSpouseFamilyRelationship(r)) return false
  if (normalizeRelationship(r) !== 'UNKNOWN') return true
  const u = String(r ?? '').trim().toUpperCase()
  if (!u) return true
  return ['CH', 'CHILD', 'CHILD_OF', 'SON', 'DAUGHTER', 'STUDENT', 'CU', 'CUSTODIAN', 'C'].includes(u)
}

type StudentFamilyLinkRow = {
  randId: string
  familyRandId: string
  relationship: string | null
}

function adultRandIdFromStudentLink(studentRand: string, row: StudentFamilyLinkRow): string | null {
  const randId = String(row.randId ?? '').trim()
  const familyRandId = String(row.familyRandId ?? '').trim()
  if (!randId || !familyRandId) return null
  if (familyRandId === studentRand && randId !== studentRand) return randId
  if (randId === studentRand && familyRandId !== studentRand) return familyRandId
  return null
}

const genderOfBundle = (b: PreRegPersonBundle | null): string =>
  String((b?.demographics as { gender?: unknown } | null)?.gender ?? '').trim().toUpperCase()

const isMaleGender = (x: string) => x === 'MALE' || x === 'M' || x === '1'
const isFemaleGender = (x: string) => x === 'FEMALE' || x === 'F' || x === '2'

/**
 * پدر/مادر را فقط از ردیف‌های persons_family مرتبط با خود دانش‌آموز می‌گیرد.
 * — بدون استعلام همسر (HU)
 * — بد وابستگی به «سرپرست لاگین‌شده»
 */
async function resolvePreRegParentsFromStudentFamilyLinks(
  studentRand: string,
): Promise<{ father: PreRegPersonBundle | null; mother: PreRegPersonBundle | null }> {
  const links = await sequelize.query<StudentFamilyLinkRow>(
    `SELECT pf.rand_id AS "randId", pf.family_rand_id AS "familyRandId", pf.relationship AS "relationship"
     FROM entity.persons_family pf
     WHERE COALESCE(pf.status, 1) = 1
       AND pf.rand_id IS NOT NULL
       AND pf.family_rand_id IS NOT NULL
       AND (pf.family_rand_id = :studentRandId OR pf.rand_id = :studentRandId)
     ORDER BY pf.row_id ASC`,
    { replacements: { studentRandId: studentRand }, type: QueryTypes.SELECT },
  )

  type Candidate = { adultRandId: string; role: 'FATHER' | 'MOTHER' | 'UNKNOWN' }
  const candidates: Candidate[] = []

  for (const row of links) {
    if (isSpouseFamilyRelationship(row.relationship)) continue
    if (!isParentChildFamilyRelationship(row.relationship)) continue
    const adultRandId = adultRandIdFromStudentLink(studentRand, row)
    if (!adultRandId) continue
    const role = normalizeRelationship(row.relationship)
    candidates.push({ adultRandId, role })
  }

  let fatherRandId: string | null = null
  let motherRandId: string | null = null

  for (const c of candidates) {
    if (c.role === 'FATHER' && !fatherRandId) fatherRandId = c.adultRandId
    if (c.role === 'MOTHER' && !motherRandId) motherRandId = c.adultRandId
  }

  const unknownRandIds = [
    ...new Set(
      candidates
        .filter((c) => c.role === 'UNKNOWN')
        .map((c) => c.adultRandId)
        .filter((id) => id !== fatherRandId && id !== motherRandId),
    ),
  ]

  const unknownBundles = new Map<string, PreRegPersonBundle>()
  await Promise.all(
    unknownRandIds.map(async (id) => {
      const bundle = await getPersonBundleByRandId(id)
      if (bundle) unknownBundles.set(id, bundle)
    }),
  )

  for (const id of unknownRandIds) {
    const g = genderOfBundle(unknownBundles.get(id) ?? null)
    if (!fatherRandId && isMaleGender(g)) fatherRandId = id
    else if (!motherRandId && isFemaleGender(g)) motherRandId = id
  }

  const [father, mother] = await Promise.all([
    fatherRandId ? getPersonBundleByRandId(fatherRandId) : Promise.resolve(null),
    motherRandId ? getPersonBundleByRandId(motherRandId) : Promise.resolve(null),
  ])

  return { father, mother }
}

async function getPersonBundleByRandId(randId: string): Promise<PreRegPersonBundle | null> {
  const person = await Person.findOne({ where: { rand_id: randId } })
  if (!person) return null
  const demoRow = await readPersonHomoByRandId(randId)
  const contactsRows = (await listPersonContacts(randId)) as PersonContact[]
  return {
    person: toPersonApiFromModel(person),
    demographics: demoRow ? mapPersonDemographicsRow(demoRow) : { gender: null, birthDate: null, birthMeta: null },
    contacts: contactsRows.map(toPersonContactApiFromModel),
  }
}

export async function getPreRegStudentFamilyByNationalCode(natcode: string): Promise<{
  student: PreRegPersonBundle
  father: PreRegPersonBundle | null
  mother: PreRegPersonBundle | null
  /** پایهٔ تحصیلی جاری خام از person_organ_profiles.meta (آخرین سال) */
  studentCurrentSchoolGrade?: number
  /** سال کلید metaی برنده — اصلاح previous برای پیش‌ثبت‌نام سمت محصول است */
  studentSchoolGradeMetaYear?: number
}> {
  const studentRow = await findPersonByNationalCode(natcode)
  if (!studentRow) throw new Error('دانش‌آموز یافت نشد')
  const studentRand = String(studentRow.rand_id)
  const student = await getPersonBundleByRandId(studentRand)
  if (!student) throw new Error('دانش‌آموز یافت نشد')

  // پدر/مادر: فقط از persons_family خود دانش‌آموز — بدون همسر (HU) و بدون نقش سرپرست لاگین
  const { father, mother } = await resolvePreRegParentsFromStudentFamilyLinks(studentRand)

  const gradeMeta = await getSchoolGradeSelectionFromOrganProfiles(studentRand)

  return {
    student,
    father,
    mother,
    studentCurrentSchoolGrade: gradeMeta?.grade,
    studentSchoolGradeMetaYear: gradeMeta?.year,
  }
}

export async function getPersonById(id: string) {
  const where = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Person.findOne({ where })
  return row ?? null
}

/** نمایش‌نام (نام + نام خانوادگی) برای لیست rand_idها — query: ids (کاما جدا) */
export async function getDisplayNamesByRandIds(randIds: string[]) {
  if (!Array.isArray(randIds) || randIds.length === 0) {
    return { data: [] }
  }
  const ids = randIds.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim())
  if (ids.length === 0) return { data: [] }
  const rows = await sequelize.query<{ rand_id: string; fname: string | null; lname: string | null; natcode: string }>(
    `SELECT rand_id, fname, lname, natcode FROM ${PERSONS_TABLE} WHERE rand_id = ANY($1::text[])`,
    { bind: [ids], type: QueryTypes.SELECT }
  )
  const data = rows.map((r) => ({
    randId: r.rand_id,
    firstName: r.fname,
    lastName: r.lname,
    nationalCode: r.natcode,
    displayName: `${(r.fname || '').trim()} ${(r.lname || '').trim()}`.trim() || r.rand_id,
  }))
  return { data }
}

export async function createPerson(body: {
  natcode: string
  fname?: string | null
  lname?: string | null
  father_name?: string | null
  natname?: string | null
  source?: string | null
  alt_rand_id?: string | null
  status?: number
  rand_id?: string
}) {
  if (!body.natcode || typeof body.natcode !== 'string') return null
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  const row = await Person.create({
    rand_id,
    natcode: body.natcode,
    fname: body.fname ?? null,
    lname: body.lname ?? null,
    father_name: body.father_name ?? null,
    natname: body.natname ?? null,
    source: body.source ?? null,
    alt_rand_id: body.alt_rand_id ?? null,
    status: body.status ?? 1,
  })
  return row
}

export async function updatePerson(rand_id: string, body: Record<string, unknown>) {
  const row = await Person.findOne({ where: { rand_id: rand_id } })
  if (!row) return null
  if (body.natcode !== undefined) row.natcode = body.natcode as string
  if (body.fname !== undefined) row.fname = body.fname as string | null
  if (body.lname !== undefined) row.lname = body.lname as string | null
  if (body.father_name !== undefined) row.father_name = body.father_name as string | null
  if (body.natname !== undefined) row.natname = body.natname as string | null
  if (body.source !== undefined) row.source = body.source as string | null
  if (body.alt_rand_id !== undefined) row.alt_rand_id = body.alt_rand_id as string | null
  if (body.status !== undefined) row.status = body.status as number
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export async function softDeletePerson(rand_id: string) {
  const [r] = await sequelize.query(
    `UPDATE entity.persons SET status = 0 WHERE rand_id = :rand_id`,
    { replacements: { rand_id } }
  )
  return (r as unknown as number) > 0
}

export async function getPersonFull(personRandId: string) {
  // فقط رکورد person — includeهای contacts/family/addresses باعث JOIN سنگین می‌شوند
  // و در GET /persons/:id/full اصلاً در پاسخ استفاده نمی‌شوند.
  const row = await Person.findOne({ where: { rand_id: personRandId } })
  return row ?? null
}

// ——— Contacts ———
export async function listPersonContacts(personRandId: string) {
  const rows = await PersonContact.findAll({ where: { rand_id: personRandId }, order: [['row_id', 'ASC']] })
  return rows
}

export async function addPersonContact(personRandId: string, body: { type: string; value: string; isverif?: unknown; status?: number }) {
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.persons_contacts (rand_id, type, value, isverif, status)
     VALUES (:rand_id, :type, :value, :isverif, :status)
     RETURNING row_id, rand_id, rev_seq, up, type, value, isverif, status`,
    {
      replacements: {
        rand_id: personRandId,
        type: body.type,
        value: body.value,
        isverif: body.isverif ?? null,
        status: body.status ?? 1,
      },
      type: QueryTypes.SELECT,
    }
  )
  return row ?? null
}

export async function updatePersonContact(personRandId: string, contactRowId: number, body: Record<string, unknown>) {
  const updates: string[] = []
  const params: unknown[] = []
  let idx = 1
  if (body.type !== undefined) { updates.push(`type = $${idx++}`); params.push(body.type) }
  if (body.value !== undefined) { updates.push(`value = $${idx++}`); params.push(body.value) }
  if (body.isverif !== undefined) { updates.push(`isverif = $${idx++}`); params.push(body.isverif) }
  if (body.status !== undefined) { updates.push(`status = $${idx++}`); params.push(body.status) }
  if (updates.length === 0) return null
  params.push(contactRowId, personRandId)
  const [row] = await sequelize.query<Record<string, unknown>>(
    `UPDATE entity.persons_contacts SET ${updates.join(', ')} WHERE row_id = $${idx} AND rand_id = $${idx + 1}
     RETURNING row_id, rand_id, rev_seq, up, type, value, isverif, status`,
    { bind: params, type: QueryTypes.SELECT }
  )
  return row ?? null
}

export async function deletePersonContact(personRandId: string, contactRowId: number) {
  const [r] = await sequelize.query<{ row_id: number }>(
    `DELETE FROM entity.persons_contacts WHERE row_id = :row_id AND rand_id = :rand_id RETURNING row_id`,
    { replacements: { row_id: contactRowId, rand_id: personRandId }, type: QueryTypes.SELECT }
  )
  return !!r
}

// ——— Addresses (entity.persons_addresses — pr_rand_id, address, postcode, …) ———
const PERSON_ADDRESS_RETURNING = `row_id, pr_rand_id, rev_seq, status, cr, up, type, address, postcode, phone_number, isverif`

export async function listPersonAddresses(personRandId: string) {
  const rows = await PersonAddress.findAll({
    where: { pr_rand_id: personRandId },
    order: [['row_id', 'ASC']],
  })
  return rows
}

export async function getPersonAddress(personRandId: string, addressRowId: number) {
  const row = await PersonAddress.findOne({
    where: { row_id: addressRowId, pr_rand_id: personRandId },
  })
  return row ?? null
}

export async function addPersonAddress(
  personRandId: string,
  body: {
    type: string
    address: string
    postcode: string
    phone_number?: unknown
    isverif?: unknown
    status?: number
  },
) {
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.persons_addresses (
       pr_rand_id, type, address, postcode, phone_number, isverif, status
     ) VALUES (
       :pr_rand_id, :type, :address, :postcode, :phone_number, :isverif, :status
     )
     RETURNING ${PERSON_ADDRESS_RETURNING}`,
    {
      replacements: {
        pr_rand_id: personRandId,
        type: body.type,
        address: body.address,
        postcode: body.postcode,
        phone_number: body.phone_number ?? null,
        isverif: body.isverif ?? null,
        status: body.status ?? 1,
      },
      type: QueryTypes.SELECT,
    },
  )
  return row ?? null
}

export async function updatePersonAddress(
  personRandId: string,
  addressRowId: number,
  body: Record<string, unknown>,
) {
  const updates: string[] = []
  const params: unknown[] = []
  let idx = 1
  if (body.type !== undefined) { updates.push(`type = $${idx++}`); params.push(body.type) }
  if (body.address !== undefined) { updates.push(`address = $${idx++}`); params.push(body.address) }
  if (body.postcode !== undefined) { updates.push(`postcode = $${idx++}`); params.push(body.postcode) }
  if (body.phone_number !== undefined) { updates.push(`phone_number = $${idx++}`); params.push(body.phone_number) }
  if (body.isverif !== undefined) { updates.push(`isverif = $${idx++}`); params.push(body.isverif) }
  if (body.status !== undefined) { updates.push(`status = $${idx++}`); params.push(body.status) }
  if (updates.length === 0) return null

  params.push(addressRowId, personRandId)
  const [row] = await sequelize.query<Record<string, unknown>>(
    `UPDATE entity.persons_addresses SET ${updates.join(', ')}
     WHERE row_id = $${idx} AND pr_rand_id = $${idx + 1}
     RETURNING ${PERSON_ADDRESS_RETURNING}`,
    { bind: params, type: QueryTypes.SELECT },
  )
  return row ?? null
}

export async function deletePersonAddress(personRandId: string, addressRowId: number) {
  const [r] = await sequelize.query<{ row_id: number }>(
    `DELETE FROM entity.persons_addresses WHERE row_id = :row_id AND pr_rand_id = :pr_rand_id RETURNING row_id`,
    { replacements: { row_id: addressRowId, pr_rand_id: personRandId }, type: QueryTypes.SELECT },
  )
  return !!r
}

// ——— Demographics ———
export interface PersonDemographicsRow {
  row_id: number
  rand_id: string
  revisionsequence: number
  updatedat: Date
  gender: unknown
  birthdate: unknown
  birthmeta: Record<string, unknown> | null
  status: number
}

export async function getPersonDemographics(personRandId: string, includeSensitive: boolean): Promise<PersonDemographicsRow | null> {
  const row = await readPersonHomoByRandId(personRandId)
  if (!row) return null
  let birthMeta = row.birth_meta
  if (birthMeta && !includeSensitive && typeof birthMeta === 'object' && !Array.isArray(birthMeta)) {
    const scrubbed: Record<string, unknown> = { ...(row.birth_meta as Record<string, unknown>) }
    for (const key of SENSITIVE_DEMOGRAPHIC_KEYS) delete scrubbed[key]
    birthMeta = scrubbed
  }
  return {
    row_id: Number(row.row_id),
    rand_id: String(row.rand_id),
    revisionsequence: Number(row.rev_seq ?? 1),
    updatedat: row.up instanceof Date ? row.up : new Date(String(row.up ?? Date.now())),
    gender: row.gender,
    birthdate: row.birth_date,
    birthmeta: birthMeta as Record<string, unknown> | null,
    status: Number(row.status ?? 1),
  }
}


/** sequelize.query `replacements` cannot bind plain objects for jsonb columns */
function jsonbSqlReplacement(value: unknown): string | null {
  if (value == null) return null
  if (typeof value === 'string') {
    const s = value.trim()
    return s ? s : null
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    return JSON.stringify(value)
  }
  return null
}

export async function upsertPersonDemographics(personRandId: string, body: { gender?: unknown; birth_date?: unknown; birth_meta?: unknown; status?: number }) {
  const [existing] = await sequelize.query<{ row_id: number }>(
    `SELECT row_id FROM entity.persons_homo WHERE rand_id = :rand_id`,
    { replacements: { rand_id: personRandId }, type: QueryTypes.SELECT }
  )
  if (existing) {
    const [row] = await sequelize.query<Record<string, unknown>>(
      `UPDATE entity.persons_homo SET gender = :gender, birth_date = :birth_date, birth_meta = CAST(:birth_meta AS jsonb), status = :status WHERE rand_id = :rand_id
       RETURNING row_id, rand_id, rev_seq, up, gender, birth_date, birth_meta, status`,
      {
        replacements: {
          rand_id: personRandId,
          gender: body.gender ?? null,
          birth_date: body.birth_date ?? null,
          birth_meta: jsonbSqlReplacement(body.birth_meta),
          status: body.status ?? 1,
        },
        type: QueryTypes.SELECT,
      }
    )
    return row ?? null
  }
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.persons_homo (rand_id, gender, birth_date, birth_meta, status)
     VALUES (:rand_id, :gender, :birth_date, CAST(:birth_meta AS jsonb), :status)
     RETURNING row_id, rand_id, rev_seq, up, gender, birth_date, birth_meta, status`,
    {
      replacements: {
        rand_id: personRandId,
        gender: body.gender ?? null,
        birth_date: body.birth_date ?? null,
        birth_meta: jsonbSqlReplacement(body.birth_meta),
        status: body.status ?? 1,
      },
      type: QueryTypes.SELECT,
    }
  )
  return row ?? null
}

// ——— Family ———
export async function listPersonFamily(personRandId: string) {
  const rows = await PersonFamily.findAll({ where: { rand_id: personRandId }, order: [['row_id', 'ASC']] })
  return rows
}

/** پایهٔ جاری دانش‌آموز از همهٔ ردیف‌های upro.person_organ_profiles برای همان pr_rand_id. */
export async function getCurrentSchoolGradeFromOrganProfiles(prRandId: string): Promise<number | undefined> {
  const sel = await getSchoolGradeSelectionFromOrganProfiles(prRandId);
  return sel?.grade;
}

export async function getSchoolGradeSelectionFromOrganProfiles(
  prRandId: string,
): Promise<{ grade: number; year: number } | undefined> {
  const rows = await sequelize.query<{ meta: unknown }>(
    `SELECT meta FROM upro.person_organ_profiles WHERE pr_rand_id = $1`,
    { bind: [prRandId], type: QueryTypes.SELECT },
  );
  return schoolGradeSelectionFromPopMetaList(rows.map((r) => r.meta));
}

/**
 * فرزندانِ ثبت‌شده برای سرپرست.
 * یک طرف رابطه کافی است:
 * — روی خود ولی: rand_id = ولی و رابطهٔ CH، family_rand_id = فرزند
 * — روی دانش‌آموز: family_rand_id = ولی و رابطهٔ FA/MO، rand_id = فرزند
 * شکل خروجی و نام فیلدها ثابت می‌ماند. اگر هر دو ردیف باشد، فرزند یک‌بار برمی‌گردد.
 */
export async function listChildrenForGuardian(personRandId: string) {
  const rows = await sequelize.query<{
    rowId: number;
    personRandId: string;
    personRowId: number;
    personFirstName: string | null;
    personLastName: string | null;
    personNationalCode: string | null;
    personBirthDate: unknown;
    relationship: string | null;
  }>(
    `SELECT DISTINCT ON (p.rand_id)
      pf.row_id AS "rowId",
      p.rand_id AS "personRandId",
      p.row_id AS "personRowId",
      p.fname AS "personFirstName",
      p.lname AS "personLastName",
      p.natcode AS "personNationalCode",
      h.birth_date AS "personBirthDate",
      pf.relationship AS "relationship"
    FROM (
      SELECT pf.row_id, pf.family_rand_id AS child_rand_id, pf.relationship
      FROM entity.persons_family pf
      WHERE pf.rand_id = :guardianRandId
        AND pf.family_rand_id IS NOT NULL
        AND BTRIM(pf.family_rand_id) <> ''
        AND pf.family_rand_id <> :guardianRandId
        AND (
          pf.relationship IS NULL
          OR TRIM(UPPER(pf.relationship)) IN (
            'CH', 'CHILD', 'CHILD_OF', 'SON', 'DAUGHTER', 'STUDENT'
          )
          OR TRIM(LOWER(pf.relationship)) IN (
            'child', 'child_of', 'son', 'daughter', 'student', 'ch'
          )
        )
      UNION ALL
      SELECT pf.row_id, pf.rand_id AS child_rand_id, pf.relationship
      FROM entity.persons_family pf
      WHERE pf.family_rand_id = :guardianRandId
        AND pf.rand_id IS NOT NULL
        AND BTRIM(pf.rand_id) <> ''
        AND pf.rand_id <> :guardianRandId
        AND (
          TRIM(UPPER(pf.relationship)) IN (
            'FA', 'FATHER', 'MO', 'MOTHER', 'PEDAR', 'MADAR', 'PA', 'MA'
          )
          OR TRIM(pf.relationship) IN ('پدر', 'مادر')
          OR TRIM(LOWER(pf.relationship)) IN (
            'father', 'mother', 'pedar', 'madar', 'fa', 'mo'
          )
        )
    ) pf
    INNER JOIN entity.persons p ON p.rand_id = pf.child_rand_id
    LEFT JOIN entity.persons_homo h ON h.rand_id = p.rand_id AND COALESCE(h.status, 1) = 1
    WHERE COALESCE(p.status, 1) = 1
    ORDER BY p.rand_id, pf.row_id ASC`,
    {
      replacements: { guardianRandId: personRandId },
      type: QueryTypes.SELECT,
    }
  );
  const randIds = [...new Set(rows.map((r) => r.personRandId).filter(Boolean))] as string[];
  if (randIds.length === 0) {
    return rows.map((r) => ({
      ...r,
      personBirthDate: formatBirthDateFromDb(r.personBirthDate),
      previousGrade: undefined as number | undefined,
      schoolGradeMetaYear: undefined as number | undefined,
    }));
  }
  const popRows = await sequelize.query<{ prRandId: string; meta: unknown }>(
    `SELECT pr_rand_id AS "prRandId", meta
     FROM upro.person_organ_profiles
     WHERE pr_rand_id = ANY($1::text[])`,
    { bind: [randIds], type: QueryTypes.SELECT }
  );
  const metasByChild = new Map<string, unknown[]>();
  for (const r of popRows) {
    if (!r.prRandId) continue;
    const list = metasByChild.get(r.prRandId) ?? [];
    list.push(r.meta);
    metasByChild.set(r.prRandId, list);
  }
  return rows.map((r) => {
    const sel = schoolGradeSelectionFromPopMetaList(metasByChild.get(r.personRandId) ?? []);
    return {
      ...r,
      personBirthDate: formatBirthDateFromDb(r.personBirthDate),
      /** پایهٔ خام آخرین سال UPRO — اصلاح برای پیش‌ثبت‌نام سمت محصول */
      previousGrade: sel?.grade,
      schoolGradeMetaYear: sel?.year,
    };
  });
}

export async function addPersonFamily(personRandId: string, body: { family_rand_id?: unknown; relationship?: unknown; meta?: unknown; status?: number }) {
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.persons_family (rand_id, family_rand_id, relationship, meta, status)
     VALUES (:rand_id, :family_rand_id, :relationship, CAST(:meta AS jsonb), :status)
     RETURNING row_id AS row_id, rand_id AS rand_id, rev_seq AS revisionsequence, cr AS createdat, up AS updatedat, family_rand_id AS familyrandid, relationship, meta, status`,
    {
      replacements: {
        rand_id: personRandId,
        family_rand_id: body.family_rand_id ?? null,
        relationship: body.relationship ?? null,
        meta: jsonbSqlReplacement(body.meta),
        status: body.status ?? 1,
      },
      type: QueryTypes.SELECT,
    }
  )
  return row ?? null
}

export async function updatePersonFamily(personRandId: string, row_id: number, body: Record<string, unknown>) {
  const updates: string[] = []
  const params: unknown[] = []
  let idx = 1
  if (body.family_rand_id !== undefined) { updates.push(`family_rand_id = $${idx++}`); params.push(body.family_rand_id) }
  if (body.relationship !== undefined) { updates.push(`relationship = $${idx++}`); params.push(body.relationship) }
  if (body.meta !== undefined) {
    updates.push(`meta = CAST($${idx++} AS jsonb)`)
    params.push(jsonbSqlReplacement(body.meta))
  }
  if (body.status !== undefined) { updates.push(`status = $${idx++}`); params.push(body.status) }
  if (updates.length === 0) return null
  params.push(row_id, personRandId)
  const [row] = await sequelize.query<Record<string, unknown>>(
    `UPDATE entity.persons_family SET ${updates.join(', ')} WHERE row_id = $${idx} AND rand_id = $${idx + 1}
     RETURNING row_id AS row_id, rand_id AS rand_id, rev_seq AS revisionsequence, cr AS createdat, up AS updatedat, family_rand_id AS familyrandid, relationship, meta, status`,
    { bind: params, type: QueryTypes.SELECT }
  )
  return row ?? null
}

export async function deletePersonFamily(personRandId: string, row_id: number) {
  const [r] = await sequelize.query<{ row_id: number }>(
    `DELETE FROM entity.persons_family WHERE row_id = :row_id AND rand_id = :rand_id RETURNING row_id`,
    { replacements: { row_id, rand_id: personRandId }, type: QueryTypes.SELECT }
  )
  return !!r
}

// ——— Profession ———
export async function getPersonProfession(personRandId: string) {
  const row = await PersonProfession.findOne({ where: { rand_id: personRandId } })
  return row ?? null
}

export async function upsertPersonProfession(personRandId: string, body: { meta?: unknown; status?: number }) {
  const [existing] = await sequelize.query<{ row_id: number }>(
    `SELECT row_id FROM entity.persons_profession WHERE rand_id = :rand_id`,
    { replacements: { rand_id: personRandId }, type: QueryTypes.SELECT }
  )
  if (existing) {
    const [row] = await sequelize.query<Record<string, unknown>>(
      `UPDATE entity.persons_profession SET meta = CAST(:meta AS jsonb), status = :status WHERE rand_id = :rand_id
       RETURNING row_id AS row_id, rand_id AS rand_id, rev_seq AS revisionsequence, up AS updatedat, meta, status`,
      { replacements: { rand_id: personRandId, meta: jsonbSqlReplacement(body.meta), status: body.status ?? 1 }, type: QueryTypes.SELECT }
    )
    return row ?? null
  }
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.persons_profession (rand_id, meta, status) VALUES (:rand_id, CAST(:meta AS jsonb), :status)
     RETURNING row_id AS row_id, rand_id AS rand_id, rev_seq AS revisionsequence, up AS updatedat, meta, status`,
    { replacements: { rand_id: personRandId, meta: jsonbSqlReplacement(body.meta), status: body.status ?? 1 }, type: QueryTypes.SELECT }
  )
  return row ?? null
}








function mapPersonRow(r: Record<string, unknown>) {
  return {
    row_id: r.row_id,
    randId: r.rand_id,
    createdAt: r.cr,
    updatedAt: r.up,
    revisionSequence: r.rev_seq,
    nationalName: r.natname,
    nationalCode: r.natcode,
    firstName: r.fname,
    lastName: r.lname,
    fatherName: r.father_name,
    source: r.source,
    altRandId: r.alt_rand_id,
    status: r.status,
  }
}

export function toPersonApi(row: Record<string, unknown>) {
  return mapPersonRow(row)
}

export function toPersonApiFromModel(row: Person) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonRow(r)
}

// ——— Contact ———
export function toPersonContactApi(row: Record<string, unknown>) {
  return mapPersonContactRow(row)
}

export function toPersonContactApiFromModel(row: PersonContact) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonContactRow(r)
}

export function mapPersonContactRow(r: Record<string, unknown>) {
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    revisionSequence: r.rev_seq,
    updatedAt: r.up,
    contactType: r.type,
    contactValue: r.value,
    isVerified: r.isverif,
    status: r.status,
  }
}

// ——— Demographics ———
export function toPersonDemographicsApi(row: Record<string, unknown>) {
  return mapPersonDemographicsRow(row)
}

export function toPersonDemographicsApiFromModel(row: PersonDemographic) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonDemographicsRow(r)
}
function formatBirthDateFromDb(value: unknown): string | null {
  if (value == null) return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    const y = value.getUTCFullYear()
    const m = value.getUTCMonth() + 1
    const d = value.getUTCDate()
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  const s = String(value).trim()
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  return s
}

export function mapPersonDemographicsRow(r: Record<string, unknown>) {
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    revisionSequence: r.rev_seq,
    updatedAt: r.up,
    gender: r.gender,
    birthDate: formatBirthDateFromDb(r.birth_date),
    birthMeta: r.birth_meta,
    status: r.status,
  }
}

export function toPersonFamilyApi(row: Record<string, unknown>) {
  return mapPersonFamilyRow(row)
}

export function toPersonFamilyApiFromModel(row: PersonFamily) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonFamilyRow(r)
}

/** شمارش اشخاص فعال در persons_homo بر اساس بازهٔ تاریخ تولد (بدون منطق کسب‌وکار پیش‌ثبت‌نام). */
export type PersonsHomoBirthDateRangeCount = {
  total: number
  female: number
  male: number
  genderUnknown: number
}

export async function countPersonsHomoByBirthDateRange(opts: {
  gregFrom: string
  gregTo: string
}): Promise<PersonsHomoBirthDateRangeCount> {
  const gregFrom = String(opts.gregFrom ?? '').trim()
  const gregTo = String(opts.gregTo ?? '').trim()
  if (!gregFrom || !gregTo) {
    throw new Error('gregFrom و gregTo الزامی است')
  }
  const rows = (await sequelize.query(
    `SELECT
       COUNT(*) FILTER (
         WHERE birth_date >= :gregFrom::date AND birth_date <= :gregTo::date
       )::int AS total_count,
       COUNT(*) FILTER (
         WHERE birth_date >= :gregFrom::date AND birth_date <= :gregTo::date
           AND UPPER(COALESCE(gender,'')) = 'F'
       )::int AS female_count,
       COUNT(*) FILTER (
         WHERE birth_date >= :gregFrom::date AND birth_date <= :gregTo::date
           AND UPPER(COALESCE(gender,'')) = 'M'
       )::int AS male_count,
       COUNT(*) FILTER (
         WHERE birth_date >= :gregFrom::date AND birth_date <= :gregTo::date
           AND gender IS NULL
       )::int AS gender_unknown_count
     FROM entity.persons_homo
     WHERE status = 1`,
    { type: QueryTypes.SELECT, replacements: { gregFrom, gregTo } },
  )) as Array<Record<string, unknown>>
  const r = rows?.[0] ?? {}
  const asInt = (v: unknown) => {
    const n = typeof v === 'number' ? v : parseInt(String(v ?? '0'), 10)
    return Number.isFinite(n) ? n : 0
  }
  return {
    total: asInt(r.total_count),
    female: asInt(r.female_count),
    male: asInt(r.male_count),
    genderUnknown: asInt(r.gender_unknown_count),
  }
}

export function mapPersonFamilyRow(r: Record<string, unknown>) {
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    revisionSequence: r.rev_seq,
    createdAt: r.cr,
    updatedAt: r.up,
    familyRandId: r.family_rand_id,
    relationship: r.relationship,
    meta: r.meta as Record<string, unknown> | null,
    status: r.status,
  }
}

// ——— Address ———
export function toPersonAddressApi(row: Record<string, unknown>) {
  return mapPersonAddressRow(row)
}

export function toPersonAddressApiFromModel(row: PersonAddress) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonAddressRow(r)
}

export function mapPersonAddressRow(r: Record<string, unknown>) {
  return {
    rowId: r.row_id,
    prRandId: r.pr_rand_id,
    revisionSequence: r.rev_seq,
    createdAt: r.cr,
    updatedAt: r.up,
    addressType: r.type,
    address: r.address,
    postcode: r.postcode,
    phoneNumber: r.phone_number,
    isVerified: r.isverif,
    status: r.status,
  }
}

export function toPersonProfessionApi(row: Record<string, unknown>) {
  return mapPersonProfessionRow(row)
}

export function toPersonProfessionApiFromModel(row: PersonProfession) {
  const r = (row.toJSON() as unknown) as Record<string, unknown>
  return mapPersonProfessionRow(r)
}
export function mapPersonProfessionRow(r: Record<string, unknown>) {
  return {
    rowId: r.row_id,
    randId: r.rand_id,
    revisionSequence: r.rev_seq,
    updatedAt: r.up,
    meta: r.meta as Record<string, unknown> | null,
    status: r.status,
  }
}
