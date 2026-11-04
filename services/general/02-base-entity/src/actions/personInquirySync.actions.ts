import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Person } from '../models/index.js'
import { findPersonByNationalCode, readPersonHomoByRandId } from './person.actions.js'

export type InquirySyncSubject = 'student' | 'father' | 'mother' | 'guardian'
export type InquirySyncSource = 'estelam3t' | 'atba' | 'mock'

export type SyncPersonFromInquiryInput = {
  natcode: string
  subject: InquirySyncSubject
  source: InquirySyncSource
  iranian?: boolean
  fields: Record<string, string>
  registryDetail?: Record<string, unknown> | null
}

export type SyncPersonFromInquiryResult = {
  randId: string
  createdPerson: boolean
  updatedPerson: boolean
  createdHomo: boolean
  updatedHomo: boolean
  personChanges: string[]
  homoChanges: string[]
}

function str(v: unknown): string {
  return String(v ?? '').trim()
}

function normText(v: unknown): string {
  return str(v).replace(/\s+/g, ' ')
}

function textsEqual(a: unknown, b: unknown): boolean {
  return normText(a) === normText(b)
}

export function normalizeNatcodeForPerson(input: unknown): string {
  return String(input ?? '')
    .replace(/[۰۱۲۳۴۵۶۷۸۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (ch) => {
      const o = ch.charCodeAt(0)
      if (o >= 0x06f0 && o <= 0x06f9) return String(o - 0x06f0)
      if (o >= 0x0660 && o <= 0x0669) return String(o - 0x0660)
      return ''
    })
    .replace(/\D/g, '')
}

function resolveNatname(input: SyncPersonFromInquiryInput): 'ir' | 'frg' {
  if (input.iranian === true) return 'ir'
  if (input.iranian === false) return 'frg'
  const natField = normText(input.fields.nationality).toLowerCase()
  if (natField.includes('ایران') || natField === 'iran' || natField === 'ir') return 'ir'
  if (input.source === 'estelam3t' || input.source === 'mock') return 'ir'
  return 'frg'
}

function detailNameParts(
  input: SyncPersonFromInquiryInput,
): { fname: string; lname: string; fatherName: string } {
  const d = input.registryDetail ?? {}
  const f = input.fields

  const fromDetail = {
    name: str(d.name),
    family: str(d.family),
    fatherName: str(d.fatherName),
  }

  if (input.subject === 'student') {
    return {
      fname: fromDetail.name || str(f.studentFirstName),
      lname: fromDetail.family || str(f.studentLastName),
      fatherName: fromDetail.fatherName || str(f.fatherName),
    }
  }

  if (input.subject === 'guardian') {
    return {
      fname: fromDetail.name || str(f.guardianFirstName),
      lname: fromDetail.family || str(f.guardianLastName),
      fatherName: '',
    }
  }

  if (input.subject === 'father') {
    return {
      fname: fromDetail.name || str(d.firstName) || str(f.fatherFirstName),
      lname: fromDetail.family || str(d.lastName) || str(f.fatherLastName),
      fatherName: '',
    }
  }

  // mother
  return {
    fname: fromDetail.name || str(d.firstName) || str(f.motherFirstName),
    lname: fromDetail.family || str(d.lastName) || str(f.motherLastName),
    fatherName: '',
  }
}

function birthDateFromFields(input: SyncPersonFromInquiryInput): string | null {
  const f = input.fields
  const key =
    input.subject === 'student'
      ? 'birthDate'
      : input.subject === 'father'
        ? 'fatherBirthDate'
        : input.subject === 'mother'
          ? 'motherBirthDate'
          : 'guardianBirthDate'
  const iso = str(f[key])
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : iso
}

function genderFromFields(input: SyncPersonFromInquiryInput): string | null {
  const f = input.fields
  const raw =
    input.subject === 'student'
      ? f.gender
      : input.subject === 'guardian'
        ? f.guardianGender
        : undefined
  const g = str(raw).toUpperCase()
  if (!g) {
    const d = input.registryDetail
    const n = Number(d?.gender)
    if (n === 1) return 'F'
    if (n === 2) return 'M'
    return null
  }
  if (g === 'MALE' || g === 'M' || g === '1') return 'M'
  if (g === 'FEMALE' || g === 'F' || g === '2') return 'F'
  return g.slice(0, 1)
}

function birthPlaceFromInput(input: SyncPersonFromInquiryInput): string | null {
  const f = input.fields
  const d = input.registryDetail ?? {}
  if (input.subject === 'student') return str(f.birthPlace) || str(d.officeName) || null
  if (input.subject === 'father') return str(f.fatherBirthPlace) || str(d.officeName) || null
  if (input.subject === 'mother') return str(f.motherBirthPlace) || str(d.officeName) || null
  if (input.subject === 'guardian') return str(f.guardianBirthPlace) || str(d.officeName) || null
  return str(d.officeName) || null
}

function birthCertificateNoFromInput(input: SyncPersonFromInquiryInput, natcode: string): string | null {
  const f = input.fields
  const d = input.registryDetail ?? {}
  const key =
    input.subject === 'student'
      ? 'birthCertificateNo'
      : input.subject === 'father'
        ? 'fatherBirthCertificateNo'
        : input.subject === 'mother'
          ? 'motherBirthCertificateNo'
          : 'guardianBirthCertificateNo'
  const fromField = str(f[key])
  if (fromField) return fromField
  const no = d.shenasnameNo
  if (no != null && String(no).trim() !== '' && String(no) !== '0') return String(no).trim()
  const nin = d.nin ?? natcode
  if (nin != null && String(nin).trim() !== '' && String(nin) !== '0') {
    return normalizeNatcodeForPerson(nin).slice(0, 10) || null
  }
  return null
}

function birthCertificateSeriesFromInput(input: SyncPersonFromInquiryInput): string | null {
  const f = input.fields
  const d = input.registryDetail ?? {}
  if (input.subject === 'student') {
    return str(f.birthCertificateSeries) || str(d.shenasnameSeri) || null
  }
  if (input.subject === 'father') {
    return str(f.fatherBirthCertificateSeries) || str(d.shenasnameSeri) || null
  }
  if (input.subject === 'mother') {
    return str(f.motherBirthCertificateSeries) || str(d.shenasnameSeri) || null
  }
  return str(d.shenasnameSeri) || null
}

function birthCertificateSerialFromInput(input: SyncPersonFromInquiryInput): string | null {
  const f = input.fields
  const d = input.registryDetail ?? {}
  const serial = d.shenasnameSerial
  if (input.subject === 'student') {
    return str(f.birthCertificateSerial) || (serial != null ? String(serial).trim() : '') || null
  }
  if (input.subject === 'father') {
    return str(f.fatherBirthCertificateSerial) || (serial != null ? String(serial).trim() : '') || null
  }
  if (input.subject === 'mother') {
    return str(f.motherBirthCertificateSerial) || (serial != null ? String(serial).trim() : '') || null
  }
  return serial != null ? String(serial).trim() : null
}

/** sequelize.query replacements cannot bind plain objects for jsonb — must stringify */
function birthMetaSqlReplacement(meta: Record<string, unknown> | null): string | null {
  if (meta == null) return null
  return JSON.stringify(meta)
}

function mergeBirthMeta(
  existing: Record<string, unknown> | null,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const base =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? { ...existing }
      : {}
  for (const [k, v] of Object.entries(patch)) {
    if (v == null) continue
    if (typeof v === 'string' && !v.trim()) continue
    base[k] = v
  }
  return base
}

function buildBirthMetaPatch(input: SyncPersonFromInquiryInput, natcode: string): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const place = birthPlaceFromInput(input)
  if (place) {
    patch.birthPlace = place
    patch.officeName = place
  }
  const certNo = birthCertificateNoFromInput(input, natcode)
  if (certNo) {
    patch.birthCertificateNo = certNo
    patch.BirthCertificateID = certNo
    patch.shenasnameNo = certNo
  }
  const series = birthCertificateSeriesFromInput(input)
  if (series) {
    patch.birthCertificateSeries = series
    patch.shenasnameSeri = series
  }
  const serial = birthCertificateSerialFromInput(input)
  if (serial) {
    patch.birthCertificateSerial = serial
    patch.shenasnameSerial = serial
  }
  const natField = str(input.fields.nationality)
  if (natField) patch.nationality = natField
  return patch
}

