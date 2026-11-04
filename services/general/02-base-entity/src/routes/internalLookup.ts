/**
 * lookupهای batch برای سرویس‌های پشت Gateway (internship، gateway، SSO).
 * احراز: X-Internal-Secret — همان INTERNAL_API_SECRET سرویس base-entity.
 */
import { Router, Request, Response } from 'express'
import * as serviceLookup from '../actions/serviceLookup.actions.js'
import * as totalschoolStudentActions from '../actions/totalschoolStudent.actions.js'
import { hrmEblaghController } from '../controllers/HrmEblagh.controller.js'
import type { StudentProfileScope } from '../lib/studentProfileScope.js'
import {
  normalizeTotalschoolNationalCode,
  normalizeTotalschoolStudentId,
  parseTotalschoolStudentFields,
} from '../lib/totalschoolStudentFields.js'

const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || 'change-me-internal'

function internalAuth(req: Request, res: Response, next: () => void) {
  const secret = req.headers['x-internal-secret']
  if (secret !== INTERNAL_SECRET) {
    res.status(403).json({ ok: false, message: 'Forbidden' })
    return
  }
  next()
}

function readStringArray(body: unknown, key: string): string[] {
  const raw = (body as Record<string, unknown> | null)?.[key]
  if (!Array.isArray(raw)) return []
  return raw.map((v) => String(v ?? '').trim()).filter(Boolean)
}

/** `academicYears` (آرایه/رشتهٔ کاما) یا `academicYear` تک — برای فیلتر مدیر هنرستان. */
function readInternshipPrincipalAcademicYears(
  body: Record<string, unknown>,
): string | string[] | undefined {
  const yearsRaw = body.academicYears
  if (Array.isArray(yearsRaw)) {
    const years = yearsRaw.map((v) => String(v ?? '').trim()).filter((y) => /^\d{4}$/.test(y))
    if (years.length) return years
  }
  if (typeof yearsRaw === 'string' && yearsRaw.trim()) {
    const years = yearsRaw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter((y) => /^\d{4}$/.test(y))
    if (years.length) return years
  }
  const single = String(body.academicYear ?? '').trim()
  return single || undefined
}

export const internalLookupRouter = Router()
internalLookupRouter.use(internalAuth)

/**
 * ابلاغ معلم نمونه (سال تحصیلی جاری) — hrm.bkfv14_eblaghformoalemnemone
 * Body: { prRandId|prRandIds, nationalId|nationalIds, employeeId|employeeIds, orgUnitCode|orgUnitCodes, includeMainSchool? } — حداقل یکی
 */
internalLookupRouter.post('/hrm-eblagh-moalem-nemone', (req: Request, res: Response) =>
  hrmEblaghController.lookupMoalemNemone(req, res),
)

/** lookup totalschool_dbo.students با nationalcode + id و projection اختیاری */
internalLookupRouter.post('/totalschool-students/lookup', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const nationalcode = normalizeTotalschoolNationalCode(
      body.nationalcode ?? body.nationalCode ?? body.natcode,
    )
    const id = normalizeTotalschoolStudentId(body.id ?? body.studentId)
    if (!nationalcode || nationalcode.length !== 10) {
      res.status(400).json({ ok: false, message: 'nationalcode معتبر (۱۰ رقم) الزامی است' })
      return
    }

    let fields
    try {
      fields = parseTotalschoolStudentFields(body.fields)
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
    console.error('POST /internal/lookup/totalschool-students/lookup:', err)
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'خطا در دریافت اطلاعات دانش‌آموز totalschool',
    })
  }
})

internalLookupRouter.post('/cellphones-by-person-ids', async (req: Request, res: Response) => {
  try {
    const personIds = readStringArray(req.body, 'personIds')
    const phones = await serviceLookup.findCellphonesForPersonIds(personIds)
    res.json({ ok: true, data: { phones } })
  } catch (err) {
    console.error('POST /internal/lookup/cellphones-by-person-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت موبایل اشخاص' })
  }
})

internalLookupRouter.post('/person-briefs-by-ids', async (req: Request, res: Response) => {
  try {
    const personIds = readStringArray(req.body, 'personIds')
    const data = await serviceLookup.fetchPersonBriefsByRandIds(personIds)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/person-briefs-by-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت مشخصات اشخاص' })
  }
})

