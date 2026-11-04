import type { AuthenticatedRequest } from '../middleware/auth.js';
import { query } from '../db/index.js';
import { fetchOrganNamesByPathsMap } from './baseEntityClient.js';
import {
  activeSchoolOrgPath,
  isSchoolLevelStaffSession,
  listSchoolRosterUsers,
  type LegacyRosterUser,
} from './schoolRoster.js';
import { isSchoolOrgPath, normalizeOrgPath } from './orgPath.js';
import type { PermissionItem } from './workflow.js';
import { isDirectSubmittedTimingItem } from './timingDirectIssueFinalize.js';
import {
  getMajorInternshipCatalogByIds,
  getMajorLabelsByIds,
  getProfessionalGroupLabelsByKeys,
} from './majorInternshipCatalogRepo.js';
import {
  resolveConsentLetterStatus,
  resolveInternshipLocationAddress,
} from './internshipFormDataNormalize.js';
import {
  evaluateStudentClassificationGates,
  resolveMajorGroupOk,
} from './classificationEligibilityRules.js';
import { resolvePriorInternshipCourseSelectionBlockedByStudentId } from './internshipCourseSelectionEligibility.js';
import type { MajorInternshipCatalogRecord } from './majorInternshipCatalogRepo.js';
import {
  listActiveStudentIdsForClass,
  listBlockedStudentIdsFromMembership,
  listStudentClassAssignmentLabelsFromMembership,
} from './operationalClassStudentsRepo.js';
import { buildInternshipPermitNumber } from './permitNumber.js';
import {
  normalizeRegistrantGenderCode,
  resolveRegistrantGenderByNatcodes,
  type RegistrantGenderCode,
} from './locationRegistrantGender.js';
import { normalizeNationalIdDigits } from './supervisorPersonnelInquiry.js';
import { getClassificationEligibleStudentsCached } from './classificationEligibleStudentsCache.js';

/** مسیر مدرسه از form_data مجوز — بدون fallback به manager (چندمدرسه‌ای). */
const SQL_PERMIT_SCHOOL_ORG_PATH = `COALESCE(
  NULLIF(BTRIM(pr.form_data->>'schoolOrgPath'), ''),
  NULLIF(BTRIM(pr.form_data->>'school_org_path'), ''),
  ''
)`;

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeMajorToken(value: string): string {
  const raw = str(value);
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits) return digits.replace(/^0+/, '') || digits;
  return raw.toLowerCase();
}

function itemWorkflowState(item: PermissionItem): string {
  const top = str(item.state);
  const wf = str((item.workflow as Record<string, unknown> | undefined)?.state);
  if (
    top === 'approved_final' ||
    top === 'issued' ||
    top === 'registered' ||
    top === 'rejected_at_any_stage'
  ) {
    return top;
  }
  return wf || top;
}

function periodTypeLabel(value: string): string {
  if (value === 'during_year') return 'ضمن‌سال';
  if (value === 'summer') return 'تابستان';
  return value || '—';
}

function locationScopeLabel(value: string): string {
  if (value === 'inside_school') return 'داخل هنرستان';
  if (value === 'outside_school') return 'خارج هنرستان';
  return value || '—';
}

export function parseCoursePermissionId(coursePermissionId: string): {
  timingPermissionId: string;
  permissionItemId: string;
} | null {
  const raw = str(coursePermissionId);
  const sep = raw.indexOf(':');
  if (sep <= 0) return null;
  const timingPermissionId = raw.slice(0, sep);
  const permissionItemId = raw.slice(sep + 1);
  if (!timingPermissionId || !permissionItemId) return null;
  return { timingPermissionId, permissionItemId };
}

function isApprovedItem(item: PermissionItem): boolean {
  const state = itemWorkflowState(item);
  if (state === 'approved_final' || state === 'issued' || state === 'registered') return true;
  return isDirectSubmittedTimingItem(item);
}

/** پروندهٔ مجوز فقط در وضعیت‌های مثبت/قابل‌استفاده — نه پیش‌نویس یا رد */
export function isUsableTimingCaseStatus(status: string): boolean {
  const st = str(status).toLowerCase();
  if (!st || st === 'draft' || st === 'rejected' || st === 'cancelled') return false;
  return (
    st === 'approved' ||
    st === 'issued' ||
    st === 'registered' ||
    st === 'in_progress' ||
    st === 'active'
  );
}

