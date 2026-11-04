import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import * as organActions from './organ.actions.js'
import * as personActions from './person.actions.js'
import * as studentProfileScopeActions from './studentProfileScope.actions.js'
import {
  internshipSchoolPrincipalProfileScope,
  internshipStudentProfileScope,
  preRegisterSchoolPrincipalProfileScope,
  schoolPrincipalProfileScope,
  vocationalOrganSida2Criteria,
  type StudentProfileScope,
} from '../lib/studentProfileScope.js'
import type { JsonFieldCriteria } from '../lib/jsonFieldCriteria.js'

const PERSONS_CONTACTS_TABLE = 'entity.persons_contacts'
const PERSONS_TABLE = 'entity.persons'
const UPRO_PROFILES_TABLE = 'upro.person_organ_profiles'

const EXPERT_BRANCH: Record<'region_expert' | 'province_expert' | 'hq', string> = {
  region_expert: 'apps.internship.roles.region-expert',
  province_expert: 'apps.internship.roles.province-expert',
  hq: 'apps.internship.roles.hq',
}

function normalizeIranMobileDigits(value: string): string {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.startsWith('98') && digits.length === 12) digits = `0${digits.slice(2)}`
  if (digits.startsWith('9') && digits.length === 10) digits = `0${digits}`
  return digits
}

function isValidIranMobileDigits(digits: string): boolean {
  return /^09\d{9}$/.test(digits)
}

function normalizeStoredCellphone(value: string): string {
  const digits = normalizeIranMobileDigits(value.replace(/\+98-/g, '0').replace(/\+98/g, '98'))
  return isValidIranMobileDigits(digits) ? digits : ''
}

function uniqueNonEmpty(values: string[]): string[] {
  return [...new Set(values.map((v) => String(v ?? '').trim()).filter(Boolean))]
}

/** موبایل‌های تأییدشده اشخاص — برای اعلان‌های سرویس-to-service */
export async function findCellphonesForPersonIds(personIds: string[]): Promise<string[]> {
  const ids = uniqueNonEmpty(personIds)
  if (!ids.length) return []

  const rows = await sequelize.query<{ value: string }>(
    `SELECT DISTINCT ON (pr_rand_id) value
     FROM ${PERSONS_CONTACTS_TABLE}
     WHERE pr_rand_id = ANY($1::text[])
       AND type = 'cellphone'
       AND COALESCE(status, 1) = 1
     ORDER BY pr_rand_id, isverif DESC NULLS LAST`,
    { bind: [ids], type: QueryTypes.SELECT },
  )

  const phones: string[] = []
  for (const row of rows) {
    const phone = normalizeStoredCellphone(String(row.value || ''))
    if (phone && !phones.includes(phone)) phones.push(phone)
  }
  return phones
}

export type PersonBrief = {
  displayName: string
  nationalCode: string
}

/** نام + کد ملی — batch */
export async function fetchPersonBriefsByRandIds(
  personIds: string[],
): Promise<Record<string, PersonBrief>> {
  const ids = uniqueNonEmpty(personIds)
  const out: Record<string, PersonBrief> = {}
  if (!ids.length) return out

  const { data } = await personActions.getDisplayNamesByRandIds(ids)
  for (const row of data) {
    const id = String(row.randId || '').trim()
    if (!id) continue
    out[id] = {
      displayName: String(row.displayName || id).trim() || id,
      nationalCode: String(row.nationalCode || '').trim(),
    }
  }
  return out
}