internalLookupRouter.post('/school-paths-for-managers', async (req: Request, res: Response) => {
  try {
    const managerPersonIds = readStringArray(req.body, 'managerPersonIds')
    const data = await serviceLookup.resolveSchoolOrgPathsForManagers(managerPersonIds)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/school-paths-for-managers:', err)
    res.status(500).json({ ok: false, message: 'خطا در resolve مسیر مدرسه مدیر' })
  }
})

internalLookupRouter.post('/expert-person-ids', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const role = String(body.role ?? '').trim() as serviceLookup.ExpertLookupRole
    const schoolOrgPath = String(body.schoolOrgPath ?? '').trim()
    if (!role || !schoolOrgPath) {
      res.status(400).json({ ok: false, message: 'role و schoolOrgPath الزامی هستند' })
      return
    }
    const allowedRoles: serviceLookup.ExpertLookupRole[] = ['region_expert', 'province_expert', 'hq']
    if (!allowedRoles.includes(role)) {
      res.status(400).json({ ok: false, message: 'role نامعتبر است' })
      return
    }
    const personIds = await serviceLookup.findExpertPersonIds(role, schoolOrgPath)
    res.json({ ok: true, data: { personIds } })
  } catch (err) {
    console.error('POST /internal/lookup/expert-person-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در یافتن کارشناسان' })
  }
})

internalLookupRouter.post('/local-ids-by-paths', async (req: Request, res: Response) => {
  try {
    const paths = readStringArray(req.body, 'paths')
    const data = await serviceLookup.getLocalIdsByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/local-ids-by-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت local_id واحدها' })
  }
})

internalLookupRouter.post('/names-by-paths', async (req: Request, res: Response) => {
  try {
    const paths = readStringArray(req.body, 'paths')
    const data = await serviceLookup.getNamesByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/names-by-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت نام واحدها' })
  }
})

internalLookupRouter.post('/vocational-check', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : undefined
    const data =
      sida2 && sida2.length > 0
        ? await serviceLookup.getOrganSida2ScopeCheckByPaths(paths, sida2 as never)
        : await serviceLookup.getVocationalCheckByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/vocational-check:', err)
    res.status(500).json({ ok: false, message: 'خطا در بررسی هنرستان' })
  }
})

internalLookupRouter.post('/internship-student-role-filter', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    const filtered = await serviceLookup.filterInternshipStudentRolesForPerson(personId, roles)
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/internship-student-role-filter:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر نقش هنرجو کارورزی' })
  }
})

/** فیلتر roles.admin@ مدیر هنرستان — meta[year].status + stagetype 12/15 (تک‌سال یا یونیون چندسال) */
internalLookupRouter.post('/internship-principal-role-filter', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    const academicYears = readInternshipPrincipalAcademicYears(body)
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    const filtered = await serviceLookup.filterInternshipSchoolPrincipalRolesForPerson(
      personId,
      roles,
      academicYears,
    )
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/internship-principal-role-filter:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر نقش مدیر هنرستان کارورزی' })
  }
})

/** فیلتر roles.admin@ مدیر مدرسه — scope کامل (جنریک برای همه محصول‌ها) */
internalLookupRouter.post('/school-principal-role-filter', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    const scope = body.scope as StudentProfileScope
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!scope?.academicYear) {
      res.status(400).json({ ok: false, message: 'scope.academicYear الزامی است' })
      return
    }
    const filtered = await serviceLookup.filterSchoolPrincipalRolesForPerson(personId, roles, scope)
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/school-principal-role-filter:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر نقش مدیر مدرسه' })
  }
})

/** فیلتر roles.admin@ مدیر مدرسه — meta[academicYear].status = 1 در UPRO */
internalLookupRouter.post('/pre-register-principal-role-filter', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    const academicYear = String(body.academicYear ?? '').trim()
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!/^\d{4}$/.test(academicYear)) {
      res.status(400).json({ ok: false, message: 'academicYear نامعتبر است' })
      return
    }
    const filtered = await serviceLookup.filterPreRegisterSchoolPrincipalRolesForPerson(
      personId,
      roles,
      academicYear,
    )
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/pre-register-principal-role-filter:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر نقش مدیر مدرسه پیش‌ثبت‌نام' })
  }
})