interface CaseRow {
  id: string;
  school: string;
  academic_year: string;
  status: string;
  items: PermissionItem[];
  manager_id?: string;
}

export type ApprovedCourseOption = {
  id: string;
  coursePermissionId: string;
  timingPermissionId: string;
  permissionItemId: string;
  displayName: string;
  planTitle: string;
  academicYear: string;
  periodType: string;
  locationScope: string;
  startDate: string;
  endDate: string;
  totalHours: number;
  majorBranch: string;
  majorGroup: string;
  majorGroupLabel: string;
  vocationalGroupKey: string;
  major: string;
  majorLabel: string;
  grade: string;
  schoolName: string;
  statusLabel: string;
  /** کد مجوز برای راستی‌آزمایی / چاپ (INT-…) */
  permitNumber: string;
};

function courseOptionFromCaseRow(row: CaseRow, item: PermissionItem): ApprovedCourseOption {
  const op = (item.operationalPlan as Record<string, unknown> | undefined) || {};
  const pd = (item.permissionData as Record<string, unknown> | undefined) || {};
  const title = str(op.title || item.planTitle || pd.major || item.major || 'مجوز');
  const coursePermissionId = `${row.id}:${String(item.id)}`;
  const vocationalGroupKey = str(
    item.vocationalGroupKey || pd.vocationalGroupKey || item.majorGroup || pd.majorGroup,
  );
  const major = str(item.major || pd.major);
  const grade = str(item.grade || pd.grade);
  const location = locationScopeLabel(str(item.locationScope));
  const majorBranch = str(item.majorBranch || pd.majorBranch);
  const permitNumber =
    str((item as { permitNumber?: unknown }).permitNumber) ||
    str(pd.permitNumber) ||
    buildInternshipPermitNumber(String(row.id), String(item.id));
  return {
    id: coursePermissionId,
    coursePermissionId,
    timingPermissionId: String(row.id),
    permissionItemId: String(item.id),
    displayName: [title, grade ? `پایه ${grade}` : '', location, str(row.academic_year)]
      .filter(Boolean)
      .join(' — '),
    planTitle: title,
    academicYear: str(row.academic_year),
    periodType: str(item.periodType),
    locationScope: str(item.locationScope),
    startDate: str(op.startDate || item.startDate),
    endDate: str(op.endDate || item.endDate),
    totalHours: Number(item.courseHours ?? op.totalHours ?? 0) || 0,
    majorBranch,
    majorGroup: vocationalGroupKey,
    majorGroupLabel: majorBranch,
    vocationalGroupKey,
    major,
    majorLabel: major,
    grade,
    schoolName: str(row.school),
    statusLabel: 'تأییدشده',
    permitNumber,
  };
}

async function enrichApprovedCourseOptions(
  options: ApprovedCourseOption[],
): Promise<ApprovedCourseOption[]> {
  if (!options.length) return options;

  const groupKeys = options.flatMap((o) => [o.vocationalGroupKey, o.majorGroup]).filter(Boolean);
  const majorIds = options.map((o) => o.major).filter(Boolean);
  const [groupLabels, catalog, majorLabels] = await Promise.all([
    getProfessionalGroupLabelsByKeys(groupKeys),
    getMajorInternshipCatalogByIds(majorIds),
    getMajorLabelsByIds(majorIds),
  ]);

  return options.map((opt) => {
    const groupKey = str(opt.vocationalGroupKey || opt.majorGroup);
    const catalogRec = catalog[str(opt.major)];
    const majorLabel =
      str(catalogRec?.majorTitle) || str(majorLabels[str(opt.major)]) || str(opt.major) || '—';
    const majorGroupLabel =
      str(opt.majorBranch) ||
      str(groupLabels[groupKey]) ||
      str(catalogRec?.professionalGroupLabel) ||
      (groupKey ? groupKey : '—');

    const pt = str(opt.planTitle);
    const displayName = pt
      ? [pt, opt.academicYear && pt.indexOf(opt.academicYear) < 0 ? opt.academicYear : '']
          .filter(Boolean)
          .join(' — ')
      : [
          opt.grade ? `پایه ${opt.grade}` : '',
          majorLabel !== '—' ? majorLabel : '',
          locationScopeLabel(opt.locationScope),
          opt.academicYear,
        ]
          .filter(Boolean)
          .join(' — ');

    return {
      ...opt,
      majorLabel,
      majorGroupLabel,
      displayName,
    };
  });
}

