import { Person, PersonAddress } from '../models/index.js'
import { sequelize } from '../config/database.js'
import { normalizeNatcodeForPerson } from './personInquirySync.actions.js'

export type AddressInquirySyncSource = 'postal_inquiry' | 'home_place_inquiry' | 'mock'

export type SyncPersonAddressFromInquiryInput = {
  natcode: string
  source: AddressInquirySyncSource
  postcode: string
  address: string
  phone_number?: string | null
}

export type SyncPersonAddressFromInquiryResult = {
  randId: string
  skipped: boolean
  createdPerson: boolean
  createdAddress: boolean
  updatedAddress: boolean
  addressRowId?: number
  addressChanges: string[]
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

export function normalizePostcodeForAddress(input: unknown): string {
  return normalizeNatcodeForPerson(input).slice(0, 10)
}

function pickHomeAddressRow(rows: PersonAddress[]): PersonAddress | null {
  const homes = rows.filter((r) => str(r.type).toLowerCase() === 'home' && Number(r.status ?? 0) === 1)
  if (!homes.length) return null
  homes.sort((a, b) => Number(b.row_id) - Number(a.row_id))
  const verified = homes.find((r) => r.isverif === true)
  return verified ?? homes[0] ?? null
}

function incomingDiffers(
  existing: PersonAddress | null,
  incoming: { address: string; postcode: string; phone_number: string | null },
): boolean {
  if (!existing) return true
  if (!textsEqual(existing.postcode, incoming.postcode)) return true
  if (!textsEqual(existing.address, incoming.address)) return true
  if (incoming.phone_number && !textsEqual(existing.phone_number, incoming.phone_number)) return true
  return false
}

/**
 * upsert آدرس منزل (type=home, status=1, isverif=true) پس از استعلام موفق.
 * اگر دادهٔ فعلی با استعلام یکسان باشد، skipped=true برمی‌گردد.
 */
export async function syncPersonAddressFromInquiry(
  input: SyncPersonAddressFromInquiryInput,
): Promise<SyncPersonAddressFromInquiryResult> {
  const natcode = normalizeNatcodeForPerson(input.natcode)
  const postcode = normalizePostcodeForAddress(input.postcode)
  const address = normText(input.address)
  const phone = input.phone_number != null ? str(input.phone_number) : null

  if (!natcode || natcode.length < 8) {
    throw new Error('natcode معتبر (حداقل ۸ رقم) الزامی است')
  }
  if (postcode.length !== 10) {
    throw new Error('postcode باید ۱۰ رقم باشد')
  }
  if (!address) {
    throw new Error('address الزامی است')
  }

  const result: SyncPersonAddressFromInquiryResult = {
    randId: '',
    skipped: true,
    createdPerson: false,
    createdAddress: false,
    updatedAddress: false,
    addressChanges: [],
  }

  const incoming = { address, postcode, phone_number: phone || null }

  await sequelize.transaction(async (t) => {
    const personRow = await Person.findOne({ where: { natcode }, transaction: t })
    if (!personRow) {
      throw new Error(
        'شخص با این کد ملی در پایگاه یافت نشد؛ همگام‌سازی نشانی فقط پس از استعلام ثبت‌احوال مجاز است.',
      )
    }

    const randId = str(personRow.rand_id)
    if (!randId) {
      throw new Error('rand_id شخص در پایگاه نامعتبر است.')
    }

    result.randId = randId

    const allHome = await PersonAddress.findAll({
      where: { pr_rand_id: randId, type: 'home' },
      transaction: t,
    })
    const homeRow = pickHomeAddressRow(allHome)

    if (!incomingDiffers(homeRow, incoming)) {
      result.skipped = true
      if (homeRow) result.addressRowId = homeRow.row_id
      return
    }

    result.skipped = false

    if (!homeRow) {
      const created = await PersonAddress.create(
        {
          pr_rand_id: randId,
          type: 'home',
          address,
          postcode,
          phone_number: phone || null,
          isverif: true,
          status: 1,
          rev_seq: 1,
        },
        { transaction: t },
      )
      result.createdAddress = true
      result.addressChanges.push('insert')
      result.addressRowId = created.row_id
      return
    }

    const updates: Partial<{
      address: string
      postcode: string
      phone_number: string | null
      isverif: boolean
      status: number
    }> = {}

    if (!textsEqual(homeRow.address, address)) {
      updates.address = address
      result.addressChanges.push('address')
    }
    if (!textsEqual(homeRow.postcode, postcode)) {
      updates.postcode = postcode
      result.addressChanges.push('postcode')
    }
    if (phone && !textsEqual(homeRow.phone_number, phone)) {
      updates.phone_number = phone
      result.addressChanges.push('phone_number')
    }
    if (homeRow.isverif !== true) {
      updates.isverif = true
      result.addressChanges.push('isverif')
    }
    if (Number(homeRow.status ?? 0) !== 1) {
      updates.status = 1
      result.addressChanges.push('status')
    }

    if (Object.keys(updates).length) {
      await homeRow.update(updates, { transaction: t })
      result.updatedAddress = true
    }
    result.addressRowId = homeRow.row_id
  })

  return result
}
