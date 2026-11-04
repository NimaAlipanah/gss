import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import {
  assertHrmEblaghLookupQuery,
  HRM_EBLAGH_LOOKUP_MAX_ROWS,
  HRM_EBLAGH_LOOKUP_MAX_ROWS_BY_ORG_UNIT,
  HRM_EBLAGH_MOALEM_NEMONE_TABLE,
  mapHrmEblaghDbRow,
  type HrmEblaghDbRow,
  type HrmEblaghLookupQuery,
  type HrmEblaghMoalemNemoneRow,
} from '../lib/hrmEblaghMoalemNemone.js'

export type LookupHrmEblaghMoalemNemoneResult = {
  items: HrmEblaghMoalemNemoneRow[]
  count: number
  /** جدول سالانهٔ HRM — اسنپ‌شات سال تحصیلی جاری */
  academicYearScope: 'current'
  truncated: boolean
  query: HrmEblaghLookupQuery
}

/**
 * همهٔ ردیف‌های ابلاغ معلم نمونه برای کلیدهای داده‌شده.
 * فیلترها با OR ترکیب می‌شوند (هر کلید منطبق، ردیف را برمی‌گرداند).
 *
 * orgUnitCodes: فقط محل ابلاغ (`orgt1_orgunits_code`).
 * اگر includeMainSchool=true، از ابلاغ‌های همان کد، واحد اصلی خوانده می‌شود و
 * ابلاغ‌های ثبت‌شده روی خودِ اصلی هم می‌آیند — عوامل و پرسنل از هر دو مدرسه.
 * تطبیق روی code_main نیست تا ضمیمه‌های خواهر قاطی نشوند.
 */
export async function lookupHrmEblaghMoalemNemone(
  query: HrmEblaghLookupQuery,
): Promise<LookupHrmEblaghMoalemNemoneResult> {
  assertHrmEblaghLookupQuery(query)

  const rowLimit = query.orgUnitCodes.length
    ? HRM_EBLAGH_LOOKUP_MAX_ROWS_BY_ORG_UNIT
    : HRM_EBLAGH_LOOKUP_MAX_ROWS

  const rows = await sequelize.query<HrmEblaghDbRow>(
    `
      WITH requested AS (
        SELECT DISTINCT BTRIM(code) AS code
        FROM unnest($4::text[]) AS t(code)
        WHERE BTRIM(code) <> ''
      ),
      seed_mains AS (
        SELECT DISTINCT BTRIM(COALESCE(e.orgt1_orgunits_code_main, '')) AS main_code
        FROM ${HRM_EBLAGH_MOALEM_NEMONE_TABLE} e
        WHERE $5::boolean
          AND EXISTS (SELECT 1 FROM requested)
          AND BTRIM(COALESCE(e.orgt1_orgunits_code, '')) IN (SELECT code FROM requested)
          AND BTRIM(COALESCE(e.orgt1_orgunits_code_main, '')) <> ''
      ),
      expanded AS (
        SELECT code FROM requested
        UNION
        SELECT main_code FROM seed_mains
      )
      SELECT
        row_id,
        empt1_employees_id,
        empt1_employees_name,
        empt1_employees_lastname,
        empt1_employees_nationalid,
        orgt1_orgunits_code,
        orgt1_orgunits_desc,
        bkft3_teachinghourtype_pkey,
        bkft3_teachinghourtype_description,
        bkft2_significationdetail_hours,
        orgt3_orgposition_desc,
        orgt3_orgposition_code,
        orgt1_orgunits_code_main,
        orgt1_orgunits_desc_main,
        bkft2_significationdetail_salarycondition,
        pr_rand_id,
        or_path,
        or_main_path,
        regioncode,
        orgt46_unitattribute_code,
        orgt46_unitattribute_desc,
        schoolgendercode,
        schoolgendervalue,
        pubt7_educationalperiod_code,
        pubt7_educationalperiod_desc,
        bkft86_supervisor_pkey,
        meta,
        orgt39_runtypeeduunit_pkey
      FROM ${HRM_EBLAGH_MOALEM_NEMONE_TABLE} e
      WHERE (
        (cardinality($1::text[]) > 0 AND BTRIM(COALESCE(e.pr_rand_id, '')) = ANY ($1::text[]))
        OR (
          cardinality($2::text[]) > 0
          AND BTRIM(COALESCE(e.empt1_employees_nationalid, '')) = ANY ($2::text[])
        )
        OR (
          cardinality($3::text[]) > 0
          AND BTRIM(COALESCE(e.empt1_employees_id, '')) = ANY ($3::text[])
        )
        OR (
          EXISTS (SELECT 1 FROM requested)
          AND BTRIM(COALESCE(e.orgt1_orgunits_code, '')) IN (SELECT code FROM expanded)
        )
      )
      ORDER BY e.row_id ASC
      LIMIT ${rowLimit + 1}
    `,
    {
      bind: [
        query.prRandIds,
        query.nationalIds,
        query.employeeIds,
        query.orgUnitCodes,
        query.includeMainSchool,
      ],
      type: QueryTypes.SELECT,
    },
  )

  const truncated = rows.length > rowLimit
  const sliced = truncated ? rows.slice(0, rowLimit) : rows
  const items = sliced.map(mapHrmEblaghDbRow)

  return {
    items,
    count: items.length,
    academicYearScope: 'current',
    truncated,
    query,
  }
}
