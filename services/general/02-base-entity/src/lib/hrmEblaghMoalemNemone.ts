/**
 * ابلاغ معلم نمونه — کامیت سالانهٔ HRM (`hrm.bkfv14_eblaghformoalemnemone`).
 * جدول هر سال به‌روز می‌شود و عملاً سال تحصیلی جاری را نگه می‌دارد.
 */

export const HRM_EBLAGH_MOALEM_NEMONE_TABLE = 'hrm.bkfv14_eblaghformoalemnemone'

/** سقف حفاظتی برای یک پاسخ — ابلاغ یک فرد معمولاً چند ردیف است. */
export const HRM_EBLAGH_LOOKUP_MAX_ROWS = 500

/** سقف جدا برای lookup با کد مدرسه (اصلی + ضمیمه در یک پاسخ). */
export const HRM_EBLAGH_LOOKUP_MAX_ROWS_BY_ORG_UNIT = 3000

/** سقف تعداد کد واحد در یک درخواست. */
export const HRM_EBLAGH_LOOKUP_MAX_ORG_UNIT_CODES = 32

export type HrmEblaghMoalemNemoneRow = {
  rowId: number
  employeeId: string | null
  firstName: string | null
  lastName: string | null
  nationalId: string | null
  /** واحد سازمانی محل ابلاغ */
  orgUnitCode: string | null
  orgUnitDesc: string | null
  teachingHourTypeKey: string | null
  teachingHourTypeDesc: string | null
  significationHours: string | null
  orgPositionDesc: string | null
  orgPositionCode: string | null
  /**
   * واحد سازمانی اصلی فرد بین رکوردهای ابلاغ
   * (ممکن است با واحد همین ردیف یکی نباشد)
   */
  orgUnitCodeMain: string | null
  orgUnitDescMain: string | null
  /**
   * شرط حقوقی ابلاغ (`bkft2_significationdetail_salarycondition`).
   * مقدار `9` = این مدرسه/واحد، واحد سازمانی اصلی فرد است.
   */
  salaryCondition: string | null
  prRandId: string | null
  orPath: string | null
  orMainPath: string | null
  regionCode: string | null
  unitAttributeCode: string | null
  unitAttributeDesc: string | null
  schoolGenderCode: string | null
  schoolGenderValue: string | null
  educationalPeriodCode: string | null
  educationalPeriodDesc: string | null
  supervisorPkey: string | null
  meta: unknown
  runTypeEduUnitPkey: string | null
  /**
   * واحد سازمانی اصلی فرد برای این ردیف —
   * منبع حقیقت: `salaryCondition === "9"`
   */
  isMainOrgUnit: boolean
  /**
   * ابلاغ روی واحد ضمیمه است — `orgUnitCode !== orgUnitCodeMain`
   * (معادل ویو ORGV104 بدون ساختن ویو).
   */
  isAttachment: boolean
}

export type HrmEblaghLookupQuery = {
  prRandIds: string[]
  nationalIds: string[]
  employeeIds: string[]
  /** کد واحد/مدرسه — تطبیق فقط با محل ابلاغ (`orgt1_orgunits_code`) */
  orgUnitCodes: string[]
  /**
   * اگر true باشد و کد ضمیمه بدهی، کد اصلی از همان ابلاغ‌ها خوانده می‌شود
   * و ابلاغ‌های ثبت‌شده روی خودِ اصلی هم می‌آیند (عوامل و پرسنل از هر دو مدرسه).
   * تطبیق هرگز روی `orgt1_orgunits_code_main` نیست تا کادر ضمیمه‌های خواهر قاطی نشود.
   */
  includeMainSchool: boolean
}

export type HrmEblaghDbRow = {
  row_id: string | number | null
  empt1_employees_id: string | null
  empt1_employees_name: string | null
  empt1_employees_lastname: string | null
  empt1_employees_nationalid: string | null
  orgt1_orgunits_code: string | null
  orgt1_orgunits_desc: string | null
  bkft3_teachinghourtype_pkey: string | null
  bkft3_teachinghourtype_description: string | null
  bkft2_significationdetail_hours: string | null
  orgt3_orgposition_desc: string | null
  orgt3_orgposition_code: string | null
  orgt1_orgunits_code_main: string | null
  orgt1_orgunits_desc_main: string | null
  bkft2_significationdetail_salarycondition: string | null
  pr_rand_id: string | null
  or_path: string | null
  or_main_path: string | null
  regioncode: string | null
  orgt46_unitattribute_code: string | null
  orgt46_unitattribute_desc: string | null
  schoolgendercode: string | null
  schoolgendervalue: string | null
  pubt7_educationalperiod_code: string | null
  pubt7_educationalperiod_desc: string | null
  bkft86_supervisor_pkey: string | null
  meta: unknown
  orgt39_runtypeeduunit_pkey: string | null
}