/** مسیر مدرسه (roles.admin) برای هر مدیر — جدیدترین start_date */
export async function resolveSchoolOrgPathsForManagers(
  managerPersonIds: string[],
): Promise<Record<string, string>> {
  const ids = uniqueNonEmpty(managerPersonIds)
  const out: Record<string, string> = {}
  if (!ids.length) return out

  const rows = await sequelize.query<{ pr_rand_id: string; path: string | null }>(
    `SELECT DISTINCT ON (pr_rand_id) pr_rand_id, (or_path)[1] AS path
     FROM ${UPRO_PROFILES_TABLE}
     WHERE pr_rand_id = ANY($1::text[])
       AND branch = 'roles.admin'
       AND COALESCE(status, 1) = 1
       AND (start_date IS NULL OR start_date <= CURRENT_DATE)
       AND (end_date IS NULL OR end_date >= CURRENT_DATE)
     ORDER BY pr_rand_id, start_date DESC NULLS LAST`,
    { bind: [ids], type: QueryTypes.SELECT },
  )

  for (const row of rows) {
    const id = String(row.pr_rand_id || '').trim()
    const path = String(row.path || '').trim()
    if (id && path) out[id] = path
  }
  return out
}

export type ExpertLookupRole = keyof typeof EXPERT_BRANCH

/** کارشناسان دارای نقش اپ در محدودهٔ مسیر مدرسه */
export async function findExpertPersonIds(
  role: ExpertLookupRole,
  schoolOrgPath: string,
): Promise<string[]> {
  const path = String(schoolOrgPath || '').trim()
  const branch = EXPERT_BRANCH[role]
  if (!path || !branch) return []

  const rows = await sequelize.query<{ pr_rand_id: string }>(
    `SELECT DISTINCT pop.pr_rand_id
     FROM ${UPRO_PROFILES_TABLE} pop
     CROSS JOIN LATERAL unnest(pop.or_path) AS op(path)
     WHERE pop.branch = $1
       AND COALESCE(pop.status, 1) = 1
       AND (pop.start_date IS NULL OR pop.start_date <= CURRENT_DATE)
       AND (pop.end_date IS NULL OR pop.end_date >= CURRENT_DATE)
       AND $2 LIKE op.path || '%'
     LIMIT 20`,
    { bind: [branch, path], type: QueryTypes.SELECT },
  )

  return rows.map((row) => String(row.pr_rand_id || '').trim()).filter(Boolean)
}

export async function getLocalIdsByPaths(paths: string[]): Promise<Record<string, string>> {
  return organActions.getOrganLocalIdsByPaths(uniqueNonEmpty(paths))
}

export async function getNamesByPaths(paths: string[]): Promise<Record<string, string>> {
  return organActions.getOrganNamesByPaths(uniqueNonEmpty(paths))
}

export async function getVocationalCheckByPaths(paths: string[]): Promise<Record<string, boolean>> {
  return getOrganSida2ScopeCheckByPaths(paths, vocationalOrganSida2Criteria())
}

