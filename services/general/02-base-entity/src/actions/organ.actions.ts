import { Op, WhereOptions } from 'sequelize'
import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { Organ } from '../models/index.js'
import { generateRandId, paginationParams, isRowId } from '../lib/utils.js'
import { OrganCreationAttributes } from '../models/Organ.js'
import {
  isVocationalStagetypeId,
  parseVocationalOnlyQuery,
  parseStagetypeIdFromSida2,
  sqlVocationalSchoolFromSida2,
} from '../lib/vocationalSchool.js'
import { filterOrganPathsBySida2Criteria } from './studentProfileScope.actions.js'
import { vocationalOrganSida2Criteria } from '../lib/studentProfileScope.js'

export {
  VOCATIONAL_STAGETYPE_IDS,
  isVocationalStagetypeId,
  isVocationalSchoolFromSida2,
  parseStagetypeIdFromSida2,
  parseVocationalOnlyQuery,
} from '../lib/vocationalSchool.js'

const ORGAN_TABLE = 'entity.ir_organs'

/** سطح path در DB (همان public.get_path_level). */
const SQL_PATH_LEVEL = 'public.get_path_level(path[1]::text)'

/** مسیرهای سطح ۳ در ir_organs که اداره کل استان نیستند. */
const EXCLUDED_PROVINCE_PATHS = ['IR2O2Oy', 'IR2O2Oz' , 'IR2O2Ox'] as const

const EXCLUDED_PROVINCE_PATHS_SET = new Set<string>(EXCLUDED_PROVINCE_PATHS)

/** زیررشتهٔ نام — هر منطقه‌ای که نامش شامل این‌ها باشد در hierarchy نمی‌آید. */
const EXCLUDED_DISTRICT_NAME_KEYWORDS = ['استثنایی', 'بازنشستگی'] as const

const PROVINCE_PATH_LEVEL = 3
const DISTRICT_PATH_LEVEL = 4
/** مناطق فعال در hierarchy — رکوردهای دیگر (مثلاً status≠۸) در dropdown منطقه نمی‌آیند. */
const ACTIVE_DISTRICT_STATUS = 8
/** سطح path مدرسه در production. */
const SCHOOL_PATH_LEVEL = 5

const HQ_BASE_PATH = 'IR2O2'

/** تعداد بخش‌های مسیر v2 — معادل public.get_path_level (برای فیلتر سمت اپ). */
export function getPathSegmentCount(path: string): number {
  const parts = String(path ?? '').trim().match(/[A-Z]+[0-9a-z]+/g)
  return parts?.length ?? 0
}