/** لیست roles.admin@ فعال مدیر مدرسه در UPRO برای یک سال */
internalLookupRouter.post('/pre-register-principal-roles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const academicYear = String(body.academicYear ?? '').trim()
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!/^\d{4}$/.test(academicYear)) {
      res.status(400).json({ ok: false, message: 'academicYear نامعتبر است' })
      return
    }
    const matched = await serviceLookup.findPreRegisterSchoolPrincipalRoleNotations(personId, academicYear)
    res.json({ ok: true, data: { roles: [...matched], academicYear } })
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error('POST /internal/lookup/pre-register-principal-roles:', err);
    res.status(500).json({
      ok: false,
      message: 'خطا در یافتن نقش مدیر مدرسه UPRO',
      detail,
    });
  }
})

/** نقش‌های roles.student@ موجود در UPRO برای یک شخص (بدون فیلتر نقش‌های SSO) */
internalLookupRouter.post('/student-profile-scope/find-roles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const scope = body.scope as StudentProfileScope
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!scope?.academicYear) {
      res.status(400).json({ ok: false, message: 'scope.academicYear الزامی است' })
      return
    }
    const matched = await serviceLookup.findRoleNotationsMatchingStudentProfileScope(personId, scope)
    res.json({ ok: true, data: { roles: [...matched] } })
  } catch (err) {
    console.error('POST /internal/lookup/student-profile-scope/find-roles:', err)
    res.status(500).json({ ok: false, message: 'خطا در یافتن نقش دانش‌آموز UPRO' })
  }
})

/** فیلتر داینامیک roles.student@ بر اساس meta سال UPRO + sida2 مدرسه */
internalLookupRouter.post('/student-profile-scope/filter-roles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    const scope = body.scope as StudentProfileScope
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!scope?.academicYear) {
      res.status(400).json({ ok: false, message: 'scope.academicYear الزامی است' })
      return
    }
    const filtered = await serviceLookup.filterRolesByStudentProfileScope(personId, roles, scope)
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/student-profile-scope/filter-roles:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر scope پروفایل دانش‌آموز' })
  }
})

/**
 * resolve ثبت‌نام دانش‌آموز از UPRO — isStudent + (اختیاری) grade/major/stage/term
 * POST body: { personId, academicYear?, includeDetails?, schoolOrgPath? }
 */
internalLookupRouter.post('/student-enrollment/resolve', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    const data = await serviceLookup.resolveStudentEnrollment({
      personId,
      academicYear: body.academicYear != null ? String(body.academicYear) : undefined,
      includeDetails: body.includeDetails === true,
      schoolOrgPath: body.schoolOrgPath != null ? String(body.schoolOrgPath) : null,
    })
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/student-enrollment/resolve:', err)
    res.status(500).json({ ok: false, message: 'خطا در resolve ثبت‌نام دانش‌آموز UPRO' })
  }
})

/** فیلتر داینامیک مسیر مدرسه بر اساس sida2 (هنرستان، شاهد، غیردولتی، …) */
internalLookupRouter.post('/organ-sida2-scope/filter-paths', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : []
    const matched = await serviceLookup.filterOrganPathsBySida2Criteria(paths, sida2 as never)
    res.json({ ok: true, data: { paths: [...matched] } })
  } catch (err) {
    console.error('POST /internal/lookup/organ-sida2-scope/filter-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر sida2 مدرسه' })
  }
})

internalLookupRouter.post('/organ-sida2-scope/check-paths', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : []
    const data = await serviceLookup.getOrganSida2ScopeCheckByPaths(paths, sida2 as never)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/organ-sida2-scope/check-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در بررسی sida2 مدرسه' })
  }
})

/** کاتالوگ دروس/رشته‌ها از public.medu_courses */
internalLookupRouter.post('/medu-courses/list', async (_req: Request, res: Response) => {
  try {
    const data = await serviceLookup.listMeduCoursesCatalog()
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/medu-courses/list:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت کاتالوگ دروس medu_courses' })
  }
})
