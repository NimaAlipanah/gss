/** ستون‌های مجاز totalschool_dbo.students — هم‌تراز schema */
export const TOTALSCHOOL_STUDENT_COLUMNS = [
  'id',
  'danastudentcode',
  'nationalcode',
  'firstname',
  'lastname',
  'fathername',
  'idno',
  'issueplace',
  'sabtplacecode',
  'birthdate',
  'birthplace',
  'sextype_id',
  'serialid',
  'seritype_id',
  'radifid',
  'entrancetimeyeartype_id',
  'state_id',
  'region_id',
  'school_id',
  'stagetype_id',
  'gradetype_id',
  'major_id',
  'classroom_id',
  'timeyeartype_id',
  'timedoretype_id',
  'studenttype_id',
  'studentstatetype_id',
  'jaheshirahnamaee',
  'nationalitytype_id',
  'religiontype_id',
  'mazhabtype_id',
  'familystatetype_id',
  'fathermadraktype_id',
  'fatherjobtype_id',
  'mothermadraktype_id',
  'motherjobtype_id',
  'bodystatetype_id',
  'lefthand',
  'seektype_id',
  'soldierstatetype_id',
  'marriagestatetype_id',
  'housestatetype_id',
  'homeaddress',
  'homepostalcode',
  'hometelephone',
  'fathermobilenumber',
  'mothermobilenumber',
  'studentmobilenumber',
  'studentemailaddress',
  'mothername',
  'motherlastname',
  'fathernationalcode',
  'mothernationalcode',
  'othernationalcode',
  'fatheremailaddress',
  'motheremailaddress',
  'recordrowversion',
  'sarparast',
  'fatheridno',
  'fatherissueplace',
  'fatherbirthdate',
  'motherbirthdate',
  'otherbirthdate',
  'studentmobilegoverment',
  'fatherworkaddress',
  'motherworkaddress',
  'fatherinsurancenumber',
  'motherinsurancenumber',
] as const

export type TotalschoolStudentColumn = (typeof TOTALSCHOOL_STUDENT_COLUMNS)[number]

const COLUMN_SET = new Set<string>(TOTALSCHOOL_STUDENT_COLUMNS)

export function normalizeTotalschoolNationalCode(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\D/g, '')
    .trim()
}

export function normalizeTotalschoolStudentId(raw: unknown): string {
  return String(raw ?? '').trim()
}

export function parseTotalschoolStudentFields(raw: unknown): TotalschoolStudentColumn[] {
  const tokens: string[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') {
        tokens.push(...item.split(','))
      } else if (item != null) {
        tokens.push(String(item))
      }
    }
  } else if (typeof raw === 'string') {
    tokens.push(...raw.split(','))
  }

  const normalized = tokens.map((t) => t.trim().toLowerCase()).filter(Boolean)
  if (!normalized.length) {
    return [...TOTALSCHOOL_STUDENT_COLUMNS]
  }

  const invalid = normalized.filter((f) => !COLUMN_SET.has(f))
  if (invalid.length) {
    throw new Error(`فیلدهای نامعتبر: ${invalid.join(', ')}`)
  }

  return normalized as TotalschoolStudentColumn[]
}