async function getDbPathLevel(path: string): Promise<number> {
  const [row] = await sequelize.query<{ level: number }>(
    `SELECT public.get_path_level($1::text)::int AS level`,
    { bind: [String(path ?? '').trim()], type: QueryTypes.SELECT },
  )
  return Number(row?.level ?? 0) || 0
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalizeOrganName(name: string): string {
  return String(name ?? '').trim().replace(/\s+/g, ' ')
}

/** منطقهٔ با نام حاوی «استثنایی» یا «بازنشستگی» — در dropdown مناطق نمی‌آید. */
export function isExcludedDistrictName(name: string | null | undefined): boolean {
  const n = normalizeOrganName(String(name ?? ''))
  if (!n) return false
  return EXCLUDED_DISTRICT_NAME_KEYWORDS.some((kw) => n.includes(kw))
}

const SQL_EXCLUDE_DISTRICT_NAMES =
  EXCLUDED_DISTRICT_NAME_KEYWORDS.map((kw) => `TRIM(name) NOT ILIKE ${sequelize.escape(`%${kw}%`)}`).join(
    ' AND ',
  )

/**
 * پسوند فرزند مستقیم در path v2: جداکننده `O`، بعد از آن فقط رقم و حروف کوچک (بدون محدودیت تعداد).
 * مثال‌های معتبر: `O9`، `O12`، `O2325`، `Oa` — نامعتبر: `OKBq` (حرف بزرگ)، `KBqKBi` (بدون O اول).
 */
const ORGAN_PATH_DIRECT_CHILD_SUFFIX = /^O[0-9a-z]+$/

/** مسیر فرزند مستقیم در SQL (~): basePath + O + شناسه [0-9a-z]+ */
function buildDirectChildPathRegex(basePath: string): string {
  return `^${escapeRegExp(basePath)}O[0-9a-z]+$`
}

/** مدارس زیر استان (شمارش زیر هر منطقه): استان + O + منطقه + O + مدرسه — هر دو شناسه [0-9a-z]+ */
function buildSchoolUnderProvinceRegex(provincePath: string): string {
  return `^${escapeRegExp(provincePath)}O[0-9a-z]+O[0-9a-z]+$`
}

function isCanonicalDirectChild(path: string, basePath: string, expectedLevel: number): boolean {
  const p = String(path ?? '').trim()
  const base = String(basePath ?? '').trim()
  if (!p || !base || getPathSegmentCount(p) !== expectedLevel) return false
  if (!p.startsWith(base)) return false
  const suffix = p.slice(base.length)
  return ORGAN_PATH_DIRECT_CHILD_SUFFIX.test(suffix)
}

/** اداره کل / استان: سطح ۳ زیر IR2O2 — پسوند O+[0-9a-z]+ (مثلاً IR2O2O8، IR2O2Oc). */
export function isProvinceOrganPath(path: string): boolean {
  const p = String(path ?? '').trim()
  if (EXCLUDED_PROVINCE_PATHS_SET.has(p)) return false
  return isCanonicalDirectChild(p, HQ_BASE_PATH, PROVINCE_PATH_LEVEL)
}

/** منطقه: سطح ۴ زیر استان — همان قانون پسوند (مثلاً IR2O2OcO12). */
export function isDistrictOrganPath(
  path: string,
  provincePath: string,
  name?: string | null,
): boolean {
  if (isExcludedDistrictName(name)) return false
  return isCanonicalDirectChild(path, provincePath, DISTRICT_PATH_LEVEL)
}

/** مدرسه: سطح ۵ زیر منطقه — همان قانون پسوند (مثلاً IR2O2O8O9Oa، IR2O2O8O9O10801211). */
export function isSchoolOrganPath(path: string, districtPath: string): boolean {
  return isCanonicalDirectChild(path, districtPath, SCHOOL_PATH_LEVEL)
}

export async function findOrganById(id: string): Promise<{ rowid: number; randid: string } | null> {
  const [row] = await sequelize.query<{ rowid: number; randid: string }>(
    `SELECT row_id AS rowid, rand_id AS randid FROM entity.ir_organs WHERE ${isRowId(id) ? 'row_id = :id' : 'rand_id = :id'}`,
    { replacements: { id: isRowId(id) ? parseInt(id, 10) : id }, type: QueryTypes.SELECT }
  )
  return row ?? null
}

export async function listOrgans(query: Record<string, unknown>) {
  const { page, limit, offset } = paginationParams(query)
  const status = query.status as string | undefined
  const local_id = query.local_id as string | undefined
  const path_prefix = query.path as string | undefined
  const path_level = query.path_level as string | undefined
  const search = query.search as string | undefined
  /** پارامتر q برای جستجو در نام و مسیر (هم‌ساز با فرانت IAM و Gateway) */
  const q = (query.q as string) ?? search

  const whereConditions: unknown[] = []
  const replacements: Record<string, unknown> = {}

  if (status !== undefined && status !== '') {
    whereConditions.push({ status: Number(status) })
  }
  if (local_id) {
    whereConditions.push({ local_id })
  }
  if (path_prefix) {
    replacements.path_prefix = `${path_prefix}%`
    whereConditions.push(
      sequelize.literal('(path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] LIKE :path_prefix)')
    )
  }
  if (path_level !== undefined && path_level !== '') {
    const level = parseInt(path_level, 10)
    if (!Number.isNaN(level) && level >= 0) {
      replacements.path_level = level
      whereConditions.push(
        sequelize.literal('(path IS NOT NULL AND array_length(path, 1) = :path_level)')
      )
    }
  }
  if (q && String(q).trim()) {
    const qTerm = String(q).trim()
    whereConditions.push({ name: { [Op.iLike]: `%${qTerm}%` } })
  }
  const vocationalOnly = parseVocationalOnlyQuery(query)
  if (vocationalOnly) {
    whereConditions.push(sequelize.literal(sqlVocationalSchoolFromSida2()))
  }

  const where =
    whereConditions.length > 0
      ? { [Op.and]: whereConditions }
      : undefined

  const { count: total, rows } = await Organ.findAndCountAll({
    where: where as WhereOptions,
    replacements: Object.keys(replacements).length > 0 ? replacements : undefined,
    limit,
    offset,
    order: [['up', 'DESC']],
  })

  const data = rows.map((row) => toOrganApi(row))
  return { data, pagination: { page, limit, total } }
}

export async function getOrganById(id: string) {
  const where: WhereOptions = isRowId(id) ? { row_id: parseInt(id, 10) } : { rand_id: id }
  const row = await Organ.findOne({ where })
  return row ?? null
}

function safeJson(v: unknown): Record<string, unknown> | null {
  if (!v) return null
  if (typeof v === 'object') return v as Record<string, unknown>
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v)
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
    } catch {
      return null
    }
  }
  return null
}