/**
 * پرونده فقط وقتی متعلق به مدرسهٔ نقش فعال است.
 * manager_id به‌تنهایی کافی نیست (مدیر چندمدرسه‌ای نباید مجوز مدرسهٔ دیگر را ببیند).
 */
export function caseBelongsToActiveSchool(
  row: { school?: string },
  schoolName: string,
  opts?: { schoolOrgPath?: string; caseSchoolOrgPath?: string },
): boolean {
  const activePath = normalizeOrgPath(opts?.schoolOrgPath || '');
  const casePath = normalizeOrgPath(opts?.caseSchoolOrgPath || '');
  if (activePath && casePath) return activePath === casePath;
  const school = str(row.school);
  if (!school || !schoolName) return false;
  return school.toLowerCase() === schoolName.toLowerCase();
}

async function loadCaseSchoolOrgPathFromPermits(
  caseId: string,
  itemId?: string,
): Promise<string> {
  const r = await query<{ school_org_path: string }>(
    `SELECT ${SQL_PERMIT_SCHOOL_ORG_PATH} AS school_org_path
     FROM internship.permit_requests pr
     WHERE pr.case_id = $1::uuid
       AND ($2::text IS NULL OR pr.item_id = $2)
       AND ${SQL_PERMIT_SCHOOL_ORG_PATH} <> ''
     LIMIT 1`,
    [caseId, itemId ? str(itemId) : null],
  );
  return normalizeOrgPath(r.rows[0]?.school_org_path || '');
}

export async function resolveCoursePermissionContext(
  req: AuthenticatedRequest,
  coursePermissionId: string,
): Promise<ApprovedCourseOption | null> {
  const parsed = parseCoursePermissionId(coursePermissionId);
  if (!parsed) return null;

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return null;

  const organNames = await fetchOrganNamesByPathsMap(req, [schoolOrgPath]);
  const schoolName = str(organNames[schoolOrgPath]);

  const r = await query<CaseRow & { manager_id: string }>(
    `SELECT id, school, academic_year, status, items, manager_id
     FROM internship.timing_permission_cases
     WHERE id = $1`,
    [parsed.timingPermissionId],
  );
  const row = r.rows[0];
  if (!row) return null;
  if (!isUsableTimingCaseStatus(row.status)) return null;

  const caseSchoolOrgPath = await loadCaseSchoolOrgPathFromPermits(
    parsed.timingPermissionId,
    parsed.permissionItemId,
  );
  if (!caseBelongsToActiveSchool(row, schoolName, { schoolOrgPath, caseSchoolOrgPath })) {
    return null;
  }

  const items = Array.isArray(row.items) ? row.items : [];
  const item = items.find((it) => str(it.id) === parsed.permissionItemId);
  if (!item || !isApprovedItem(item)) return null;

  const base = courseOptionFromCaseRow(row, item);
  const enriched = await enrichApprovedCourseOptions([base]);
  return enriched[0] || base;
}

function majorsMatch(
  courseMajor: string,
  studentMajor: string,
  studentMajorTitle: string,
  catalog: Record<string, { sidaMajorId: string; majorTitle: string }>,
): boolean {
  const cm = str(courseMajor);
  if (!cm) return true;

  const sm = str(studentMajor);
  const st = str(studentMajorTitle);
  if (sm && (sm === cm || normalizeMajorToken(sm) === normalizeMajorToken(cm))) return true;
  if (st && (st === cm || st.toLowerCase() === cm.toLowerCase())) return true;

  const courseKey = catalog[cm] ? cm : Object.keys(catalog).find((k) => normalizeMajorToken(k) === normalizeMajorToken(cm));
  const studentKey = catalog[sm]
    ? sm
    : Object.keys(catalog).find((k) => normalizeMajorToken(k) === normalizeMajorToken(sm));

  const courseRec = courseKey ? catalog[courseKey] : undefined;
  const studentRec = studentKey ? catalog[studentKey] : undefined;
  if (courseRec && studentRec) return courseRec.sidaMajorId === studentRec.sidaMajorId;
  if (courseRec && st && courseRec.majorTitle.toLowerCase() === st.toLowerCase()) return true;

  return false;
}

