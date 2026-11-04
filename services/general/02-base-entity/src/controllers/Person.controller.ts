import type { Request, Response } from 'express'
import * as personActions from '../actions/person.actions.js'
import * as personInquirySync from '../actions/personInquirySync.actions.js'
import * as personAddressInquirySync from '../actions/personAddressInquirySync.actions.js'
import * as totalschoolStudentActions from '../actions/totalschoolStudent.actions.js'
import { resolveStudentEnrollment } from '../actions/studentEnrollment.actions.js'
import {
  normalizeTotalschoolNationalCode,
  normalizeTotalschoolStudentId,
  parseTotalschoolStudentFields,
} from '../lib/totalschoolStudentFields.js'
import { PersonAddress, PersonContact } from '../models/index.js'
import type { AuthRequest } from '../middleware/auth.js'
import {
  PERSON_ACCESS_DENIED_MESSAGE,
  PersonAccessDeniedError,
  assertReadPersonAccess,
  getSessionUserId,
  resolveCallerPerson,
} from '../lib/personSessionAccess.js'

export class PersonController {
  async syncAddressFromInquiry(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as Record<string, unknown>
      const natcode = personInquirySync.normalizeNatcodeForPerson(
        body.natcode ?? body.nationalId ?? body.national_id,
      )
      const source = String(body.source ?? '').trim().toLowerCase()
      const postcode = personAddressInquirySync.normalizePostcodeForAddress(
        body.postcode ?? body.postalCode ?? body.zipCode ?? body.zip_code,
      )
      const address = String(
        body.address ?? body.residenceAddress ?? body.residence_address ?? '',
      ).trim()
      const phoneRaw = body.phone_number ?? body.phoneNumber ?? body.mobile ?? body.mobilePhone
      const phone_number = phoneRaw != null ? String(phoneRaw).trim() : null

      if (!natcode || natcode.length < 8) {
        res.status(400).json({ ok: false, message: 'natcode معتبر (حداقل ۸ رقم) الزامی است' })
        return
      }
      if (!['postal_inquiry', 'home_place_inquiry', 'mock'].includes(source)) {
        res.status(400).json({ ok: false, message: 'source نامعتبر است' })
        return
      }
      if (postcode.length !== 10) {
        res.status(400).json({ ok: false, message: 'postcode باید ۱۰ رقم باشد' })
        return
      }
      if (!address) {
        res.status(400).json({ ok: false, message: 'address الزامی است' })
        return
      }

      const data = await personAddressInquirySync.syncPersonAddressFromInquiry({
        natcode,
        source: source as personAddressInquirySync.AddressInquirySyncSource,
        postcode,
        address,
        phone_number: phone_number || null,
      })
      const { invalidatePreregPersonHttpCaches } = await import('../lib/redisHttpCache/baseEntityCacheKeys.js')
      await invalidatePreregPersonHttpCaches(natcode)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('POST /persons/sync-address-from-inquiry:', err)
      res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'خطا در همگام‌سازی آدرس از استعلام',
      })
    }
  }

  async syncFromInquiry(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as Record<string, unknown>
      const natcode = personInquirySync.normalizeNatcodeForPerson(body.natcode ?? body.nationalId)
      const subject = String(body.subject ?? '').trim().toLowerCase()
      const source = String(body.source ?? '').trim().toLowerCase()
      const fields = (body.fields ?? {}) as Record<string, string>

      if (!natcode || natcode.length < 8) {
        res.status(400).json({ ok: false, message: 'natcode معتبر (حداقل ۸ رقم) الزامی است' })
        return
      }
      if (!['student', 'father', 'mother', 'guardian'].includes(subject)) {
        res.status(400).json({ ok: false, message: 'subject نامعتبر است' })
        return
      }
      if (!['estelam3t', 'atba', 'mock'].includes(source)) {
        res.status(400).json({ ok: false, message: 'source نامعتبر است' })
        return
      }
      if (!fields || typeof fields !== 'object' || !Object.keys(fields).length) {
        res.status(400).json({ ok: false, message: 'fields الزامی است' })
        return
      }

      const data = await personInquirySync.syncPersonFromInquiry({
        natcode,
        subject: subject as personInquirySync.InquirySyncSubject,
        source: source as personInquirySync.InquirySyncSource,
        iranian: body.iranian === true ? true : body.iranian === false ? false : undefined,
        fields,
        registryDetail:
          body.registryDetail && typeof body.registryDetail === 'object'
            ? (body.registryDetail as Record<string, unknown>)
            : null,
      })
      const { invalidatePreregPersonHttpCaches } = await import('../lib/redisHttpCache/baseEntityCacheKeys.js')
      const studentNat = String(body.studentNationalId ?? body.studentNatcode ?? '')
        .replace(/\D/g, '')
        .trim()
      await invalidatePreregPersonHttpCaches(natcode, studentNat)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('POST /persons/sync-from-inquiry:', err)
      res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'خطا در همگام‌سازی از استعلام',
      })
    }
  }

  async countPersonsHomoByBirthDateRange(req: Request, res: Response): Promise<void> {
    try {
      const gregFrom = String(req.query.gregFrom ?? req.query.greg_from ?? '').trim()
      const gregTo = String(req.query.gregTo ?? req.query.greg_to ?? '').trim()
      if (!gregFrom || !gregTo) {
        res.status(400).json({ ok: false, message: 'gregFrom و gregTo الزامی است (YYYY-MM-DD)' })
        return
      }
      const data = await personActions.countPersonsHomoByBirthDateRange({ gregFrom, gregTo })
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/stats/homo-birth-date-range:', err)
      res.status(500).json({ ok: false, message: err instanceof Error ? err.message : 'خطا در شمارش' })
    }
  }

  async getPreRegStudentFamily(req: Request, res: Response): Promise<void> {
    try {
      const natcodeRaw = String(req.query.natcode ?? '').trim()
      const natcode = natcodeRaw.replace(/\D/g, '')
      if (!natcode || natcode.length !== 10) {
        res.status(400).json({ ok: false, message: 'natcode معتبر (۱۰ رقم) الزامی است' })
        return
      }
      const { cacheGetOrSet, setHttpCacheHeader, ttlPreregStudentFamilySeconds } = await import(
        '../lib/redisHttpCache/cache.js'
      )
      const { preregStudentFamilyRedisKey, shouldBypassHttpCache } = await import(
        '../lib/preregStudentFamilyCache.js'
      )
      const { value: data, fromCache } = await cacheGetOrSet(
        preregStudentFamilyRedisKey(natcode),
        ttlPreregStudentFamilySeconds(),
        () => personActions.getPreRegStudentFamilyByNationalCode(natcode),
        { bypass: shouldBypassHttpCache(req) },
      )
      setHttpCacheHeader(res, fromCache)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/prereg-student-family:', err)
      res.status(500).json({ ok: false, message: err instanceof Error ? err.message : 'خطا در دریافت اطلاعات' })
    }
  }

  async getTotalschoolStudentLookup(req: Request, res: Response): Promise<void> {
    try {
      const nationalcode = normalizeTotalschoolNationalCode(
        req.query.nationalcode ?? req.query.nationalCode ?? req.query.natcode,
      )
      const id = normalizeTotalschoolStudentId(req.query.id ?? req.query.studentId)
      if (!nationalcode || nationalcode.length !== 10) {
        res.status(400).json({ ok: false, message: 'nationalcode معتبر (۱۰ رقم) الزامی است' })
        return
      }

      let fields
      try {
        fields = parseTotalschoolStudentFields(req.query.fields)
      } catch (err) {
        res.status(400).json({
          ok: false,
          message: err instanceof Error ? err.message : 'فیلدهای درخواستی نامعتبر است',
        })
        return
      }

      const data = await totalschoolStudentActions.lookupTotalschoolStudent({
        nationalcode,
        ...(id ? { id } : {}),
        fields,
      })
      if (!data) {
        res.status(404).json({ ok: false, message: 'دانش‌آموز یافت نشد' })
        return
      }
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/totalschool-students/lookup:', err)
      res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'خطا در دریافت اطلاعات دانش‌آموز totalschool',
      })
    }
  }

  async list(_req: Request, res: Response): Promise<void> {
    // موقت: لیست GET /persons برای همه بسته است — lookup تکی از /persons/me و /persons/by-natcode.
    res.status(403).json({ ok: false, message: 'لیست اشخاص موقتاً غیرفعال است' })
  }

  async getDisplayNames(req: Request, res: Response): Promise<void> {
    try {
      const idsParam = req.query.ids
      const ids = typeof idsParam === 'string' ? idsParam.split(',').map((s) => s.trim()).filter(Boolean) : []
      const result = await personActions.getDisplayNamesByRandIds(ids)
      res.json({ ok: true, ...result })
    } catch (err) {
      console.error('GET /persons/display-names:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت نمایش‌نام‌ها' })
    }
  }

  /**
   * شخص جاری از سشن Gateway (X-User-Id) — کلاینت rand_id نمی‌فرستد.
   */
  async getMe(req: Request, res: Response): Promise<void> {
    try {
      const authReq = req as AuthRequest
      const userId = getSessionUserId(authReq)
      if (!userId) {
        res.status(401).json({ ok: false, message: 'احراز هویت نشده' })
        return
      }
      const caller = await resolveCallerPerson(userId)
      if (!caller) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const row = await personActions.getPersonById(caller.randId)
      if (!row) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonApiFromModel(row) })
    } catch (err) {
      console.error('GET /persons/me:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت شخص' })
    }
  }

  /**
   * یک شخص با کد ملی / شناسه یکتای اتباع (۸ تا ۱۲ رقم) — بدون لیست و صفحه‌بندی.
   * نشست غیرپرسنلی فقط خود یا خانوادهٔ لینک‌شده؛ چک قبل از جستجو تا وجود کد ملی لو نرود.
   */
  async getByNatcode(req: Request, res: Response): Promise<void> {
    try {
      const natcode = String(req.query.natcode ?? '').replace(/\D/g, '')
      if (natcode.length < 8 || natcode.length > 12) {
        res.status(400).json({ ok: false, message: 'natcode معتبر (۸ تا ۱۲ رقم) الزامی است' })
        return
      }
      await assertReadPersonAccess(req as AuthRequest, natcode)
      const row = await personActions.findPersonByNationalCode(natcode)
      if (!row) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonApiFromModel(row) })
    } catch (err) {
      if (err instanceof PersonAccessDeniedError) {
        res.status(err.statusCode).json({ ok: false, message: PERSON_ACCESS_DENIED_MESSAGE })
        return
      }
      console.error('GET /persons/by-natcode:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت شخص' })
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.personId ?? req.params.id
      const row = await personActions.getPersonById(id)
      if (!row) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonApiFromModel(row) })
    } catch (err) {
      console.error('GET /persons/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت شخص' })
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as Record<string, unknown>
      const row = await personActions.createPerson({
        natcode: body.natcode as string,
        fname: body.fname as string | null,
        lname: body.lname as string | null,
        father_name: body.father_name as string | null,
        natname: body.natname as string | null,
        source: body.source as string | null,
        alt_rand_id: body.alt_rand_id as string | null,
        status: (body.status as number) ?? 1,
        rand_id: body.rand_id as string | undefined,
      })
      if (!row) {
        res.status(400).json({ ok: false, message: 'natcode الزامی است' })
        return
      }
      res.status(201).json({ ok: true, data: personActions.toPersonApiFromModel(row) })
    } catch (err: unknown) {
      console.error('POST /persons:', err)
      const msg = err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === '23505'
        ? 'شناسه یا کد ملی تکراری است'
        : 'خطا در ایجاد شخص'
      res.status(500).json({ ok: false, message: msg })
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.personId ?? req.params.id
      const person = await personActions.findPersonById(id)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const row = await personActions.updatePerson(person.rand_id, body)
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonApiFromModel(row) })
    } catch (err) {
      console.error('PATCH /persons/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی شخص' })
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.personId ?? req.params.id
      const person = await personActions.findPersonById(id)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      await personActions.softDeletePerson(person.rand_id)
      res.json({ ok: true, message: 'وضعیت به غیرفعال تغییر کرد (soft-delete)' })
    } catch (err) {
      console.error('DELETE /persons/:id:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف' })
    }
  }

  async getFull(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      // TODO: fix this
      const row = await personActions.getPersonFull(person.rand_id) as any;
      if (!row) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      res.json({
        ok: true,
        data: {
          randId: row.rand_id,
          nationalCode: row.natcode,
          nationalName: row.natname,
          firstName: row.fname,
          lastName: row.lname,
          fatherName: row.father_name,
          cellphone: row.cellphone,
          birthDate: row.birth_date,
          birthMeta: row.birth_meta,
          profession: row.profession,
          gender: row.gender,
        },
      })
    } catch (err) {
      console.error('GET /persons/:personId/full:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت اطلاعات تجمیعی' })
    }
  }

  async getContacts(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const dataRows = await personActions.listPersonContacts(person.rand_id) as PersonContact[]
      const data = dataRows.map(personActions.toPersonContactApiFromModel)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/:personId/contacts:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت تماس‌ها' })
    }
  }

  async addContact(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      if (!body.type || !body.value) {
        res.status(400).json({ ok: false, message: 'type و value الزامی هستند' })
        return
      }
      const row = await personActions.addPersonContact(person.rand_id, {
        type: String(body.type),
        value: String(body.value),
        isverif: body.isverif,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در افزودن تماس' })
        return
      }
      res.status(201).json({
        ok: true,
        data: personActions.toPersonContactApi(row),
      })
    } catch (err) {
      console.error('POST /persons/:personId/contacts:', err)
      res.status(500).json({ ok: false, message: 'خطا در افزودن تماس' })
    }
  }

  async updateContact(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const contactId = req.params.contactId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(contactId, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'contactId باید عدد باشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const hasFields = body && (body.type !== undefined || body.value !== undefined || body.isverif !== undefined || body.status !== undefined)
      if (!hasFields) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await personActions.updatePersonContact(person.rand_id, rowId, body)
      if (!row) {
        res.status(404).json({ ok: false, message: 'تماس یافت نشد' })
        return
      }
      res.json({
        ok: true,
        data: personActions.toPersonContactApi(row),
      })
    } catch (err) {
      console.error('PATCH /persons/:personId/contacts/:contactId:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی تماس' })
    }
  }

  async deleteContact(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const contactId = req.params.contactId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(contactId, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'contactId باید عدد باشد' })
        return
      }
      const ok = await personActions.deletePersonContact(person.rand_id, rowId)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'تماس یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /persons/:personId/contacts/:contactId:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف تماس' })
    }
  }

  async getAddresses(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const dataRows = await personActions.listPersonAddresses(person.rand_id) as PersonAddress[]
      const data = dataRows.map(personActions.toPersonAddressApiFromModel)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/:personId/addresses:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت آدرس‌ها' })
    }
  }

  async getAddressById(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const addressId = req.params.addressId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(addressId, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'addressId باید عدد باشد' })
        return
      }
      const row = await personActions.getPersonAddress(person.rand_id, rowId)
      if (!row) {
        res.status(404).json({ ok: false, message: 'آدرس یافت نشد' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonAddressApiFromModel(row) })
    } catch (err) {
      console.error('GET /persons/:personId/addresses/:addressId:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت آدرس' })
    }
  }

  async addAddress(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const type = String(body.type ?? body.addressType ?? '').trim()
      const address = String(body.address ?? body.address_line ?? body.addressLine ?? '').trim()
      const postcode = String(body.postcode ?? body.postal_code ?? body.postalCode ?? '').trim()
      if (!type || !address || !postcode) {
        res.status(400).json({ ok: false, message: 'type، address و postcode الزامی هستند' })
        return
      }
      const row = await personActions.addPersonAddress(person.rand_id, {
        type,
        address,
        postcode,
        phone_number: body.phone_number ?? body.phoneNumber,
        isverif: body.isverif ?? body.isVerified,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در افزودن آدرس' })
        return
      }
      res.status(201).json({ ok: true, data: personActions.toPersonAddressApi(row) })
    } catch (err) {
      console.error('POST /persons/:personId/addresses:', err)
      res.status(500).json({ ok: false, message: 'خطا در افزودن آدرس' })
    }
  }

  async updateAddress(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const addressId = req.params.addressId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(addressId, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'addressId باید عدد باشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const patch: Record<string, unknown> = {}
      if (body.type !== undefined || body.addressType !== undefined) {
        patch.type = body.type ?? body.addressType
      }
      if (body.address !== undefined || body.address_line !== undefined || body.addressLine !== undefined) {
        patch.address = body.address ?? body.address_line ?? body.addressLine
      }
      if (body.postcode !== undefined || body.postal_code !== undefined || body.postalCode !== undefined) {
        patch.postcode = body.postcode ?? body.postal_code ?? body.postalCode
      }
      if (body.phone_number !== undefined || body.phoneNumber !== undefined) {
        patch.phone_number = body.phone_number ?? body.phoneNumber
      }
      if (body.isverif !== undefined || body.isVerified !== undefined) {
        patch.isverif = body.isverif ?? body.isVerified
      }
      if (body.status !== undefined) patch.status = body.status
      if (Object.keys(patch).length === 0) {
        res.status(400).json({ ok: false, message: 'هیچ فیلدی برای به‌روزرسانی ارسال نشده' })
        return
      }
      const row = await personActions.updatePersonAddress(person.rand_id, rowId, patch)
      if (!row) {
        res.status(404).json({ ok: false, message: 'آدرس یافت نشد' })
        return
      }
      res.json({ ok: true, data: personActions.toPersonAddressApi(row) })
    } catch (err) {
      console.error('PATCH /persons/:personId/addresses/:addressId:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی آدرس' })
    }
  }

  async deleteAddress(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const addressId = req.params.addressId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(addressId, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'addressId باید عدد باشد' })
        return
      }
      const ok = await personActions.deletePersonAddress(person.rand_id, rowId)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'آدرس یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /persons/:personId/addresses/:addressId:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف آدرس' })
    }
  }

  async getDemographics(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const includeSensitive = String(req.query.include_sensitive || '').toLowerCase() === 'true'
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const row = await personActions.getPersonDemographics(person.rand_id, includeSensitive)
      if (!row) {
        res.json({ ok: true, data: null })
        return
      }
      res.json({
        ok: true,
        data: {
          rowId: row.row_id,
          randId: row.rand_id,
          revisionSequence: row.revisionsequence,
          updatedAt: row.updatedat,
          gender: row.gender,
          birthDate: row.birthdate,
          birthMeta: row.birthmeta,
          status: row.status,
        },
      })
    } catch (err) {
      console.error('GET /persons/:personId/demographics:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت دموگرافیک' })
    }
  }

  async putDemographics(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const row = await personActions.upsertPersonDemographics(person.rand_id, {
        gender: body.gender,
        birth_date: body.birth_date,
        birth_meta: body.birth_meta,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در ذخیره دموگرافیک' })
        return
      }
      res.json({
        ok: true,
        data: personActions.toPersonDemographicsApi(row),
      })
    } catch (err) {
      console.error('PUT /persons/:personId/demographics:', err)
      res.status(500).json({ ok: false, message: 'خطا در ذخیره دموگرافیک' })
    }
  }

  async getFamily(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const data = await personActions.listPersonFamily(person.rand_id)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/:personId/family:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت خانواده' })
    }
  }

  async getChildren(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const data = await personActions.listChildrenForGuardian(person.rand_id)
      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/:personId/children:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت لیست فرزندان' })
    }
  }

  async addFamily(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const row = await personActions.addPersonFamily(person.rand_id, {
        family_rand_id: body.family_rand_id,
        relationship: body.relationship,
        meta: body.meta,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در افزودن رابطه خانوادگی' })
        return
      }
      res.status(201).json({
        ok: true,
        data: personActions.toPersonFamilyApi(row),
      })
    } catch (err) {
      console.error('POST /persons/:personId/family:', err)
      res.status(500).json({ ok: false, message: 'خطا در افزودن رابطه خانوادگی' })
    }
  }

  async updateFamily(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const rowIdParam = req.params.rowId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(rowIdParam, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'rowId باید عدد باشد' })
        return
      }
      const row = await personActions.updatePersonFamily(person.rand_id, rowId, req.body as Record<string, unknown>)
      if (!row) {
        res.status(404).json({ ok: false, message: 'رابطه خانوادگی یافت نشد' })
        return
      }
      res.json({
        ok: true,
        data: personActions.toPersonFamilyApi(row),
      })
    } catch (err) {
      console.error('PATCH /persons/:personId/family/:rowId:', err)
      res.status(500).json({ ok: false, message: 'خطا در به‌روزرسانی رابطه خانوادگی' })
    }
  }

  async deleteFamily(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const rowIdParam = req.params.rowId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const rowId = parseInt(rowIdParam, 10)
      if (Number.isNaN(rowId)) {
        res.status(400).json({ ok: false, message: 'rowId باید عدد باشد' })
        return
      }
      const ok = await personActions.deletePersonFamily(person.rand_id, rowId)
      if (!ok) {
        res.status(404).json({ ok: false, message: 'رابطه خانوادگی یافت نشد' })
        return
      }
      res.json({ ok: true, message: 'حذف شد' })
    } catch (err) {
      console.error('DELETE /persons/:personId/family/:rowId:', err)
      res.status(500).json({ ok: false, message: 'خطا در حذف رابطه خانوادگی' })
    }
  }

  async getProfession(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const row = await personActions.getPersonProfession(person.rand_id)
      if (!row) {
        res.json({ ok: true, data: null })
        return
      }
      res.json({
        ok: true,
        data: personActions.toPersonProfessionApiFromModel(row),
      })
    } catch (err) {
      console.error('GET /persons/:personId/profession:', err)
      res.status(500).json({ ok: false, message: 'خطا در دریافت حرفه' })
    }
  }

  async putProfession(req: Request, res: Response): Promise<void> {
    try {
      const personId = req.params.personId
      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }
      const body = req.body as Record<string, unknown>
      const row = await personActions.upsertPersonProfession(person.rand_id, {
        meta: body.meta,
        status: (body.status as number) ?? 1,
      })
      if (!row) {
        res.status(500).json({ ok: false, message: 'خطا در ذخیره حرفه' })
        return
      }
      res.json({
        ok: true,
        data: personActions.toPersonProfessionApi(row),
      })
    } catch (err) {
      console.error('PUT /persons/:personId/profession:', err)
      res.status(500).json({ ok: false, message: 'خطا در ذخیره حرفه' })
    }
  }

  /**
   * ثبت‌نام دانش‌آموز از UPRO — roles.student + meta سال تحصیلی.
   * Query: academicYear?, includeDetails=true|false, schoolOrgPath?
   */
  async getStudentEnrollment(req: Request, res: Response): Promise<void> {
    try {
      const personId = String(req.params.personId ?? req.params.id ?? '').trim()
      if (!personId) {
        res.status(400).json({ ok: false, message: 'personId الزامی است' })
        return
      }

      const person = await personActions.findPersonById(personId)
      if (!person) {
        res.status(404).json({ ok: false, message: 'شخص یافت نشد' })
        return
      }

      const q = req.query as Record<string, unknown>
      const includeDetails = q.includeDetails === 'true' || q.includeDetails === '1'
      const data = await resolveStudentEnrollment({
        personId: person.rand_id,
        academicYear: q.academicYear != null ? String(q.academicYear) : undefined,
        includeDetails,
        schoolOrgPath: q.schoolOrgPath != null ? String(q.schoolOrgPath) : null,
      })

      res.json({ ok: true, data })
    } catch (err) {
      console.error('GET /persons/:personId/student-enrollment:', err)
      res.status(500).json({ ok: false, message: 'خطا در resolve ثبت‌نام دانش‌آموز' })
    }
  }
}

export const personController = new PersonController()