export type SchoolSida2Profile = {
  id: string | null
  path: string | null
  /** نام نمایشی از ir_organs */
  name: string | null
  /** کد مدرسه در ir_organs */
  local_id: string | null
  status: number | null
  stagetype_id: number | null
  /** فنی‌حرفه‌ای (۱۲) یا کاردانش (۱۵) */
  is_vocational: boolean
  organizationtype_id: number | null
  schoolmodeltype_id: number | null
  gendertype_id: number | null
}

export async function getSchoolProfileByPath(pathKey: string): Promise<SchoolSida2Profile | null> {
  const p = String(pathKey || '').trim()
  if (!p) return null
  const row = await Organ.findOne({
    where: sequelize.literal(
      `(path IS NOT NULL AND array_length(path, 1) > 0 AND (path[1] = ${sequelize.escape(p)} OR array_to_string(path,'') = ${sequelize.escape(p)}))`,
    ),
  })
  if (!row) return null
  const api = toOrganApi(row as any)
  const sida2 = safeJson((api as any).sida2) ?? safeJson((api as any).metadata?.sida2) ?? null
  const n = (x: unknown) => {
    const v = Number(String(x ?? '').trim())
    return Number.isFinite(v) ? v : null
  }
  const rowName = (row as any).name != null ? String((row as any).name).trim() : ''
  const rowLocal = (row as any).local_id != null ? String((row as any).local_id).trim() : ''
  return {
    id: typeof (sida2 as any)?.id === 'string' ? String((sida2 as any).id) : null,
    path: typeof (row as any).path === 'string' ? String((row as any).path) : String((api as any).path?.[0] ?? p),
    name: rowName || null,
    local_id: rowLocal || null,
    status: n((sida2 as any)?.isactive ?? (sida2 as any)?.status ?? (api as any).status),
    stagetype_id: n((sida2 as any)?.stagetype_id),
    is_vocational: isVocationalStagetypeId(parseStagetypeIdFromSida2(sida2)),
    organizationtype_id: n((sida2 as any)?.organizationtype_id),
    schoolmodeltype_id: n((sida2 as any)?.schoolmodeltype_id),
    gendertype_id: n((sida2 as any)?.gendertype_id),
  }
}

export async function createOrgan(body: Record<string, unknown>) {
  const rand_id = (body.rand_id && String(body.rand_id).trim()) || generateRandId()
  return Organ.create({
    rand_id,
    name: (body.name as string) ?? '',
    path: (body.path as string[] | null) ?? null,
    meta: (body.meta as Record<string, unknown>) ?? null,
    sida: body.sida ?? null,
    local_id: (body.local_id as string) ?? null,
    hrm: body.hrm ?? null,
    sida2: body.sida2 ?? null,
    status: (body.status as number) ?? 1,
  } as OrganCreationAttributes)
}