function strOrNull(value: unknown): string | null {
  const s = String(value ?? '').trim()
  return s ? s : null
}

/** کد ملی ۱۰ رقمی (رقم فارسی/عربی → لاتین، pad در صورت نیاز). */
export function normalizeHrmNationalId(raw: unknown): string {
  const digits = String(raw ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\D/g, '')
    .trim()
  if (!digits) return ''
  if (digits.length > 10) return digits.slice(-10)
  return digits.padStart(10, '0')
}

export function normalizeHrmEmployeeId(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\s+/g, '')
    .trim()
}

export function normalizeHrmPrRandId(raw: unknown): string {
  return String(raw ?? '').trim()
}

export function normalizeHrmOrgUnitCode(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)))
    .replace(/\s+/g, '')
    .trim()
}

function readBooleanFlag(
  body: Record<string, unknown> | null | undefined,
  keys: string[],
  defaultValue: boolean,
): boolean {
  if (!body) return defaultValue
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(body, key)) continue
    const raw = body[key]
    if (typeof raw === 'boolean') return raw
    const s = String(raw ?? '')
      .trim()
      .toLowerCase()
    if (s === '0' || s === 'false' || s === 'no') return false
    if (s === '1' || s === 'true' || s === 'yes') return true
  }
  return defaultValue
}

function uniqNonEmpty(values: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const v of values) {
    if (!v || seen.has(v)) continue
    seen.add(v)
    out.push(v)
  }
  return out
}

function readOneOrMany(body: Record<string, unknown> | null | undefined, keys: string[]): string[] {
  if (!body) return []
  const out: string[] = []
  for (const key of keys) {
    const raw = body[key]
    if (Array.isArray(raw)) {
      for (const item of raw) out.push(String(item ?? ''))
    } else if (raw != null && raw !== '') {
      out.push(String(raw))
    }
  }
  return out
}

/**
 * پارس ورودی lookup از query/body.
 * حداقل یکی از prRandId(s) / nationalId(s) / employeeId(s) / orgUnitCode(s) لازم است.
 */
export function parseHrmEblaghLookupQuery(
  input: Record<string, unknown> | null | undefined,
): HrmEblaghLookupQuery {
  const prRandIds = uniqNonEmpty(
    readOneOrMany(input, ['prRandId', 'prRandIds', 'pr_rand_id', 'pr_rand_ids']).map(normalizeHrmPrRandId),
  )
  const nationalIds = uniqNonEmpty(
    readOneOrMany(input, ['nationalId', 'nationalIds', 'nationalCode', 'natcode', 'empt1_employees_nationalid']).map(
      normalizeHrmNationalId,
    ),
  ).filter((id) => id.length === 10)
  const employeeIds = uniqNonEmpty(
    readOneOrMany(input, ['employeeId', 'employeeIds', 'personnelId', 'empt1_employees_id']).map(
      normalizeHrmEmployeeId,
    ),
  )
  const orgUnitCodes = uniqNonEmpty(
    readOneOrMany(input, [
      'orgUnitCode',
      'orgUnitCodes',
      'orgt1_orgunits_code',
      'unitCode',
      'unitCodes',
      'schoolLocalId',
      'schoolLocalIds',
    ]).map(normalizeHrmOrgUnitCode),
  ).slice(0, HRM_EBLAGH_LOOKUP_MAX_ORG_UNIT_CODES)

  const includeMainSchool = readBooleanFlag(
    input,
    ['includeMainSchool', 'include_main_school', 'includeMainUnit'],
    true,
  )

  return { prRandIds, nationalIds, employeeIds, orgUnitCodes, includeMainSchool }
}

export function assertHrmEblaghLookupQuery(query: HrmEblaghLookupQuery): void {
  if (
    !query.prRandIds.length &&
    !query.nationalIds.length &&
    !query.employeeIds.length &&
    !query.orgUnitCodes.length
  ) {
    throw new Error(
      'حداقل یکی از prRandId / nationalId / employeeId / orgUnitCode (یا آرایهٔ جمعی آن‌ها) الزامی است',
    )
  }
}