export async function getOrganSida2ScopeCheckByPaths(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Record<string, boolean>> {
  return studentProfileScopeActions.getOrganSida2ScopeCheckByPaths(paths, sida2Criteria)
}

export async function filterOrganPathsBySida2Criteria(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Set<string>> {
  return studentProfileScopeActions.filterOrganPathsBySida2Criteria(paths, sida2Criteria)
}

export async function findRoleNotationsMatchingStudentProfileScope(
  personId: string,
  scope: StudentProfileScope,
): Promise<Set<string>> {
  return studentProfileScopeActions.findRoleNotationsMatchingStudentProfileScope(personId, scope)
}

export async function filterRolesByStudentProfileScope(
  personId: string,
  roles: string[],
  scope: StudentProfileScope,
): Promise<string[]> {
  return studentProfileScopeActions.filterRolesByStudentProfileScope(personId, roles, scope)
}

export type { StudentProfileScope } from '../lib/studentProfileScope.js'
export type { JsonFieldCriteria, JsonFieldCriterion } from '../lib/jsonFieldCriteria.js'
export async function findEligibleInternshipStudentRoleNotations(
  personId: string,
  options?: { academicYear?: string; eligibleGrades?: number[] },
): Promise<Set<string>> {
  const scope = internshipStudentProfileScope(
    options?.academicYear,
    options?.eligibleGrades,
  )
  return findRoleNotationsMatchingStudentProfileScope(personId, scope)
}

export async function filterInternshipStudentRolesForPerson(
  personId: string,
  roles: string[],
  scope?: StudentProfileScope,
): Promise<string[]> {
  const resolvedScope = scope ?? internshipStudentProfileScope()
  return filterRolesByStudentProfileScope(personId, roles, resolvedScope)
}

/** فیلتر roles.admin@ بر اساس StudentProfileScope (meta سال + اختیاری sida2 مدرسه). */
export async function filterSchoolPrincipalRolesForPerson(
  personId: string,
  roles: string[],
  scope: StudentProfileScope,
): Promise<string[]> {
  return filterRolesByStudentProfileScope(personId, roles, scope)
}

/** نقش‌های roles.admin@ فعال برای یک شخص و scope */
export async function findSchoolPrincipalRoleNotations(
  personId: string,
  scope: StudentProfileScope,
): Promise<Set<string>> {
  return findRoleNotationsMatchingStudentProfileScope(personId, scope)
}

/** فیلتر roles.admin@ بر اساس meta[academicYear].status در UPRO (پیش‌ثبت‌نام). */
export async function filterPreRegisterSchoolPrincipalRolesForPerson(
  personId: string,
  roles: string[],
  academicYear: string,
): Promise<string[]> {
  return filterSchoolPrincipalRolesForPerson(
    personId,
    roles,
    preRegisterSchoolPrincipalProfileScope(academicYear),
  )
}

/** نقش‌های roles.admin@ که برای سال تحصیلی در UPRO فعال‌اند (پیش‌ثبت‌نام) */
export async function findPreRegisterSchoolPrincipalRoleNotations(
  personId: string,
  academicYear: string,
): Promise<Set<string>> {
  return findSchoolPrincipalRoleNotations(personId, preRegisterSchoolPrincipalProfileScope(academicYear))
}

function normalizeInternshipPrincipalAcademicYears(input?: string | string[]): string[] {
  const raw = Array.isArray(input) ? input : input != null && String(input).trim() !== '' ? [input] : []
  const years = [
    ...new Set(
      raw
        .map((y) => String(y ?? '').trim())
        .filter((y) => /^\d{4}$/.test(y)),
    ),
  ]
  if (years.length) return years
  const fallback =
    String(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR ?? '1404').trim() || '1404'
  return [/^\d{4}$/.test(fallback) ? fallback : '1404']
}

function isRolesAdminNotation(role: string): boolean {
  const full = String(role || '').trim()
  if (!full.includes('@')) return false
  return (full.split('@')[0]?.trim().toLowerCase() ?? '') === 'roles.admin'
}

/** فیلتر roles.admin@ مدیر هنرستان — meta سال + stagetype 12/15 (کارورزی).
 *  `academicYear` تک‌سال یا `academicYears` چندسال (یونیون status=1). */
export async function filterInternshipSchoolPrincipalRolesForPerson(
  personId: string,
  roles: string[],
  academicYear?: string | string[],
): Promise<string[]> {
  const years = normalizeInternshipPrincipalAcademicYears(academicYear)
  if (years.length === 1) {
    return filterSchoolPrincipalRolesForPerson(
      personId,
      roles,
      internshipSchoolPrincipalProfileScope(years[0]),
    )
  }

  const eligible = new Set<string>()
  const parts = await Promise.all(
    years.map((y) =>
      findSchoolPrincipalRoleNotations(personId, internshipSchoolPrincipalProfileScope(y)),
    ),
  )
  for (const part of parts) {
    for (const r of part) eligible.add(r)
  }

  return roles
    .map((r) => String(r || '').trim())
    .filter(Boolean)
    .filter((r) => !isRolesAdminNotation(r) || eligible.has(r))
}

/** نقش‌های roles.admin@ فعال مدیر هنرستان در UPRO (کارورزی) */
export async function findInternshipSchoolPrincipalRoleNotations(
  personId: string,
  academicYear?: string | string[],
): Promise<Set<string>> {
  const years = normalizeInternshipPrincipalAcademicYears(academicYear)
  if (years.length === 1) {
    return findSchoolPrincipalRoleNotations(personId, internshipSchoolPrincipalProfileScope(years[0]))
  }
  const eligible = new Set<string>()
  const parts = await Promise.all(
    years.map((y) =>
      findSchoolPrincipalRoleNotations(personId, internshipSchoolPrincipalProfileScope(y)),
    ),
  )
  for (const part of parts) {
    for (const r of part) eligible.add(r)
  }
  return eligible
}

export { schoolPrincipalProfileScope, internshipSchoolPrincipalProfileScope, preRegisterSchoolPrincipalProfileScope }

export type MeduCourseRow = {
  row_id: string
  cr: string | null
  rev_seq: number | null
  up: string | null
  id: string | null
  stagetype_id: string | null
  stage_title: string | null
  major_id: string | null
  major_title: string | null
  gradetype_id: string | null
  grade_title: string | null
  course_id: string | null
  course_title: string | null
  coursetype_id: string | null
  courseflagtype_id: string | null
  courseflagtype_title: string | null
}

export type MeduMajorRow = {
  row_id: string
  id: string | null
  stagetype_id: string | null
  stage_title: string | null
  major_id: string
  major_title: string
}

function toNullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const s = String(value).trim()
  return s ? s : null
}

/** فهرست دروس از public.medu_courses — رشته‌ها از همین جدول مشتق می‌شوند. */
export async function listMeduCoursesCatalog(): Promise<{
  courses: MeduCourseRow[]
  majors: MeduMajorRow[]
}> {
  const rows = await sequelize.query<{
    row_id: string | number
    cr: Date | string | null
    rev_seq: number | null
    up: Date | string | null
    id: string | number | null
    stagetype_id: string | number | null
    stage_title: string | null
    major_id: string | number | null
    major_title: string | null
    gradetype_id: string | number | null
    grade_title: string | null
    course_id: string | number | null
    course_title: string | null
    coursetype_id: string | number | null
    courseflagtype_id: string | number | null
    courseflagtype_title: string | null
  }>(
    `SELECT
       row_id, cr, rev_seq, up, id,
       stagetype_id, stage_title, major_id, major_title,
       gradetype_id, grade_title, course_id, course_title, coursetype_id,
       courseflagtype_id, courseflagtype_title
     FROM public.medu_courses
     ORDER BY row_id ASC`,
    { type: QueryTypes.SELECT },
  )

  const courses: MeduCourseRow[] = rows.map((row) => ({
    row_id: String(row.row_id),
    cr: row.cr ? new Date(row.cr).toISOString() : null,
    rev_seq: row.rev_seq == null ? null : Number(row.rev_seq),
    up: row.up ? new Date(row.up).toISOString() : null,
    id: toNullableString(row.id),
    stagetype_id: toNullableString(row.stagetype_id),
    stage_title: toNullableString(row.stage_title),
    major_id: toNullableString(row.major_id),
    major_title: toNullableString(row.major_title),
    gradetype_id: toNullableString(row.gradetype_id),
    grade_title: toNullableString(row.grade_title),
    course_id: toNullableString(row.course_id),
    course_title: toNullableString(row.course_title),
    coursetype_id: toNullableString(row.coursetype_id),
    courseflagtype_id: toNullableString(row.courseflagtype_id),
    courseflagtype_title: toNullableString(row.courseflagtype_title),
  }))

  const majorsById = new Map<string, MeduMajorRow>()
  for (const course of courses) {
    if (!course.major_id || !course.major_title) continue
    if (majorsById.has(course.major_id)) continue
    majorsById.set(course.major_id, {
      row_id: course.row_id,
      id: course.id,
      stagetype_id: course.stagetype_id,
      stage_title: course.stage_title,
      major_id: course.major_id,
      major_title: course.major_title,
    })
  }

  return {
    courses,
    majors: Array.from(majorsById.values()).sort((a, b) =>
      a.major_title.localeCompare(b.major_title, 'fa'),
    ),
  }
}

export type {
  ResolveStudentEnrollmentInput,
  ResolveStudentEnrollmentResult,
  StudentEnrollmentSnapshot,
} from './studentEnrollment.actions.js'
export type { StudentEnrollmentEntry } from '../lib/uproYearMeta.js'
export { resolveStudentEnrollment } from './studentEnrollment.actions.js'