export async function listApprovedCoursesForClassification(
  req: AuthenticatedRequest,
): Promise<ApprovedCourseOption[]> {
  if (!isSchoolLevelStaffSession(req)) return [];

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return [];

  const organNames = await fetchOrganNamesByPathsMap(req, [schoolOrgPath]);
  const schoolName = str(organNames[schoolOrgPath]);
  if (!schoolName && !schoolOrgPath) return [];

  // فقط مدرسهٔ نقش فعال — نه همهٔ پرونده‌های manager_id (مدیر چندمدرسه‌ای).
  // اولویت: schoolOrgPath در permit_requests؛ در غیر این صورت نام نمایشی مدرسه.
  const r = await query<CaseRow & { manager_id: string }>(
    `SELECT tpc.id, tpc.school, tpc.academic_year, tpc.status, tpc.items, tpc.manager_id
     FROM internship.timing_permission_cases tpc
     WHERE (
         EXISTS (
           SELECT 1
           FROM internship.permit_requests pr
           WHERE pr.case_id = tpc.id
             AND ${SQL_PERMIT_SCHOOL_ORG_PATH} = $2
         )
         OR (
           $1 <> ''
           AND LOWER(TRIM(tpc.school)) = LOWER(TRIM($1))
           AND NOT EXISTS (
             SELECT 1
             FROM internship.permit_requests pr
             WHERE pr.case_id = tpc.id
               AND ${SQL_PERMIT_SCHOOL_ORG_PATH} <> ''
               AND ${SQL_PERMIT_SCHOOL_ORG_PATH} <> $2
           )
         )
       )
     ORDER BY tpc.updated_at DESC`,
    [schoolName, schoolOrgPath],
  );

  const out: ApprovedCourseOption[] = [];
  for (const row of r.rows) {
    if (!isUsableTimingCaseStatus(row.status)) continue;
    const items = Array.isArray(row.items) ? row.items : [];
    for (const item of items) {
      if (!isApprovedItem(item)) continue;
      out.push(courseOptionFromCaseRow(row, item));
    }
  }
  return enrichApprovedCourseOptions(out);
}

export type EligibleStudentRow = {
  id: string;
  fullName: string;
  nationalCode: string;
  studentCode: string;
  gender: RegistrantGenderCode | '';
  grade: string | number | null;
  major: string;
  majorCode: string;
  majorGroup: string;
  majorGroupLabel: string;
  professionalGroupKey: string;
  internshipLocationStatus: string;
  internshipCenterName: string;
  internshipLocationAddress: string;
  consentLetterStatus: string;
  classAssignmentStatus: string;
  ineligibilityReason: string;
  /** سال قبل کارآموزی با نمره ≥ ۱۲ — فقط کلاس‌بندی مسدود؛ در roster کلی نمایش داده می‌شود */
  internshipCourseSelectionBlocked: boolean;
  /** محل تأییدشده با دامنهٔ هم‌خوان با مجوز ندارد */
  missingApprovedLocation: boolean;
  matchScore: number;
  matchBreakdown: { majorGroup: number; major: number; grade: number };
  selectable: boolean;
  selected: boolean;
};

export type ClassifiedStudentSnapshot = {
  id: string;
  fullName: string;
  nationalCode: string;
  studentCode: string;
  gender: RegistrantGenderCode | '';
  registrantGender: RegistrantGenderCode | '';
  grade: string | number | null;
  major: string;
  majorCode: string;
  majorGroup: string;
  majorGroupLabel: string;
  professionalGroupKey: string;
};

type LocationRegistrationRow = {
  student_user_id: string;
  status: string;
  org_name: string;
  org_type: string;
  form_data: Record<string, unknown>;
};

async function loadSchoolLocationRegistrationRows(
  schoolOrgPath: string,
): Promise<LocationRegistrationRow[]> {
  const r = await query<LocationRegistrationRow>(
    `SELECT student_user_id, status, org_name, org_type, form_data
     FROM internship.location_registrations
     WHERE school_org_path = $1`,
    [schoolOrgPath],
  );
  return r.rows;
}