/**
 * کدهای محل ابلاغ که lookup باید برگرداند.
 * `mainsOfRequestedPostings` = `orgt1_orgunits_code_main` ردیف‌هایی که
 * `orgt1_orgunits_code` همان کد درخواست‌شده است — نه همهٔ کسانی که mainشان اینجاست.
 */
export function resolveHrmOrgUnitPostingCodes(params: {
  requestedCodes: string[]
  includeMainSchool: boolean
  mainsOfRequestedPostings: string[]
}): string[] {
  const requested = uniqNonEmpty(params.requestedCodes.map(normalizeHrmOrgUnitCode))
  if (!params.includeMainSchool) return requested
  return uniqNonEmpty([
    ...requested,
    ...params.mainsOfRequestedPostings.map(normalizeHrmOrgUnitCode),
  ])
}

/** کد شرط حقوقی = واحد سازمانی اصلی فرد در این ابلاغ */
export const HRM_EBLAGH_MAIN_ORG_SALARY_CONDITION = '9'

export function computeIsMainOrgUnit(salaryCondition: string | null | undefined): boolean {
  return String(salaryCondition ?? '').trim() === HRM_EBLAGH_MAIN_ORG_SALARY_CONDITION
}

/** ضمیمه بودن ردیف ابلاغ: کد واحد همین ابلاغ با کد واحد اصلی فرق دارد. */
export function computeIsAttachment(
  orgUnitCode: string | null | undefined,
  orgUnitCodeMain: string | null | undefined,
): boolean {
  const unit = strOrNull(orgUnitCode)
  const main = strOrNull(orgUnitCodeMain)
  return Boolean(unit && main && unit !== main)
}

export function mapHrmEblaghDbRow(row: HrmEblaghDbRow): HrmEblaghMoalemNemoneRow {
  const orgUnitCode = strOrNull(row.orgt1_orgunits_code)
  const orgUnitCodeMain = strOrNull(row.orgt1_orgunits_code_main)
  const orPath = strOrNull(row.or_path)
  const orMainPath = strOrNull(row.or_main_path)
  const rowIdRaw = row.row_id
  const rowId = typeof rowIdRaw === 'number' ? rowIdRaw : Number(String(rowIdRaw ?? '').trim())

  const mapped: HrmEblaghMoalemNemoneRow = {
    rowId: Number.isFinite(rowId) ? rowId : 0,
    employeeId: strOrNull(row.empt1_employees_id),
    firstName: strOrNull(row.empt1_employees_name),
    lastName: strOrNull(row.empt1_employees_lastname),
    nationalId: strOrNull(row.empt1_employees_nationalid),
    orgUnitCode,
    orgUnitDesc: strOrNull(row.orgt1_orgunits_desc),
    teachingHourTypeKey: strOrNull(row.bkft3_teachinghourtype_pkey),
    teachingHourTypeDesc: strOrNull(row.bkft3_teachinghourtype_description),
    significationHours: strOrNull(row.bkft2_significationdetail_hours),
    orgPositionDesc: strOrNull(row.orgt3_orgposition_desc),
    orgPositionCode: strOrNull(row.orgt3_orgposition_code),
    orgUnitCodeMain,
    orgUnitDescMain: strOrNull(row.orgt1_orgunits_desc_main),
    salaryCondition: strOrNull(row.bkft2_significationdetail_salarycondition),
    prRandId: strOrNull(row.pr_rand_id),
    orPath,
    orMainPath,
    regionCode: strOrNull(row.regioncode),
    unitAttributeCode: strOrNull(row.orgt46_unitattribute_code),
    unitAttributeDesc: strOrNull(row.orgt46_unitattribute_desc),
    schoolGenderCode: strOrNull(row.schoolgendercode),
    schoolGenderValue: strOrNull(row.schoolgendervalue),
    educationalPeriodCode: strOrNull(row.pubt7_educationalperiod_code),
    educationalPeriodDesc: strOrNull(row.pubt7_educationalperiod_desc),
    supervisorPkey: strOrNull(row.bkft86_supervisor_pkey),
    meta: row.meta ?? null,
    runTypeEduUnitPkey: strOrNull(row.orgt39_runtypeeduunit_pkey),
    isMainOrgUnit: false,
    isAttachment: false,
  }
  mapped.isMainOrgUnit = computeIsMainOrgUnit(mapped.salaryCondition)
  mapped.isAttachment = computeIsAttachment(mapped.orgUnitCode, mapped.orgUnitCodeMain)
  return mapped
}