export async function updateOrgan(randId: string, body: Record<string, unknown>) {
  const row = await Organ.findOne({ where: { rand_id: randId } })
  if (!row) return null
  if (body.name !== undefined) row.name = body.name as string
  if (body.path !== undefined) row.path = body.path as string[] | null
  if (body.meta !== undefined) row.meta = body.meta as Record<string, unknown> | null
  if (body.sida !== undefined) row.sida = body.sida
  if (body.local_id !== undefined) row.local_id = body.local_id as string | null
  if (body.hrm !== undefined) row.hrm = body.hrm
  if (body.sida2 !== undefined) row.sida2 = body.sida2
  if (body.status !== undefined) row.status = body.status as number
  row.rev_seq = (row.rev_seq ?? 0) + 1
  await row.save()
  return row
}

export async function getOrganFinancial(organRandId: string) {
  const rows = await sequelize.query<Record<string, unknown>>(
    `SELECT row_id AS rowid, rand_id AS randid, key, value, status, up AS updatedat
     FROM entity.ir_organs_financial WHERE rand_id = :randId ORDER BY row_id`,
    { replacements: { randId: organRandId }, type: QueryTypes.SELECT }
  )
  return rows.map((r) => ({
    rowId: r.rowid,
    randId: r.randid,
    key: r.key,
    value: r.value,
    status: r.status,
    updatedAt: r.updatedat,
  }))
}

export async function addOrganFinancial(organRandId: string, body: { key: string; value: unknown; status?: number }) {
  const [row] = await sequelize.query<Record<string, unknown>>(
    `INSERT INTO entity.ir_organs_financial (rand_id, key, value, status)
     VALUES (:randId, :key, :value, :status)
     RETURNING row_id AS rowid, rand_id AS randid, key, value, status, up AS updatedat`,
    {
      replacements: {
        randId: organRandId,
        key: body.key,
        value: body.value,
        status: body.status ?? 1,
      },
      type: QueryTypes.SELECT,
    }
  )
  return row ?? null
}

export async function getHierarchy(params: { parentPath: string; vocationalOnly?: boolean }) {
  const { parentPath, vocationalOnly = false } = params
  if (!parentPath || typeof parentPath !== 'string') {
    return { error: 'پارامتر parentPath الزامی هستند' }
  }
  const basePath = parentPath.trim()
  const parentSegmentCount = await getDbPathLevel(basePath)
  const childSegmentCount = parentSegmentCount + 1

  const replacements: Record<string, unknown> = {
    basePathPattern: `${basePath}%`,
    basePath,
    childSegmentCount,
  }

  const excludedProvinceSql = EXCLUDED_PROVINCE_PATHS.map((p) => sequelize.escape(p)).join(', ')

  let extraWhere = ''
  if (childSegmentCount === PROVINCE_PATH_LEVEL) {
    extraWhere = ` AND path[1] ~ :childPathRegex AND path[1] NOT IN (${excludedProvinceSql})`
    replacements.childPathRegex = buildDirectChildPathRegex(basePath)
  } else if (childSegmentCount === DISTRICT_PATH_LEVEL) {
    extraWhere = ` AND path[1] ~ :childPathRegex AND ${SQL_EXCLUDE_DISTRICT_NAMES} AND status = ${ACTIVE_DISTRICT_STATUS}`
    replacements.childPathRegex = buildDirectChildPathRegex(basePath)
  } else if (childSegmentCount === SCHOOL_PATH_LEVEL) {
    extraWhere = ' AND path[1] ~ :childPathRegex AND status = 1'
    if (vocationalOnly) {
      extraWhere += ` AND ${sqlVocationalSchoolFromSida2()}`
    }
    replacements.childPathRegex = buildDirectChildPathRegex(basePath)
  }

  const rows = await Organ.findAll({
    attributes: [
      'rand_id',
      'local_id',
      'name',
      [sequelize.literal('path[1]'), 'path'],
    ],
    where: sequelize.literal(
      `path IS NOT NULL AND array_length(path, 1) > 0
       AND path[1] LIKE :basePathPattern
       AND ${SQL_PATH_LEVEL} = :childSegmentCount
       ${extraWhere}`,
    ),
    replacements,
    order: [['name', 'ASC']],
  })

  let items = rows.map((row) => {
    const j = row.toJSON() as unknown as Record<string, unknown>
    return { rand_id: j.rand_id, local_id: j.local_id, name: j.name, path: j.path }
  })

  if (childSegmentCount === PROVINCE_PATH_LEVEL) {
    items = items.filter((row) => isProvinceOrganPath(String(row.path ?? '')))
  } else if (childSegmentCount === DISTRICT_PATH_LEVEL) {
    items = items.filter((row) =>
      isDistrictOrganPath(String(row.path ?? ''), basePath, String(row.name ?? '')),
    )
  } else if (childSegmentCount === SCHOOL_PATH_LEVEL) {
    items = items.filter((row) => isSchoolOrganPath(String(row.path ?? ''), basePath))
  }

  const type =
    childSegmentCount === PROVINCE_PATH_LEVEL
      ? 'provinces'
      : childSegmentCount === DISTRICT_PATH_LEVEL
        ? 'districts'
        : 'schools'
  return { type, basePath, items }
}