function buildLocationRegistrationContext(rows: LocationRegistrationRow[]): {
  finalizedIds: Set<string>;
  locByStudent: Map<string, LocationRegistrationRow>;
} {
  const finalizedIds = new Set<string>();
  const locByStudent = new Map<string, LocationRegistrationRow>();
  for (const row of rows) {
    const sid = str(row.student_user_id);
    if (!sid) continue;
    locByStudent.set(sid, row);
    const st = str(row.status).toLowerCase();
    if (st === 'approved' || st === 'finalized') finalizedIds.add(sid);
  }
  return { finalizedIds, locByStudent };
}

function rosterRegistrantGender(u: LegacyRosterUser): RegistrantGenderCode | '' {
  return normalizeRegistrantGenderCode(u.gender || u.registrantGender) || '';
}

async function listStudentClassAssignmentLabels(
  options?: { excludeOperationalClassId?: string },
): Promise<Map<string, string>> {
  return listStudentClassAssignmentLabelsFromMembership(options);
}

/** هنرجو فقط در یک کلاس فعال کارورزی (سراسری، نه فقط همان مجوز). */
async function listBlockedStudentIds(options?: {
  excludeOperationalClassId?: string;
}): Promise<Set<string>> {
  return listBlockedStudentIdsFromMembership(options);
}

function mapLocationStatus(status: string): string {
  const st = str(status).toLowerCase();
  if (st === 'approved') return 'تأییدشده';
  if (st === 'finalized') return 'نهایی‌شده';
  if (st === 'submitted') return 'ارسال‌شده';
  if (st === 'returned') return 'برگشت‌خورده';
  if (st === 'rejected') return 'رد شده';
  if (st === 'draft') return 'پیش‌نویس';
  return status || 'ثبت‌شده';
}

function resolveStudentProfessionalGroupKey(
  u: LegacyRosterUser,
  catalog: Record<string, MajorInternshipCatalogRecord>,
): string {
  const fromProfile = str(u.professionalGroupKey);
  if (fromProfile) return fromProfile;
  const majorId = normalizeMajorToken(str(u.majorCode || u.major));
  if (majorId && catalog[majorId]?.professionalGroupKey) {
    return str(catalog[majorId].professionalGroupKey);
  }
  return '';
}

export async function listEligibleStudentsForClassification(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  options?: {
    excludeOperationalClassId?: string;
    bypassCache?: boolean;
    cacheMeta?: { fromCache?: boolean };
  },
): Promise<EligibleStudentRow[]> {
  if (!isSchoolLevelStaffSession(req)) return [];

  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return [];

  const excludeClassId = str(options?.excludeOperationalClassId);
  const { value, fromCache } = await getClassificationEligibleStudentsCached(
    {
      schoolOrgPath,
      coursePermissionId: str(coursePermissionId),
      excludeOperationalClassId: excludeClassId || undefined,
    },
    () =>
      loadEligibleStudentsForClassificationCore(req, str(coursePermissionId), {
        excludeOperationalClassId: excludeClassId || undefined,
        schoolOrgPath,
      }),
    { bypass: options?.bypassCache },
  );
  if (options?.cacheMeta) options.cacheMeta.fromCache = fromCache;
  return value;
}

