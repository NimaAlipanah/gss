import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import {
  parseTotalschoolStudentFields,
  type TotalschoolStudentColumn,
} from '../lib/totalschoolStudentFields.js'

const STUDENTS_TABLE = 'totalschool_dbo.students'

export type LookupTotalschoolStudentInput = {
  nationalcode: string
  /** شناسه رکورد در totalschool_dbo.students — اختیاری؛ بدون id جدیدترین رکورد همان کد ملی */
  id?: string
  /** اگر خالی باشد همه ستون‌ها؛ در غیر این صورت فقط فیلدهای درخواستی */
  fields?: TotalschoolStudentColumn[]
}

export type TotalschoolStudentRow = Partial<Record<TotalschoolStudentColumn, string | null>>

function buildSelectClause(fields: TotalschoolStudentColumn[]): string {
  const unique = [...new Set(fields)]
  return unique.map((col) => `"${col}"`).join(', ')
}

export async function lookupTotalschoolStudent(
  input: LookupTotalschoolStudentInput,
): Promise<TotalschoolStudentRow | null> {
  const nationalcode = String(input.nationalcode ?? '').trim()
  const id = String(input.id ?? '').trim()
  if (!nationalcode) {
    throw new Error('nationalcode الزامی است')
  }

  const fields = input.fields?.length ? input.fields : parseTotalschoolStudentFields(undefined)
  const selectClause = buildSelectClause(fields)

  const rows = id
    ? await sequelize.query<TotalschoolStudentRow>(
        `
          SELECT ${selectClause}
          FROM ${STUDENTS_TABLE}
          WHERE nationalcode = $1
            AND id = $2
          LIMIT 1
        `,
        {
          bind: [nationalcode, id],
          type: QueryTypes.SELECT,
        },
      )
    : await sequelize.query<TotalschoolStudentRow>(
        `
          SELECT ${selectClause}
          FROM ${STUDENTS_TABLE}
          WHERE nationalcode = $1
          ORDER BY timeyeartype_id DESC NULLS LAST, recordrowversion DESC NULLS LAST
          LIMIT 1
        `,
        {
          bind: [nationalcode],
          type: QueryTypes.SELECT,
        },
      )

  return rows[0] ?? null
}

export { parseTotalschoolStudentFields }