/**
 * شمارش مدارس (get_path_level = 5) زیر هر prefix از یک basePath ثابت.
 *
 * طراحی:
 * - تنها یک scan روی ir_organs انجام می‌شود، **scoped به basePath** (نه کل کشور).
 *   برای همین، فراخوانی این تابع روی basePath = IR2O2 (کل کشور) مجاز نیست
 *   و controller جلویش را می‌گیرد؛ فقط برای استان→مناطق استفاده می‌شود.
 * - شمارش O با length()/replace() (بدون regexp_matches) تا plan‌خوان سنگین نشود.
 * - prefix والد هر مدرسه با string_to_array برش می‌خورد و GROUP BY روی همان انجام می‌شود
 *   تا فقط یک JOIN ندارد و بدون cross join با لیست prefixes کار می‌کند.
 */
export async function getChildrenCountsByPaths(
  paths: string[],
  basePath: string,
  vocationalOnly = false,
): Promise<Record<string, number>> {
  const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))]
  const out: Record<string, number> = Object.fromEntries(unique.map((p) => [p, 0]))
  const base = String(basePath ?? '').trim()
  if (unique.length === 0 || !base) return out

  const baseLevel = await getDbPathLevel(base)
  /** تعداد توکن‌های O-separated برای prefix منطقه (یک سطح بالاتر از base). */
  const districtTokenSliceCount = baseLevel + 1
  const schoolPathRegex =
    baseLevel === PROVINCE_PATH_LEVEL
      ? buildSchoolUnderProvinceRegex(base)
      : buildDirectChildPathRegex(base)

  const vocationalSql = vocationalOnly ? ` AND ${sqlVocationalSchoolFromSida2('o.')}` : ''

  try {
    const rows = await sequelize.query<{ prefix: string; cnt: number }>(
      `SELECT array_to_string((string_to_array(o.path[1], 'O'))[1:$3], 'O') AS prefix,
              COUNT(*)::int AS cnt
         FROM entity.ir_organs o
        WHERE o.path IS NOT NULL
          AND array_length(o.path, 1) > 0
          AND o.path[1] LIKE $1 || '%'
          AND public.get_path_level(o.path[1]::text) = $2
          AND o.status = 1
          AND o.path[1] ~ $4
          ${vocationalSql}
        GROUP BY 1`,
      {
        bind: [base, SCHOOL_PATH_LEVEL, districtTokenSliceCount, schoolPathRegex],
        type: QueryTypes.SELECT,
      },
    )
    for (const r of rows) {
      const prefix = String(r.prefix ?? '').trim()
      if (prefix && prefix in out && isDistrictOrganPath(prefix, base)) {
        out[prefix] = Number(r.cnt) || 0
      }
    }
  } catch (err) {
    console.error('getChildrenCountsByPaths failed:', err)
  }
  return out
}