async function loadEligibleStudentsForClassificationCore(
  req: AuthenticatedRequest,
  coursePermissionId: string,
  ctx: { schoolOrgPath: string; excludeOperationalClassId?: string },
): Promise<EligibleStudentRow[]> {
  const schoolOrgPath = ctx.schoolOrgPath;
  const excludeClassId = str(ctx.excludeOperationalClassId);

  const coursePromise =
    resolveCoursePermissionContext(req, coursePermissionId).then(async (resolved) => {
      if (resolved) return resolved;
      const approved = await listApprovedCoursesForClassification(req);
      return approved.find((c) => c.coursePermissionId === coursePermissionId) || null;
    });

  const [course, roster, blockedIds, assignmentLabels, locationRows, selectedIdList] =
    await Promise.all([
      coursePromise,
      listSchoolRosterUsers(req),
      listBlockedStudentIds({ excludeOperationalClassId: excludeClassId }),
      listStudentClassAssignmentLabels({ excludeOperationalClassId: excludeClassId }),
      loadSchoolLocationRegistrationRows(schoolOrgPath),
      excludeClassId ? listActiveStudentIdsForClass(excludeClassId) : Promise.resolve([] as string[]),
    ]);
  if (!course) return [];

  const { finalizedIds, locByStudent } = buildLocationRegistrationContext(locationRows);
  const selectedIds = new Set(selectedIdList.map((x) => str(x)));

  const courseGroupKey = str(course.vocationalGroupKey || course.majorGroup);
  const major = str(course.major);
  const permitGrade = str(course.grade || '');

  const studentPool = roster
    .filter((u: LegacyRosterUser) => str(u.role) === 'student')
    .filter((u: LegacyRosterUser) => {
      const grade = str(u.grade);
      return grade === '11' || grade === '12';
    });

  const catalogIds = roster
    .filter((u) => str(u.role) === 'student')
    .flatMap((u) => [str(u.major), str(u.majorCode), str(u.majorTitle), major])
    .filter(Boolean);

  const missingGenderNatcodes = studentPool
    .filter((u) => !rosterRegistrantGender(u))
    .map((u) => str(u.nationalId || u.natCode))
    .filter(Boolean);

  const [catalog, priorCourseSelectionBlocked, genderByNatRemote] = await Promise.all([
    getMajorInternshipCatalogByIds([...new Set(catalogIds)]),
    resolvePriorInternshipCourseSelectionBlockedByStudentId(
      req,
      studentPool.map((u) => ({
        id: str(u.id),
        grade: str(u.grade) || null,
        majorCode: str(u.majorCode || u.major),
        nationalCode: str(u.nationalId || u.natCode),
      })),
      str(course.academicYear),
    ),
    missingGenderNatcodes.length
      ? resolveRegistrantGenderByNatcodes(missingGenderNatcodes)
      : Promise.resolve({} as Record<string, RegistrantGenderCode | null>),
  ]);

  const groupKeys = studentPool
    .map((u) => resolveStudentProfessionalGroupKey(u, catalog))
    .concat([courseGroupKey])
    .filter(Boolean);
  const groupLabels = await getProfessionalGroupLabelsByKeys([...new Set(groupKeys)]);

  const seen = new Set<string>();
  const rows = studentPool
    .filter((u: LegacyRosterUser) => {
      const sid = str(u.id);
      if (!sid || seen.has(sid)) return false;
      seen.add(sid);
      return true;
    })
    .map((u: LegacyRosterUser) => {
      const sid = str(u.id);
      const loc = locByStudent.get(sid);
      const finalized = finalizedIds.has(sid);
      const studentMajor = str(u.majorCode || u.major);
      const studentMajorTitle = str(u.majorTitle);
      const studentGroupKey = resolveStudentProfessionalGroupKey(u, catalog);
      const majorOk =
        !major ||
        !studentMajor ||
        majorsMatch(major, studentMajor, studentMajorTitle, catalog);
      const majorGroupOk = resolveMajorGroupOk({
        courseGroupKey,
        studentGroupKey,
        majorOk: Boolean(major) && Boolean(studentMajor) && majorOk,
      });
      const gradeMatchesPermit = !permitGrade || str(u.grade) === permitGrade;
      const fd = loc && loc.form_data && typeof loc.form_data === 'object' ? loc.form_data : {};
      const consent = resolveConsentLetterStatus(fd as Record<string, unknown>);
      const centerName = loc
        ? str(
            loc.org_name ||
              (fd as Record<string, unknown>).centerName ||
              (fd as Record<string, unknown>).companyName,
          ) || '—'
        : '—';
      const locationAddress = loc
        ? resolveInternshipLocationAddress(fd as Record<string, unknown>, centerName)
        : '—';
      const assignedLabel = assignmentLabels.get(sid);
      const alreadyInOtherClass = blockedIds.has(sid);
      const gate = evaluateStudentClassificationGates({
        majorGroupOk,
        majorOk,
        gradeMatchesPermit,
        alreadyInOtherClass,
        assignedClassLabel: assignedLabel,
        locationFinalized: finalized,
        hasConsent: consent.hasConsent,
        blockedPriorInternshipCourseSelection: priorCourseSelectionBlocked.has(sid),
      });

      const nationalCode = str(u.nationalId || u.natCode);
      const nationalDigits = normalizeNationalIdDigits(nationalCode);
      const gender =
        rosterRegistrantGender(u) ||
        genderByNatRemote[nationalDigits] ||
        '';
      const majorGroupLabel =
        str(groupLabels[studentGroupKey]) ||
        str(u.majorGroup) ||
        (studentGroupKey ? studentGroupKey : '—');
      const studentCode =
        str(u.studentCode) ||
        (nationalDigits.length >= 8 ? nationalDigits.slice(-8) : '') ||
        '—';

      return {
        id: sid,
        fullName: str(u.name) || sid,
        nationalCode: nationalCode || '—',
        studentCode,
        gender: gender as RegistrantGenderCode | '',
        grade:
          u.grade != null
            ? typeof u.grade === 'number' || typeof u.grade === 'string'
              ? u.grade
              : str(u.grade)
            : null,
        major: studentMajorTitle || studentMajor || '—',
        majorCode: studentMajor,
        majorGroup: studentGroupKey || str(u.majorGroup) || '—',
        majorGroupLabel,
        professionalGroupKey: studentGroupKey || '',
        internshipLocationStatus: loc ? mapLocationStatus(loc.status) : 'ندارد',
        internshipCenterName: centerName,
        internshipLocationAddress: locationAddress,
        consentLetterStatus: consent.status,
        classAssignmentStatus: assignedLabel || 'آزاد',
        ineligibilityReason: gate.ineligibilityReason,
        internshipCourseSelectionBlocked: priorCourseSelectionBlocked.has(sid),
        missingApprovedLocation: gate.missingApprovedLocation,
        matchScore: gate.matchScore,
        matchBreakdown: gate.matchBreakdown,
        selectable: gate.selectable,
        selected: selectedIds.has(sid),
      };
    });

  rows.sort((a, b) => {
    if (a.selectable !== b.selectable) return a.selectable ? -1 : 1;
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return String(a.fullName).localeCompare(String(b.fullName), 'fa');
  });
  return rows;
}