export async function generatePersonRandIdFromNatcode(natcode: string): Promise<string> {
  const digits = normalizeNatcodeForPerson(natcode)
  if (!digits) throw new Error('natcode برای ساخت rand_id نامعتبر است')
  const bais = BigInt(digits)
  const rows = await sequelize.query<{ rand_id: string }>(
    `SELECT 'irg:' || public.rand_id('.', 3, :bais::bigint) AS rand_id`,
    { replacements: { bais: bais.toString() }, type: QueryTypes.SELECT },
  )
  const rid = str(rows[0]?.rand_id)
  if (!rid) throw new Error('ساخت rand_id ناموفق بود')
  return rid
}

function personSourceTag(source: InquirySyncSource): string {
  if (source === 'estelam3t') return 'prereg_inquiry_estelam'
  if (source === 'atba') return 'prereg_inquiry_atba'
  return 'prereg_inquiry_mock'
}

export async function syncPersonFromInquiry(
  input: SyncPersonFromInquiryInput,
): Promise<SyncPersonFromInquiryResult> {
  const natcode = normalizeNatcodeForPerson(input.natcode)
  if (!natcode || natcode.length < 8) {
    throw new Error('natcode معتبر (حداقل ۸ رقم) الزامی است')
  }
  if (!Object.keys(input.fields ?? {}).length) {
    throw new Error('fields خالی است')
  }

  const natname = resolveNatname(input)
  const { fname, lname, fatherName } = detailNameParts(input)
  const sourceTag = personSourceTag(input.source)

  const result: SyncPersonFromInquiryResult = {
    randId: '',
    createdPerson: false,
    updatedPerson: false,
    createdHomo: false,
    updatedHomo: false,
    personChanges: [],
    homoChanges: [],
  }

  await sequelize.transaction(async (t) => {
    let personRow = await Person.findOne({ where: { natcode }, transaction: t })
    let randId = str(personRow?.rand_id)

    if (!personRow) {
      randId = await generatePersonRandIdFromNatcode(natcode)
      personRow = await Person.create(
        {
          rand_id: randId,
          natcode,
          fname: fname || null,
          lname: lname || null,
          father_name: fatherName || null,
          natname,
          source: sourceTag,
          status: 1,
        },
        { transaction: t },
      )
      result.createdPerson = true
      result.personChanges.push('insert')
    } else {
      randId = str(personRow.rand_id)
      const updates: Partial<{
        fname: string | null
        lname: string | null
        father_name: string | null
        natname: string
        source: string
      }> = {}
      if (fname && !textsEqual(fname, personRow.fname)) {
        updates.fname = fname
        result.personChanges.push('fname')
      }
      if (lname && !textsEqual(lname, personRow.lname)) {
        updates.lname = lname
        result.personChanges.push('lname')
      }
      if (fatherName && !textsEqual(fatherName, personRow.father_name)) {
        updates.father_name = fatherName
        result.personChanges.push('father_name')
      }
      if (!textsEqual(natname, personRow.natname)) {
        updates.natname = natname
        result.personChanges.push('natname')
      }
      if (Object.keys(updates).length) {
        updates.source = sourceTag
        await personRow.update(updates, { transaction: t })
        result.updatedPerson = true
      }
    }

    result.randId = randId

    const gender = genderFromFields(input)
    const birthDate = birthDateFromFields(input)
    const birthMetaPatch = buildBirthMetaPatch(input, natcode)

    const homoRow = await readPersonHomoByRandId(randId, { transaction: t })

    if (!homoRow) {
      const meta = Object.keys(birthMetaPatch).length ? birthMetaPatch : null
      await sequelize.query(
        `INSERT INTO entity.persons_homo (rand_id, gender, birth_date, birth_meta, status)
         VALUES (:rand_id, :gender, :birth_date, CAST(:birth_meta AS jsonb), 1)`,
        {
          replacements: {
            rand_id: randId,
            gender: gender ?? null,
            birth_date: birthDate ?? null,
            birth_meta: birthMetaSqlReplacement(meta),
          },
          transaction: t,
        },
      )
      result.createdHomo = true
      result.homoChanges.push('insert')
    } else {
      const homoUpdates: Partial<{
        gender: string | null
        birth_date: string | null
        birth_meta: Record<string, unknown> | null
      }> = {}
      if (gender && !textsEqual(gender, homoRow.gender)) {
        homoUpdates.gender = gender
        result.homoChanges.push('gender')
      }
      if (birthDate && !textsEqual(birthDate, homoRow.birth_date)) {
        homoUpdates.birth_date = birthDate
        result.homoChanges.push('birth_date')
      }
      if (Object.keys(birthMetaPatch).length) {
        const merged = mergeBirthMeta(
          (homoRow.birth_meta as Record<string, unknown> | null) ?? null,
          birthMetaPatch,
        )
        const prevJson = JSON.stringify(homoRow.birth_meta ?? {})
        const nextJson = JSON.stringify(merged)
        if (prevJson !== nextJson) {
          homoUpdates.birth_meta = merged
          result.homoChanges.push('birth_meta')
        }
      }
      if (Object.keys(homoUpdates).length) {
        await sequelize.query(
          `UPDATE entity.persons_homo
           SET gender = COALESCE(:gender, gender),
               birth_date = COALESCE(:birth_date, birth_date),
               birth_meta = COALESCE(CAST(:birth_meta AS jsonb), birth_meta)
           WHERE rand_id = :rand_id`,
          {
            replacements: {
              rand_id: randId,
              gender: homoUpdates.gender ?? null,
              birth_date: homoUpdates.birth_date ?? null,
              birth_meta: birthMetaSqlReplacement(homoUpdates.birth_meta ?? null),
            },
            transaction: t,
          },
        )
        result.updatedHomo = true
      }
    }
  })

  return result
}

/** یافتن شخص با کد ملی بدون پرتاب — برای تست */
export async function findPersonByNatcodeLoose(natcode: string) {
  return findPersonByNationalCode(normalizeNatcodeForPerson(natcode))
}