export async function getChildrenCount(path: string, vocationalOnly = false) {
  const p = String(path ?? '').trim()
  if (!p) return 0
  const schoolPathRegex = buildDirectChildPathRegex(p)
  const vocationalSql = vocationalOnly ? ` AND ${sqlVocationalSchoolFromSida2('o.')}` : ''
  const [row] = await sequelize.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt
       FROM entity.ir_organs o
      WHERE o.path IS NOT NULL
        AND array_length(o.path, 1) > 0
        AND o.path[1] LIKE $1 || '%'
        AND public.get_path_level(o.path[1]::text) = $2
        AND o.status = 1
        AND o.path[1] ~ $3
        ${vocationalSql}`,
    { bind: [p, SCHOOL_PATH_LEVEL, schoolPathRegex], type: QueryTypes.SELECT },
  )
  return Number(row?.cnt ?? 0) || 0
}

/** مسیرهای مدرسه‌ای که sida2.stagetype_id فنی‌حرفه‌ای (۱۲) یا کاردانش (۱۵) دارند */
export async function filterVocationalSchoolPaths(paths: string[]): Promise<Set<string>> {
  return filterOrganPathsBySida2Criteria(paths, vocationalOrganSida2Criteria())
}

export async function isVocationalSchoolPath(path: string): Promise<boolean> {
  const p = String(path ?? '').trim()
  if (!p) return false
  const set = await filterVocationalSchoolPaths([p])
  return set.has(p)
}

/** نام سازمان‌ها به ازای مسیرها. برای سوییچر نقش. هم path[1] و هم array_to_string(path,'') را امتحان می‌کند. */
export async function getOrganNamesByPaths(paths: string[]): Promise<Record<string, string>> {
  if (!paths || paths.length === 0) return {}
  const unique = [...new Set(paths.filter((p) => p && String(p).trim()))]
  const out: Record<string, string> = {}

  const placeholders = unique.map(() => '?').join(', ')
  const rowsByFirst = await sequelize.query<{ path: string; name: string }>(
    `SELECT path[1] AS path, name FROM entity.ir_organs
     WHERE path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] IN (${placeholders})`,
    { replacements: unique, type: QueryTypes.SELECT }
  )
  for (const r of rowsByFirst) {
    if (r?.path != null && r?.name != null) out[String(r.path)] = String(r.name)
  }

  const missing = unique.filter((p) => !out[p])
  if (missing.length > 0) {
    const placeholders2 = missing.map(() => '?').join(', ')
    const rowsByConcat = await sequelize.query<{ path_key: string; name: string }>(
      `SELECT array_to_string(path, '') AS path_key, name FROM entity.ir_organs
       WHERE path IS NOT NULL AND array_length(path, 1) > 0 AND array_to_string(path, '') IN (${placeholders2})`,
      { replacements: missing, type: QueryTypes.SELECT }
    )
    for (const r of rowsByConcat) {
      if (r?.path_key != null && r?.name != null) out[String(r.path_key)] = String(r.name)
    }
  }

  return out
}

export type OrganApiPayload = ReturnType<typeof toOrganApi>

/** رکورد کامل organ به ازای مسیرها — یک یا چند کوئری IN (جایگزین N× GET /organs?path=…) */
export async function getOrgansByPaths(paths: string[]): Promise<Record<string, OrganApiPayload>> {
  if (!paths?.length) return {}
  const unique = [...new Set(paths.map((p) => String(p).trim()).filter(Boolean))]
  const out: Record<string, OrganApiPayload> = {}

  const ingestRows = (rows: Organ[]) => {
    for (const row of rows) {
      const api = toOrganApi(row)
      const pathArr = api.path
      const pathFirst = Array.isArray(pathArr) ? String(pathArr[0] ?? '').trim() : String(pathArr ?? '').trim()
      const pathConcat = Array.isArray(pathArr) ? pathArr.join('') : pathFirst
      if (pathFirst) out[pathFirst] = api
      if (pathConcat && pathConcat !== pathFirst) out[pathConcat] = api
    }
  }

  const chunkSize = 64
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize)
    const placeholders = chunk.map(() => '?').join(', ')
    const rowsByFirst = await Organ.findAll({
      where: sequelize.literal(
        `(path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] IN (${placeholders}))`,
      ),
      replacements: chunk,
    })
    ingestRows(rowsByFirst)

    const missing = chunk.filter((p) => !out[p])
    if (missing.length === 0) continue
    const placeholders2 = missing.map(() => '?').join(', ')
    const rowsByConcat = await Organ.findAll({
      where: sequelize.literal(
        `(path IS NOT NULL AND array_length(path, 1) > 0 AND array_to_string(path, '') IN (${placeholders2}))`,
      ),
      replacements: missing,
    })
    ingestRows(rowsByConcat)
  }

  return out
}

/** کد واحد (local_id) به ازای مسیر سازمانی — برای نمایش کاربری در داشبورد ستاد */
export async function getOrganLocalIdsByPaths(paths: string[]): Promise<Record<string, string>> {
  if (!paths || paths.length === 0) return {}
  const unique = [...new Set(paths.filter((p) => p && String(p).trim()))]
  const out: Record<string, string> = {}

  const placeholders = unique.map(() => '?').join(', ')
  const rowsByFirst = await sequelize.query<{ path: string; local_id: string | null }>(
    `SELECT path[1] AS path, NULLIF(TRIM(local_id), '') AS local_id FROM entity.ir_organs
     WHERE path IS NOT NULL AND array_length(path, 1) > 0 AND path[1] IN (${placeholders})`,
    { replacements: unique, type: QueryTypes.SELECT },
  )
  for (const r of rowsByFirst) {
    if (r?.path != null && r?.local_id) out[String(r.path)] = String(r.local_id)
  }

  const missing = unique.filter((p) => !out[p])
  if (missing.length > 0) {
    const placeholders2 = missing.map(() => '?').join(', ')
    const rowsByConcat = await sequelize.query<{ path_key: string; local_id: string | null }>(
      `SELECT array_to_string(path, '') AS path_key, NULLIF(TRIM(local_id), '') AS local_id FROM entity.ir_organs
       WHERE path IS NOT NULL AND array_length(path, 1) > 0 AND array_to_string(path, '') IN (${placeholders2})`,
      { replacements: missing, type: QueryTypes.SELECT },
    )
    for (const r of rowsByConcat) {
      if (r?.path_key != null && r?.local_id) out[String(r.path_key)] = String(r.local_id)
    }
  }

  return out
}

/** نام سازمان‌ها به ازای local_id — یک کوئری IN؛ برای لیست مدارس سریع‌تر از جستجوی path */
export async function getOrganNamesByLocalIds(localIds: string[]): Promise<Record<string, string>> {
  if (!localIds?.length) return {}
  const unique = [...new Set(localIds.map((id) => String(id).trim()).filter(Boolean))]
  const out: Record<string, string> = {}
  const chunkSize = 128
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize)
    const placeholders = chunk.map(() => '?').join(', ')
    const rows = await sequelize.query<{ local_id: string; name: string }>(
      `SELECT local_id, name FROM entity.ir_organs
       WHERE local_id IN (${placeholders})
         AND TRIM(COALESCE(name, '')) <> ''`,
      { replacements: chunk, type: QueryTypes.SELECT },
    )
    for (const r of rows) {
      if (r?.local_id != null && r?.name != null) {
        out[String(r.local_id)] = String(r.name).trim()
      }
    }
  }
  return out
}

export function toOrganApi(row: Record<string, unknown> | Organ) {
  let r: any = row as Organ | Record<string, unknown>;
  if (row && typeof (row as Organ).toJSON === 'function') {
    r = ((row as unknown as Organ).toJSON() as unknown) as Record<string, unknown>
  }

  return {
    rowId: r.row_id,
    randId: r.rand_id,
    createdAt: r.cr,
    updatedAt: r.up,
    revisionSequence: r.rev_seq,
    status: r.status,
    name: r.name,
    path: r.path,
    metadata: r.meta,
    sida: r.sida,
    localId: r.local_id,
    hrm: r.hrm,
    sida2: r.sida2,
  }

}