/** اسنپ‌شات هنرجویان انتخاب‌شده برای form_data کلاس (شامل جنسیت authoritative). */
export async function buildClassifiedStudentsSnapshot(
  req: AuthenticatedRequest,
  studentIds: string[],
  coursePermissionId?: string,
): Promise<ClassifiedStudentSnapshot[]> {
  const ids = [...new Set(studentIds.map(str).filter(Boolean))];
  if (!ids.length) return [];

  const courseId = str(coursePermissionId);
  if (courseId) {
    const eligible = await listEligibleStudentsForClassification(req, courseId, { bypassCache: true });
    const byId = new Map(eligible.map((row) => [str(row.id), row]));
    return ids.map((id) => {
      const row = byId.get(id);
      if (row) {
        return {
          id,
          fullName: row.fullName,
          nationalCode: row.nationalCode === '—' ? '' : row.nationalCode,
          studentCode: row.studentCode === '—' ? '' : row.studentCode,
          gender: row.gender || '',
          registrantGender: row.gender || '',
          grade: row.grade,
          major: row.major === '—' ? '' : row.major,
          majorCode: row.majorCode,
          majorGroup: row.majorGroup === '—' ? '' : row.majorGroup,
          majorGroupLabel: row.majorGroupLabel === '—' ? '' : row.majorGroupLabel,
          professionalGroupKey: row.professionalGroupKey,
        };
      }
      return {
        id,
        fullName: id,
        nationalCode: '',
        studentCode: '',
        gender: '' as const,
        registrantGender: '' as const,
        grade: null,
        major: '',
        majorCode: '',
        majorGroup: '',
        majorGroupLabel: '',
        professionalGroupKey: '',
      };
    });
  }

  const roster = await listSchoolRosterUsers(req);
  const byId = new Map(
    roster.filter((u) => str(u.role) === 'student').map((u) => [str(u.id), u] as const),
  );
  const natcodes = ids
    .map((id) => str(byId.get(id)?.nationalId || byId.get(id)?.natCode))
    .filter(Boolean);
  const genderByNat = await resolveRegistrantGenderByNatcodes(natcodes);
  const groupKeys = ids
    .map((id) => str(byId.get(id)?.majorGroup || byId.get(id)?.professionalGroupKey))
    .filter(Boolean);
  const groupLabels = await getProfessionalGroupLabelsByKeys([...new Set(groupKeys)]);

  return ids.map((id) => {
    const u = byId.get(id);
    const nationalCode = str(u?.nationalId || u?.natCode);
    const nationalDigits = normalizeNationalIdDigits(nationalCode);
    const gender =
      genderByNat[nationalDigits] ||
      normalizeRegistrantGenderCode(u?.gender || u?.registrantGender) ||
      '';
    const groupKey = str(u?.professionalGroupKey || u?.majorGroup);
    const majorGroupLabel = str(groupLabels[groupKey]) || str(u?.majorGroup) || groupKey;
    const studentCode =
      str(u?.studentCode) ||
      (nationalDigits.length >= 8 ? nationalDigits.slice(-8) : '');
    return {
      id,
      fullName: str(u?.name) || id,
      nationalCode,
      studentCode,
      gender: gender as RegistrantGenderCode | '',
      registrantGender: gender as RegistrantGenderCode | '',
      grade: u?.grade != null ? (u.grade as string | number) : null,
      major: str(u?.majorTitle || u?.major),
      majorCode: str(u?.majorCode || u?.major),
      majorGroup: groupKey,
      majorGroupLabel,
      professionalGroupKey: groupKey,
    };
  });
}

export function summarizeClassifiedStudentGenders(
  students: ClassifiedStudentSnapshot[],
): { male: number; female: number; unknown: number } {
  let male = 0;
  let female = 0;
  let unknown = 0;
  for (const st of students) {
    if (st.gender === 'male') male += 1;
    else if (st.gender === 'female') female += 1;
    else unknown += 1;
  }
  return { male, female, unknown };
}

export function classificationPeriodTypeLabel(value: string): string {
  return periodTypeLabel(value);
}

export function classificationLocationScopeLabel(value: string): string {
  return locationScopeLabel(value);
}

export async function findInsideSchoolPermitForMajor(
  req: AuthenticatedRequest,
  majorRaw: string,
  majorTitleRaw = '',
): Promise<ApprovedCourseOption | null> {
  const target = normalizeMajorToken(majorRaw);
  const title = str(majorTitleRaw);
  if (!target && !title) return null;
  const courses = await listApprovedCoursesForClassification(req);
  const majorIds = courses.map((c) => str(c.major)).filter(Boolean);
  const catalog = await getMajorInternshipCatalogByIds(majorIds);
  return (
    courses.find(
      (course) =>
        str(course.locationScope) === 'inside_school' &&
        majorsMatch(str(course.major), majorRaw, majorTitleRaw, catalog),
    ) ?? null
  );
}

export type InsideSchoolPermitEligibility = {
  eligible: boolean;
  reason?: string;
  pendingPermit?: boolean;
  coursePermissionId?: string;
  planTitle?: string;
  studentMajor?: string;
  studentMajorTitle?: string;
  issuedInsideMajors?: string[];
  pendingInsideMajors?: string[];
};

export async function resolveInsideSchoolPermitEligibility(
  req: AuthenticatedRequest,
  majorRaw: string,
  majorTitleRaw = '',
): Promise<InsideSchoolPermitEligibility> {
  const major = str(majorRaw);
  const majorTitle = str(majorTitleRaw);
  if (!major && !majorTitle) {
    return { eligible: false, reason: 'رشته هنرجو مشخص نیست.' };
  }

  const studentMajorLabel = majorTitle
    ? majorTitle + (major ? ` (${major})` : '')
    : major;

  const permit = await findInsideSchoolPermitForMajor(req, major, majorTitle);
  if (permit) {
    return {
      eligible: true,
      coursePermissionId: permit.coursePermissionId,
      planTitle: permit.planTitle,
      studentMajor: major,
      studentMajorTitle: majorTitle,
    };
  }

  return {
    eligible: false,
    studentMajor: major,
    studentMajorTitle: majorTitle,
    reason:
      `مجوز داخلی صادرشده برای رشته «${studentMajorLabel}» در هنرستان یافت نشد. ` +
      'در صورت نیاز از بخش «مجوز دوره» یک مجوز با محل اجرای «داخل هنرستان» برای همین رشته ثبت کنید.',
  };
}
