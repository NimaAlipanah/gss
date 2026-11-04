/**
 * بانک مراکز + تجربیات هنرجو با تأیید مدیر.
 */
import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import {
  assertModuleViewAccess,
  assertModuleWriteAccess,
  MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
} from '../lib/internshipModuleAccess.js';
import { expertOrgPathFromRequest } from '../lib/internshipExpertTerritory.js';
import { activeSchoolOrgPath, isSchoolLevelStaffSession } from '../lib/schoolRoster.js';
import { fetchOrganNamesByPathsMap } from '../lib/baseEntityClient.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  orgPathWithinScope,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from '../lib/orgPath.js';
import {
  countWorkplaces,
  getWorkplaceById,
  insertManualWorkplace,
  listWorkplaces,
  updateManualWorkplace,
  updateWorkplaceStatus,
  workplaceVisibleInScope,
  type ListWorkplacesScope,
  type InternshipWorkplaceRow,
} from '../lib/workplacesRepo.js';
import {
  applyExperienceDecision,
  averageRatingForWorkplace,
  countApprovedForWorkplace,
  experienceStatsForWorkplaces,
  getExperienceById,
  insertExperience,
  isWorkplaceExperienceUniqueViolation,
  listApprovedExperiencesForWorkplace,
  listDecidedQueue,
  listExperienceReview,
  listExperiencesForStudent,
  listMineExperiencesForWorkplace,
  listPendingExperiencesForWorkplace,
  listPendingQueue,
  markWorkplaceExperiencesManagerSeen,
  pickExperienceStudentDisplayName,
  resolveStudentDisplayNameForUser,
  resolveStudentLocationContextByUserIds,
  updateDraftExperience,
  withdrawOwnExperience,
  type WorkplaceExperienceRow,
} from '../lib/workplaceExperiencesRepo.js';
import {
  assertWorkplaceExperienceReviewAllowed,
  displayLevelEnabled,
  evaluateStudentExperienceWithdraw,
  evaluateWorkplaceExperiencesAvailability,
  loadWorkplaceExperiencesPolicy,
  type WorkplaceExperienceDisplayLevel,
  type WorkplaceExperienceReviewStageKey,
  type WorkplaceExperiencesModulePolicy,
} from '../lib/workplaceExperiencesPolicy.js';
import {
  evaluateLocationExperienceEligibility,
  evaluateWorkplaceExperienceCreateEligibility,
  LOCATION_EXPERIENCE_MESSAGES,
} from '../lib/workplaceExperienceEligibility.js';
import {
  EMPTY_STUDENT_EXPERIENCE_ENTRY,
  resolveStudentExperienceSchoolPaths,
  resolveStudentWorkplaceExperienceEntry,
} from '../lib/studentWorkplaceExperienceEntry.js';
import {
  captureStudentExperienceContext,
  experiencePublishLabelFa,
  locationScopeLabelFa,
  preferContextText,
  ratingSubjectLabelFa,
  readExperienceContextSnapshot,
} from '../lib/workplaceExperienceContext.js';
import { listCourseSurveysForLocationIds } from '../lib/courseSurveysRepo.js';
import { buildCenterRelatedSurveyAggregatesByLocation } from '../lib/courseSurveyContent.js';
import {
  assertTransitionAllowed,
  canApplyReviewDecision,
  canOwnerEditExperience,
  experienceKindFromRatingSubject,
  resolveReviewDecision,
  sanitizeExperienceWriteBody,
  statusFromReviewDecision,
  WORKPLACE_EXPERIENCE_BODY_MAX,
} from '../lib/workplaceExperienceStatusGuard.js';
import { registerWorkplaceExperienceAccessRoutes } from './workplaceExperiencesAccessHttp.js';
import {
  canTransitionWorkplaceStatus,
  resolveWorkplaceStatusAction,
  sanitizeWorkplaceWriteBody,
  statusFromWorkplaceAction,
  validateWorkplaceWriteRequired,
} from '../lib/workplaceCatalogGuard.js';

const router: IRouter = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isStudentSession(req: AuthenticatedRequest): boolean {
  const active = str(req.user?.activeRole).toLowerCase();
  if (active.includes('student') || active.includes('roles.student')) return true;
  const roles = Array.isArray(req.user?.roles) ? req.user!.roles! : [];
  return roles.some((r) => {
    const lower = str(r).toLowerCase();
    return lower.includes('roles.student') || (lower.includes('student') && lower.includes('@'));
  });
}

function isSchoolManagerSession(req: AuthenticatedRequest): boolean {
  return req.user?.role?.level === 'school' && !isStudentSession(req) && isSchoolLevelStaffSession(req);
}

function isHqSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return (
      lower.includes('roles.hq') ||
      lower.includes('apps.internship.roles.hq') ||
      lower.includes('app-manager')
    );
  });
}

function isRegionExpertSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return lower.includes('region-expert') || lower.includes('region_expert');
  });
}

function isProvinceExpertSession(req: AuthenticatedRequest): boolean {
  const notations = [
    str(req.user?.activeRole),
    ...(Array.isArray(req.user?.roles) ? req.user!.roles! : []),
  ];
  return notations.some((n) => {
    const lower = n.toLowerCase();
    return lower.includes('province-expert') || lower.includes('province_expert');
  });
}

function duplicateExperienceMessage(kind: 'workplace' | 'course'): string {
  return kind === 'course'
    ? 'برای این دوره قبلاً تجربه ثبت کرده‌اید.'
    : 'برای این مرکز قبلاً تجربهٔ فعال ثبت کرده‌اید.';
}

async function schoolLabelForPath(req: AuthenticatedRequest, orgPath: string): Promise<string> {
  const schoolPath = normalizeOrgPath(orgPath) || str(orgPath);
  if (!schoolPath) return '';
  try {
    const schoolNames = await fetchOrganNamesByPathsMap(req, [schoolPath]);
    return str(schoolNames[schoolPath]);
  } catch {
    return '';
  }
}

function displayName(req: AuthenticatedRequest): string {
  const u = req.user as { id?: string; name?: string; displayName?: string } | undefined;
  // Gateway معمولاً name نمی‌فرستد — فقط اگر نام واقعی بود برگردان؛ هرگز userId را به‌عنوان نام ذخیره نکن
  const candidate = str(u?.name) || str(u?.displayName);
  if (candidate && candidate !== str(u?.id)) return candidate;
  return '';
}

function experienceToDto(
  row: WorkplaceExperienceRow,
  nameByUserId?: Map<string, string>,
  locationByUserId?: Map<
    string,
    {
      displayName: string;
      academicYear: string;
      periodType: string;
      periodTypeLabel: string;
      major: string;
      majorTitle: string;
      majorLabel: string;
      grade: string;
    }
  >,
  includeBody = true,
) {
  const orgType = str(row.workplace_org_type).toLowerCase();
  const loc = locationByUserId?.get(str(row.student_user_id));
  const context = readExperienceContextSnapshot(row.context_snapshot);
  const ratingSubject = experienceKindFromRatingSubject(row.rating_subject || context?.ratingSubject);
  const locationScope = str(row.location_scope || context?.locationScope);
  return {
    id: row.id,
    workplaceId: row.workplace_id || undefined,
    workplaceName: preferContextText(context?.workplaceName, row.workplace_name) || undefined,
    workplaceProvince: row.workplace_province || undefined,
    workplaceRegion: row.workplace_region || undefined,
    workplaceActivityField: row.workplace_activity_field || undefined,
    workplaceOrgType: row.workplace_org_type || undefined,
    workplaceOrgTypeLabel:
      orgType === 'private' ? 'خصوصی' : orgType ? 'دولتی' : undefined,
    workplaceAddress: row.workplace_address || undefined,
    workplacePhone: row.workplace_phone || undefined,
    studentId: row.student_user_id,
    studentName: pickExperienceStudentDisplayName(
      preferContextText(context?.studentName, row.student_name),
      row.student_user_id,
      nameByUserId,
    ),
    studentAcademicYear: preferContextText(context?.academicYear, loc?.academicYear) || undefined,
    studentPeriodType: preferContextText(context?.periodType, loc?.periodType) || undefined,
    studentPeriodTypeLabel:
      preferContextText(context?.periodTypeLabel, loc?.periodTypeLabel) || undefined,
    studentMajor: preferContextText(context?.majorCode, loc?.major) || undefined,
    studentMajorTitle: preferContextText(context?.majorTitle, loc?.majorTitle) || undefined,
    studentMajorLabel:
      preferContextText(context?.majorLabel, loc?.majorLabel || loc?.majorTitle || loc?.major) ||
      undefined,
    studentGrade: preferContextText(context?.grade, loc?.grade) || undefined,
    schoolName: preferContextText(context?.schoolName, '') || undefined,
    className: preferContextText(context?.className, '') || undefined,
    courseTitle: preferContextText(context?.courseTitle, '') || undefined,
    locationOrgName: preferContextText(context?.locationOrgName, row.workplace_name) || undefined,
    placeName:
      preferContextText(context?.workplaceName, row.workplace_name) ||
      preferContextText(context?.locationOrgName, '') ||
      undefined,
    hasWorkplace: Boolean(row.workplace_id),
    schoolOrgPath: row.school_org_path,
    body: includeBody ? row.body : '',
    bodyHidden: includeBody ? undefined : true,
    rating: row.rating,
    ratingSubject,
    ratingSubjectLabel: ratingSubjectLabelFa(ratingSubject),
    locationScope: locationScope || undefined,
    locationScopeLabel: locationScopeLabelFa(locationScope) || undefined,
    publishLabel: experiencePublishLabelFa(row.status, ratingSubject, Boolean(row.workplace_id)),
    context: context || undefined,
    status: row.status,
    reviewerUserId: row.reviewer_user_id || undefined,
    reviewedAt: row.reviewed_at || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function experiencesToDto(
  rows: WorkplaceExperienceRow[],
  opts?: { includeBody?: boolean },
) {
  const includeBody = opts?.includeBody !== false;
  const locationByUserId = await resolveStudentLocationContextByUserIds(
    rows.map((r) => r.student_user_id),
  );
  const nameByUserId = new Map<string, string>();
  for (const [id, ctx] of locationByUserId) {
    if (ctx.displayName) nameByUserId.set(id, ctx.displayName);
  }
  return rows.map((row) => experienceToDto(row, nameByUserId, locationByUserId, includeBody));
}

/** استان، منطقه و مدرسه از مسیر مدرسهٔ همان تجربه — نه از نشست بیننده. */
async function attachSchoolTerritoryLabels<T extends { schoolOrgPath?: string; schoolName?: string }>(
  req: AuthenticatedRequest,
  items: T[],
): Promise<Array<T & { provinceName?: string; regionName?: string; schoolName?: string }>> {
  const schoolPaths = [
    ...new Set(items.map((item) => normalizeOrgPath(item.schoolOrgPath)).filter(Boolean)),
  ];
  const lookup = new Set<string>();
  for (const path of schoolPaths) {
    lookup.add(path);
    const province = provincePathFromOrgPath(path);
    const region = regionPathFromOrgPath(path);
    if (province) lookup.add(province);
    if (region) lookup.add(region);
  }
  let names: Record<string, string> = {};
  if (lookup.size) {
    try {
      names = await fetchOrganNamesByPathsMap(req, [...lookup]);
    } catch {
      names = {};
    }
  }
  return items.map((item) => {
    const schoolPath = normalizeOrgPath(item.schoolOrgPath);
    const provincePath = provincePathFromOrgPath(schoolPath) || '';
    const regionPath = regionPathFromOrgPath(schoolPath) || '';
    const schoolName = str(item.schoolName) || str(names[schoolPath]);
    const provinceName = provincePath ? str(names[provincePath]) : '';
    const regionName = regionPath && regionPath !== provincePath ? str(names[regionPath]) : '';
    return {
      ...item,
      schoolName: schoolName || undefined,
      provinceName: provinceName || undefined,
      regionName: regionName || undefined,
    };
  });
}

function attachStudentWithdrawFlags<T extends { status?: string }>(
  dtos: T[],
  rows: WorkplaceExperienceRow[],
  policy: WorkplaceExperiencesModulePolicy,
): Array<T & { canWithdraw: boolean }> {
  return dtos.map((dto, i) => {
    const row = rows[i];
    const gate = row
      ? evaluateStudentExperienceWithdraw(policy, {
          status: row.status,
          managerSeenAt: row.manager_seen_at,
        })
      : { ok: false as const };
    return { ...dto, canWithdraw: gate.ok };
  });
}

async function experienceToDtoResolved(row: WorkplaceExperienceRow) {
  const [dto] = await experiencesToDto([row]);
  return dto!;
}

function resolveListScope(req: AuthenticatedRequest): ListWorkplacesScope | null {
  if (isHqSession(req)) return { kind: 'all' };
  if (isRegionExpertSession(req) || isProvinceExpertSession(req)) {
    const prefix = expertOrgPathFromRequest(req);
    if (!prefix) return null;
    return { kind: 'territory', orgPathPrefix: prefix };
  }
  const school = activeSchoolOrgPath(req);
  if (!school) return null;
  return { kind: 'school', schoolOrgPath: school };
}

function resolveDisplayLevel(req: AuthenticatedRequest): WorkplaceExperienceDisplayLevel {
  if (isStudentSession(req)) return 'student';
  if (isHqSession(req)) return 'hq';
  if (isProvinceExpertSession(req)) return 'province';
  if (isRegionExpertSession(req)) return 'region';
  return 'manager';
}

function resolveReviewStageKey(req: AuthenticatedRequest): WorkplaceExperienceReviewStageKey | null {
  if (isSchoolManagerSession(req)) return 'schoolManager';
  if (isRegionExpertSession(req)) return 'regionReview';
  if (isProvinceExpertSession(req)) return 'provinceReview';
  if (isHqSession(req)) return 'hqReview';
  return null;
}

async function assertStaffCanViewExperience(
  req: AuthenticatedRequest,
  existing: WorkplaceExperienceRow,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const stageKey = resolveReviewStageKey(req);
  if (!stageKey) {
    return { ok: false, status: 403, message: 'نقش شما مجاز به مشاهده تجربیات نیست.' };
  }
  const viewModule = centersModuleForReviewStage(stageKey);
  const viewGate = await assertModuleViewAccess(req, viewModule);
  if (!viewGate.ok) {
    return { ok: false, status: viewGate.status || 403, message: viewGate.message };
  }
  if (stageKey === 'schoolManager') {
    const school = activeSchoolOrgPath(req);
    if (!school || normalizeOrgPath(existing.school_org_path) !== normalizeOrgPath(school)) {
      return { ok: false, status: 403, message: 'این تجربه در قلمرو مدرسه شما نیست.' };
    }
  } else if (stageKey !== 'hqReview') {
    const prefix = expertOrgPathFromRequest(req);
    const wp = existing.workplace_id ? await getWorkplaceById(existing.workplace_id) : null;
    const inTerritory = Boolean(
      prefix &&
        (wp
          ? workplaceVisibleInScope(wp, { kind: 'territory', orgPathPrefix: prefix })
          : orgPathWithinScope(existing.school_org_path, prefix)),
    );
    if (!inTerritory) {
      return { ok: false, status: 403, message: 'این تجربه در قلمرو شما نیست.' };
    }
  }
  return { ok: true };
}

function workplaceMeta(row: InternshipWorkplaceRow): Record<string, unknown> {
  return row.meta && typeof row.meta === 'object' && !Array.isArray(row.meta)
    ? (row.meta as Record<string, unknown>)
    : {};
}

function centersModuleForReviewStage(stageKey: WorkplaceExperienceReviewStageKey): string {
  if (stageKey === 'schoolManager') return 'training_centers_school';
  if (stageKey === 'hqReview') return 'training_centers_hq';
  if (stageKey === 'provinceReview') return 'province_centers';
  return 'region_centers';
}

function workplaceToDto(
  row: InternshipWorkplaceRow,
  extras?: {
    averageRating?: number | null;
    totalRatings?: number;
    approvedExperienceCount?: number;
    school?: string;
    surveyAggregate?: {
      respondentCount: number;
      overallAvg: number;
      averages: Array<{ key: string; label: string; avg: number; pct: number }>;
    } | null;
  },
) {
  const meta = workplaceMeta(row);
  const locationScope = str(meta.workplaceLocationScope) || str(meta.locationScope);
  const gender = str(meta.schoolTypeGender) || str(meta.studentGender) || str(meta.gender);
  const schoolOrgPath = row.school_org_path;
  const school =
    str(extras?.school) ||
    str(meta.school) ||
    str(meta.schoolName) ||
    schoolOrgPath;
  return {
    id: row.id,
    schoolOrgPath,
    school: school || undefined,
    name: row.name,
    orgType: row.org_type,
    activityField: row.activity_field,
    province: row.province,
    region: row.region,
    address: row.address,
    phone: row.phone,
    orgIdentifier: row.org_identifier,
    mapLink: row.map_link,
    mapLat: row.map_lat,
    mapLng: row.map_lng,
    supervisorFirstName: row.supervisor_first_name,
    supervisorLastName: row.supervisor_last_name,
    supervisorPhone: row.supervisor_phone,
    supervisorRole: row.supervisor_role,
    majors: row.majors,
    capacityTotal: row.capacity_total,
    capacityRemaining: row.capacity_remaining,
    visibilityScopeType: row.visibility_scope_type,
    status: row.status,
    sourceRegistrationId: row.source_registration_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    averageRating: extras?.averageRating ?? null,
    totalRatings: extras?.totalRatings ?? 0,
    approvedExperienceCount: extras?.approvedExperienceCount ?? 0,
    locationScope: locationScope || undefined,
    workplaceLocationScope: locationScope || undefined,
    gender: gender || undefined,
    schoolTypeGender: gender || undefined,
    surveyAggregate: extras?.surveyAggregate ?? null,
  };
}

function normalizeCenterName(value: unknown): string {
  return String(value == null ? '' : value)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

async function requireCentersView(req: AuthenticatedRequest) {
  return assertModuleViewAccess(req, 'training_centers_school');
}

/** آیا کاربر مجاز به مرور بانک سراسری مراکز است؟ (همان ACL لیست) */
async function canBrowseCentersBank(req: AuthenticatedRequest): Promise<boolean> {
  if (isStudentSession(req) || isHqSession(req)) return true;
  const viewGate = await requireCentersView(req);
  if (viewGate.ok) return true;
  const regionGate = await assertModuleViewAccess(req, 'region_centers');
  if (regionGate.ok) return true;
  const provinceGate = await assertModuleViewAccess(req, 'province_centers');
  if (provinceGate.ok) return true;
  const hqGate = await assertModuleViewAccess(req, 'training_centers_hq');
  return hqGate.ok;
}

function resolveBankListScope(
  req: AuthenticatedRequest,
  bankScopeRaw: string,
): { ok: true; scope: ListWorkplacesScope } | { ok: false; status: number; message: string } {
  const bankScope = bankScopeRaw === 'nationwide' ? 'nationwide' : 'school';
  if (bankScope === 'nationwide') {
    // بانک سراسری: فقط خواندن کاتالوگ فعال کشور — نه اسکوپ مدیریت قلمرو
    return { ok: true, scope: { kind: 'all' } };
  }
  const scope = resolveListScope(req);
  if (!scope) {
    return { ok: false, status: 403, message: 'قلمرو سازمانی برای فهرست مراکز مشخص نیست.' };
  }
  return { ok: true, scope };
}

/** nationwide → فقط active مگر HQ صریحاً status بفرستد؛ قلمرو محلی → any برای کارشناس. */
export function resolveWorkplacesListStatus(
  req: AuthenticatedRequest,
  bankScopeRaw: string,
  statusRaw: string,
): string {
  const bankScope = bankScopeRaw === 'nationwide' ? 'nationwide' : 'school';
  const explicit = str(statusRaw);
  if (bankScope === 'nationwide') {
    if (isHqSession(req) && explicit) return explicit;
    return 'active';
  }
  return explicit || (canManageCentersCatalog(req) ? 'any' : 'active');
}

async function resolveWorkplaceGeoLabelsFromOrgPath(
  req: AuthenticatedRequest,
  schoolOrgPath: string,
  fallbackProvince: string,
  fallbackRegion: string,
): Promise<{ province: string; region: string }> {
  const school = normalizeOrgPath(schoolOrgPath);
  const provincePath = provincePathFromOrgPath(school) || '';
  const regionPath = regionPathFromOrgPath(school) || '';
  const paths = [provincePath, regionPath].filter(Boolean);
  let names: Record<string, string> = {};
  if (paths.length) {
    try {
      names = await fetchOrganNamesByPathsMap(req, paths);
    } catch {
      names = {};
    }
  }
  return {
    province: str(names[provincePath]) || fallbackProvince,
    region: str(names[regionPath]) || fallbackRegion,
  };
}

export function canManageCentersCatalog(req: AuthenticatedRequest): boolean {
  if (isStudentSession(req)) return false;
  return (
    isRegionExpertSession(req) ||
    isProvinceExpertSession(req) ||
    isHqSession(req)
  );
}

async function requireCentersWrite(req: AuthenticatedRequest) {
  if (isRegionExpertSession(req)) {
    return assertModuleWriteAccess(req, 'region_centers');
  }
  if (isProvinceExpertSession(req)) {
    return assertModuleWriteAccess(req, 'province_centers');
  }
  if (isHqSession(req)) {
    return assertModuleWriteAccess(req, 'training_centers_hq');
  }
  return {
    ok: false as const,
    status: 403,
    message: 'ثبت، ویرایش یا تغییر وضعیت مرکز صرفاً برای کارشناسان مجاز است.',
  };
}

export function resolveManagedSchoolOrgPath(
  req: AuthenticatedRequest,
  hintRaw: string,
): { ok: true; path: string; visibilityScopeType: string; visibilityScopeIds: string[] } | {
  ok: false;
  message: string;
} {
  const hint = normalizeOrgPath(hintRaw);
  if (isHqSession(req)) {
    if (hint && !isSchoolOrgPath(hint) && hint !== 'IR2O2') {
      return {
        ok: false,
        message: 'مسیر school_org_path باید سطح مدرسه باشد یا خالی (سراسری ستاد).',
      };
    }
    const path = hint || 'IR2O2';
    return {
      ok: true,
      path,
      visibilityScopeType: hint ? 'school_only' : 'nationwide',
      visibilityScopeIds: hint ? [hint] : ['IR2O2'],
    };
  }
  if (isRegionExpertSession(req) || isProvinceExpertSession(req)) {
    const prefix = expertOrgPathFromRequest(req);
    if (!prefix) {
      return { ok: false, message: 'قلمرو سازمانی کارشناس مشخص نیست.' };
    }
    // Fail-closed: school_org_path باید مسیر واقعی مدرسه داخل قلمرو باشد
    if (!hint) {
      return {
        ok: false,
        message: 'انتخاب مدرسه (مسیر سازمانی مدرسه) برای ثبت مرکز الزامی است.',
      };
    }
    if (!isSchoolOrgPath(hint)) {
      return {
        ok: false,
        message: 'مسیر school_org_path باید سطح مدرسه باشد؛ مسیر استان/منطقه پذیرفته نمی‌شود.',
      };
    }
    if (!orgPathWithinScope(hint, prefix)) {
      return { ok: false, message: 'مسیر مدرسه خارج از قلمرو شماست.' };
    }
    return {
      ok: true,
      path: hint,
      visibilityScopeType: isProvinceExpertSession(req) ? 'province_all' : 'region_all',
      visibilityScopeIds: [prefix],
    };
  }
  return { ok: false, message: 'ثبت مرکز صرفاً برای کارشناسان مجاز است.' };
}

router.get(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const viewGate = await requireCentersView(req);
    if (!viewGate.ok && !isStudentSession(req) && !isHqSession(req)) {
      // experts / managers use catalog modules; students always can list school workplaces
      const regionGate = await assertModuleViewAccess(req, 'region_centers');
      const provinceGate = await assertModuleViewAccess(req, 'province_centers');
      const hqGate = await assertModuleViewAccess(req, 'training_centers_hq');
      if (!regionGate.ok && !provinceGate.ok && !hqGate.ok) {
        return res.status(viewGate.status || 403).json({ ok: false, message: viewGate.message });
      }
    }

    const bankResolved = resolveBankListScope(req, str(req.query.bankScope));
    if (!bankResolved.ok) {
      return res.status(bankResolved.status).json({ ok: false, message: bankResolved.message });
    }

    const includeSurveyAggregates =
      str(req.query.includeSurveyAggregates) === '1' ||
      str(req.query.includeSurveyAggregates).toLowerCase() === 'true';
    const allowSurveyNameFallback =
      str(req.query.allowSurveyNameFallback) === '1' ||
      str(req.query.allowSurveyNameFallback).toLowerCase() === 'true';

    const statusQuery = resolveWorkplacesListStatus(
      req,
      str(req.query.bankScope),
      str(req.query.status),
    );
    // بانک مراکز برای نقش‌های قلمرو (منطقه/استان/ستاد/مدرسه): بدون سقف اجباری —
    // UI با pagination نمایش می‌دهد. فقط برای رتبه‌بندی نظرسنجی هنرجو cap نگه می‌داریم.
    const rawLimitQuery = str(req.query.limit);
    const requestedLimit =
      rawLimitQuery === '' || rawLimitQuery.toLowerCase() === 'all'
        ? null
        : Number(rawLimitQuery);
    let listLimit: number | null;
    if (includeSurveyAggregates) {
      const maxLimit = 2000;
      const n =
        requestedLimit != null && Number.isFinite(requestedLimit) && requestedLimit > 0
          ? requestedLimit
          : 2000;
      listLimit = Math.min(Math.max(n, 1), maxLimit);
    } else if (requestedLimit != null && Number.isFinite(requestedLimit) && requestedLimit > 0) {
      listLimit = Math.min(Math.trunc(requestedLimit), 100_000);
    } else {
      listLimit = null;
    }

    const [rows, totalInScope] = await Promise.all([
      listWorkplaces({
        scope: bankResolved.scope,
        status: statusQuery,
        search: str(req.query.search),
        limit: listLimit,
      }),
      countWorkplaces({
        scope: bankResolved.scope,
        status: statusQuery,
        search: str(req.query.search),
      }),
    ]);

    const writeGate = canManageCentersCatalog(req) ? await requireCentersWrite(req) : { ok: false };
    const canManage = !!(writeGate && writeGate.ok);

    const schoolPaths = Array.from(
      new Set(
        rows
          .map((row) => normalizeOrgPath(row.school_org_path) || str(row.school_org_path))
          .filter(Boolean),
      ),
    );
    let schoolNames: Record<string, string> = {};
    if (schoolPaths.length) {
      try {
        schoolNames = await fetchOrganNamesByPathsMap(req, schoolPaths);
      } catch {
        // Fail-open for labels only — list itself stays scoped; filters fall back to path.
        schoolNames = {};
      }
    }

    let surveyByLocationId = new Map<
      string,
      {
        respondentCount: number;
        overallAvg: number;
        averages: Array<{ key: string; label: string; avg: number; pct: number }>;
      }
    >();
    let surveyByNormalizedName = new Map<
      string,
      {
        respondentCount: number;
        overallAvg: number;
        averages: Array<{ key: string; label: string; avg: number; pct: number }>;
      }
    >();

    if (includeSurveyAggregates) {
      const locationIds = Array.from(
        new Set(rows.map((row) => str(row.source_registration_id)).filter(Boolean)),
      );
      if (locationIds.length) {
        try {
          const surveyRows = await listCourseSurveysForLocationIds(locationIds);
          const aggregates = buildCenterRelatedSurveyAggregatesByLocation(surveyRows);
          for (const agg of aggregates) {
            const payload = {
              respondentCount: agg.respondentCount,
              overallAvg: agg.overallAvg,
              averages: agg.averages,
            };
            surveyByLocationId.set(agg.locationRegistrationId, payload);
            if (allowSurveyNameFallback) {
              const nameKey = normalizeCenterName(agg.locationOrgName);
              if (nameKey && !surveyByNormalizedName.has(nameKey)) {
                surveyByNormalizedName.set(nameKey, payload);
              }
            }
          }
        } catch {
          // Fail-open: list of centers still works without survey ranking enrich.
          surveyByLocationId = new Map();
          surveyByNormalizedName = new Map();
        }
      }
    }

    const experienceStats = await experienceStatsForWorkplaces(rows.map((row) => row.id));

    const items = rows.map((row) => {
      const stats = experienceStats.get(str(row.id)) || {
        averageRating: null,
        totalRatings: 0,
        approvedCount: 0,
      };
      const schoolPath = normalizeOrgPath(row.school_org_path) || str(row.school_org_path);
      const sourceId = str(row.source_registration_id);
      const byId = sourceId ? surveyByLocationId.get(sourceId) : undefined;
      const byName =
        allowSurveyNameFallback && !byId
          ? surveyByNormalizedName.get(normalizeCenterName(row.name))
          : undefined;
      const surveyAggregate = byId || byName || null;
      return workplaceToDto(row, {
        averageRating: stats.averageRating,
        totalRatings: stats.totalRatings,
        approvedExperienceCount: stats.approvedCount,
        school: str(schoolNames[schoolPath]) || undefined,
        surveyAggregate: includeSurveyAggregates ? surveyAggregate : null,
      });
    });

    return res.json({
      ok: true,
      data: {
        items,
        total: totalInScope,
        bankScope: str(req.query.bankScope) === 'nationwide' ? 'nationwide' : 'school',
        status: statusQuery,
        limit: listLimit,
        rankingWindowLimited: includeSurveyAggregates,
        surveyMatchMode: allowSurveyNameFallback ? 'id_then_name' : 'source_registration_id',
        canManage,
      },
    });
  }),
);

router.get(
  '/student-experience-entry',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!isStudentSession(req) || !req.user?.id) {
      return res.json({ ok: true, data: EMPTY_STUDENT_EXPERIENCE_ENTRY });
    }
    const data = await resolveStudentWorkplaceExperienceEntry(req, str(req.user.id));
    return res.json({ ok: true, data });
  }),
);

router.post(
  '/',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!canManageCentersCatalog(req)) {
      return res.status(403).json({ ok: false, message: 'ثبت مرکز صرفاً برای کارشناسان مجاز است.' });
    }
    const writeGate = await requireCentersWrite(req);
    if (!writeGate.ok) {
      return res.status(writeGate.status || 403).json({ ok: false, message: writeGate.message });
    }

    const bodyRaw = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const clean = sanitizeWorkplaceWriteBody(bodyRaw);
    void clean.ignoredClientStatus;
    void clean.ignoredBypass;
    if (!clean.name) {
      return res.status(400).json({ ok: false, message: 'نام مرکز الزامی است.' });
    }

    const pathGate = resolveManagedSchoolOrgPath(req, clean.schoolOrgPathHint);
    if (!pathGate.ok) {
      return res.status(400).json({ ok: false, message: pathGate.message });
    }

    const geo = await resolveWorkplaceGeoLabelsFromOrgPath(
      req,
      pathGate.path,
      clean.province,
      clean.region,
    );
    const required = validateWorkplaceWriteRequired({
      ...clean,
      province: geo.province,
      region: geo.region,
    });
    if (!required.ok) {
      return res.status(400).json({ ok: false, message: required.message });
    }

    const created = await insertManualWorkplace({
      schoolOrgPath: pathGate.path,
      name: clean.name,
      orgType: clean.orgType,
      activityField: clean.activityField,
      province: geo.province,
      region: geo.region,
      address: clean.address,
      phone: clean.phone,
      orgIdentifier: clean.orgIdentifier,
      mapLink: clean.mapLink,
      mapLat: clean.mapLat,
      mapLng: clean.mapLng,
      supervisorFirstName: clean.supervisorFirstName,
      supervisorLastName: clean.supervisorLastName,
      supervisorNationalId: clean.supervisorNationalId,
      supervisorPhone: clean.supervisorPhone,
      supervisorRole: clean.supervisorRole,
      majors: clean.majors,
      capacityTotal: clean.capacityTotal,
      visibilityScopeType: pathGate.visibilityScopeType,
      visibilityScopeIds: pathGate.visibilityScopeIds,
      createdBy: str(req.user?.id),
      meta: { actorRole: str(req.user?.activeRole) },
    });

    return res.status(201).json({
      ok: true,
      data: workplaceToDto(created),
      ignoredClientPayload: { status: clean.ignoredClientStatus, bypass: clean.ignoredBypass },
    });
  }),
);

router.get(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه مرکز نامعتبر است.' });
    }

    const scope = resolveListScope(req);
    if (!scope) {
      return res.status(403).json({ ok: false, message: 'قلمرو سازمانی مشخص نیست.' });
    }

    const row = await getWorkplaceById(id);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }

    const inLocalScope = workplaceVisibleInScope(row, scope);
    const statusOk = str(row.status).toLowerCase() === 'active';
    const nationalBrowse = statusOk && (await canBrowseCentersBank(req));
    if (!inLocalScope && !nationalBrowse) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }

    const policy = await loadWorkplaceExperiencesPolicy();
    const level = resolveDisplayLevel(req);
    const showExperiences = displayLevelEnabled(policy, level);

    const rating = await averageRatingForWorkplace(row.id);
    const approvedCount = await countApprovedForWorkplace(row.id);
    const approved = showExperiences ? await listApprovedExperiencesForWorkplace(row.id) : [];

    let mine: WorkplaceExperienceRow[] = [];
    if (isStudentSession(req) && req.user?.id) {
      mine = await listMineExperiencesForWorkplace(row.id, str(req.user.id));
    }

    let pendingReview: WorkplaceExperienceRow[] = [];
    const stageKey = resolveReviewStageKey(req);
    // صف/تب تأیید در انتظار فقط برای مدیر هنرستان داخل قلمرو محلی
    if (
      inLocalScope &&
      stageKey === 'schoolManager' &&
      policy.reviewStages[stageKey]?.enabled !== false
    ) {
      pendingReview = await listPendingExperiencesForWorkplace(row.id);
    }

    const [approvedDto, mineRaw, pendingDto] = await Promise.all([
      experiencesToDto(approved),
      experiencesToDto(mine),
      experiencesToDto(pendingReview, { includeBody: false }),
    ]);
    const mineDto = isStudentSession(req)
      ? attachStudentWithdrawFlags(mineRaw, mine, policy)
      : mineRaw;

    let canCreate = false;
    let createBlockedMessage = '';
    if (isStudentSession(req) && req.user?.id) {
      const schoolPaths = await resolveStudentExperienceSchoolPaths(req, str(req.user.id));
      const avail = evaluateWorkplaceExperiencesAvailability(policy);
      if (!avail.ok) {
        createBlockedMessage = avail.message;
      } else if (schoolPaths.length) {
        const eligibility = await evaluateWorkplaceExperienceCreateEligibility({
          studentUserId: str(req.user.id),
          studentSchoolOrgPaths: schoolPaths,
          workplace: row,
          policy,
        });
        canCreate = eligibility.ok;
        if (!eligibility.ok) createBlockedMessage = eligibility.message;
      } else {
        createBlockedMessage = 'مسیر مدرسه مشخص نیست.';
      }
    }

    const schoolPath = normalizeOrgPath(row.school_org_path) || str(row.school_org_path);
    let schoolLabel = '';
    if (schoolPath) {
      try {
        const schoolNames = await fetchOrganNamesByPathsMap(req, [schoolPath]);
        schoolLabel = str(schoolNames[schoolPath]);
      } catch {
        schoolLabel = '';
      }
    }

    return res.json({
      ok: true,
      data: {
        workplace: workplaceToDto(row, {
          averageRating: rating.averageRating,
          totalRatings: rating.totalRatings,
          approvedExperienceCount: approvedCount,
          school: schoolLabel || undefined,
        }),
        experiences: {
          visible: showExperiences,
          approved: approvedDto,
          mine: mineDto,
          pendingReview: pendingDto,
        },
        policy: {
          enabled: policy.enabled,
          form: policy.form,
          canCreate,
          createBlockedMessage,
          canReview: Boolean(
            inLocalScope &&
              stageKey === 'schoolManager' &&
              policy.reviewStages.schoolManager?.enabled !== false,
          ),
          canRevokePublished: Boolean(
            inLocalScope && stageKey && policy.reviewStages[stageKey]?.enabled !== false,
          ),
          canManage: Boolean(
            inLocalScope &&
              canManageCentersCatalog(req) &&
              (await requireCentersWrite(req)).ok === true,
          ),
        },
      },
    });
  }),
);

router.patch(
  '/:id',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!canManageCentersCatalog(req)) {
      return res.status(403).json({ ok: false, message: 'ویرایش مرکز صرفاً برای کارشناسان مجاز است.' });
    }
    const writeGate = await requireCentersWrite(req);
    if (!writeGate.ok) {
      return res.status(writeGate.status || 403).json({
        ok: false,
        message: writeGate.message || MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
      });
    }

    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه مرکز نامعتبر است.' });
    }
    const scope = resolveListScope(req);
    if (!scope) {
      return res.status(403).json({ ok: false, message: 'قلمرو سازمانی مشخص نیست.' });
    }
    const existing = await getWorkplaceById(id);
    if (!existing || !workplaceVisibleInScope(existing, scope)) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }

    const bodyRaw = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const clean = sanitizeWorkplaceWriteBody({
      ...bodyRaw,
      name: bodyRaw.name ?? existing.name,
      orgType: bodyRaw.orgType ?? existing.org_type,
      activityField: bodyRaw.activityField ?? existing.activity_field,
      province: bodyRaw.province ?? existing.province,
      region: bodyRaw.region ?? existing.region,
      address: bodyRaw.address ?? existing.address,
      phone: bodyRaw.phone ?? existing.phone,
      orgIdentifier: bodyRaw.orgIdentifier ?? existing.org_identifier,
      mapLink: bodyRaw.mapLink ?? existing.map_link,
      mapLat: bodyRaw.mapLat ?? existing.map_lat,
      mapLng: bodyRaw.mapLng ?? existing.map_lng,
      supervisorFirstName: bodyRaw.supervisorFirstName ?? existing.supervisor_first_name,
      supervisorLastName: bodyRaw.supervisorLastName ?? existing.supervisor_last_name,
      supervisorNationalId: bodyRaw.supervisorNationalId ?? existing.supervisor_national_id,
      supervisorPhone: bodyRaw.supervisorPhone ?? existing.supervisor_phone,
      supervisorRole: bodyRaw.supervisorRole ?? existing.supervisor_role,
      majors: bodyRaw.majors ?? existing.majors,
      capacityTotal: bodyRaw.capacityTotal ?? existing.capacity_total ?? 1,
    });
    void clean.ignoredClientStatus;
    void clean.ignoredBypass;
    const required = validateWorkplaceWriteRequired(clean);
    if (!required.ok) {
      return res.status(400).json({ ok: false, message: required.message });
    }

    const geo = await resolveWorkplaceGeoLabelsFromOrgPath(
      req,
      existing.school_org_path,
      clean.province,
      clean.region,
    );

    const updated = await updateManualWorkplace(id, {
      name: clean.name,
      orgType: clean.orgType,
      activityField: clean.activityField,
      province: geo.province || clean.province,
      region: geo.region || clean.region,
      address: clean.address,
      phone: clean.phone,
      orgIdentifier: clean.orgIdentifier,
      mapLink: clean.mapLink,
      mapLat: clean.mapLat,
      mapLng: clean.mapLng,
      supervisorFirstName: clean.supervisorFirstName,
      supervisorLastName: clean.supervisorLastName,
      supervisorNationalId: clean.supervisorNationalId,
      supervisorPhone: clean.supervisorPhone,
      supervisorRole: clean.supervisorRole,
      majors: clean.majors,
      capacityTotal: clean.capacityTotal,
    });
    if (!updated) {
      return res.status(409).json({ ok: false, message: 'به‌روزرسانی مرکز ممکن نیست.' });
    }
    return res.json({
      ok: true,
      data: workplaceToDto(updated),
      ignoredClientPayload: { status: clean.ignoredClientStatus, bypass: clean.ignoredBypass },
    });
  }),
);

router.post(
  '/:id/status',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!canManageCentersCatalog(req)) {
      return res.status(403).json({ ok: false, message: 'تغییر وضعیت مرکز صرفاً برای کارشناسان مجاز است.' });
    }
    const writeGate = await requireCentersWrite(req);
    if (!writeGate.ok) {
      return res.status(writeGate.status || 403).json({
        ok: false,
        message: writeGate.message || MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
      });
    }

    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه مرکز نامعتبر است.' });
    }
    const scope = resolveListScope(req);
    if (!scope) {
      return res.status(403).json({ ok: false, message: 'قلمرو سازمانی مشخص نیست.' });
    }
    const existing = await getWorkplaceById(id);
    if (!existing || !workplaceVisibleInScope(existing, scope)) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }

    const bodyRaw = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const action = resolveWorkplaceStatusAction(bodyRaw);
    if (!action) {
      return res.status(400).json({
        ok: false,
        message: 'نوع وضعیت نامعتبر است (ACTIVATE یا DEACTIVATE).',
      });
    }
    const nextStatus = statusFromWorkplaceAction(action);
    if (!canTransitionWorkplaceStatus(existing.status, nextStatus)) {
      return res.status(409).json({ ok: false, message: 'گذار وضعیت مرکز مجاز نیست.' });
    }

    const updated = await updateWorkplaceStatus(id, nextStatus);
    if (!updated) {
      return res.status(409).json({ ok: false, message: 'ثبت وضعیت ممکن نیست.' });
    }
    return res.json({ ok: true, data: workplaceToDto(updated) });
  }),
);

router.get(
  '/:id/experiences',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه مرکز نامعتبر است.' });
    }
    const scope = resolveListScope(req);
    if (!scope) {
      return res.status(403).json({ ok: false, message: 'قلمرو سازمانی مشخص نیست.' });
    }
    const row = await getWorkplaceById(id);
    if (!row) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }
    const inLocalScope = workplaceVisibleInScope(row, scope);
    const statusOk = str(row.status).toLowerCase() === 'active';
    const nationalBrowse = statusOk && (await canBrowseCentersBank(req));
    if (!inLocalScope && !nationalBrowse) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }

    const policy = await loadWorkplaceExperiencesPolicy();
    const level = resolveDisplayLevel(req);
    if (!displayLevelEnabled(policy, level)) {
      return res.json({ ok: true, data: { items: [], mine: [] } });
    }

    const approved = await listApprovedExperiencesForWorkplace(id);
    let mine: WorkplaceExperienceRow[] = [];
    if (str(req.query.mine) === '1' && isStudentSession(req) && req.user?.id) {
      mine = await listMineExperiencesForWorkplace(id, str(req.user.id));
    }

    const [itemsDto, mineRaw] = await Promise.all([
      experiencesToDto(approved),
      experiencesToDto(mine),
    ]);
    const mineDto = isStudentSession(req)
      ? attachStudentWithdrawFlags(mineRaw, mine, policy)
      : mineRaw;

    return res.json({
      ok: true,
      data: {
        items: itemsDto,
        mine: mineDto,
      },
    });
  }),
);

router.post(
  '/:id/experiences',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!isStudentSession(req) || !req.user?.id) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند تجربه ثبت کند.' });
    }

    const id = str(req.params.id);
    if (!isUuid(id)) {
      return res.status(400).json({ ok: false, message: 'شناسه مرکز نامعتبر است.' });
    }

    const policy = await loadWorkplaceExperiencesPolicy();
    const avail = evaluateWorkplaceExperiencesAvailability(policy);
    if (!avail.ok) {
      return res.status(403).json({ ok: false, message: avail.message, code: avail.code });
    }

    const workplace = await getWorkplaceById(id);
    const schoolPaths = await resolveStudentExperienceSchoolPaths(req, str(req.user.id));
    if (!workplace || !schoolPaths.length) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }
    if (
      !schoolPaths.some((p) => workplaceVisibleInScope(workplace, { kind: 'school', schoolOrgPath: p }))
    ) {
      return res.status(404).json({ ok: false, message: 'مرکز یافت نشد.' });
    }
    const schoolPath = normalizeOrgPath(workplace.school_org_path);

    const bodyRaw =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const clean = sanitizeExperienceWriteBody(bodyRaw);
    if (clean.action === 'SUBMIT' && !clean.body) {
      return res.status(400).json({ ok: false, message: 'متن تجربه الزامی است.' });
    }
    if (clean.body.length > WORKPLACE_EXPERIENCE_BODY_MAX) {
      return res.status(400).json({ ok: false, message: 'متن تجربه بیش از حد مجاز است.' });
    }

    const eligibility = await evaluateWorkplaceExperienceCreateEligibility({
      studentUserId: str(req.user.id),
      studentSchoolOrgPaths: schoolPaths,
      workplace,
      policy,
    });
    if (!eligibility.ok) {
      return res.status(403).json({
        ok: false,
        message: eligibility.message,
        code: eligibility.code,
      });
    }

    let row;
    try {
      const studentName = await resolveStudentDisplayNameForUser(
        str(req.user.id),
        displayName(req),
      );
      const schoolName = await schoolLabelForPath(req, schoolPath);
      const captured = await captureStudentExperienceContext({
        studentUserId: str(req.user.id),
        studentName,
        schoolOrgPath: schoolPath,
        schoolName,
        ratingSubject: 'workplace',
        workplaceId: id,
        workplaceName: workplace.name,
      });
      row = await insertExperience({
        workplaceId: id,
        studentUserId: str(req.user.id),
        studentName,
        schoolOrgPath: schoolPath,
        body: clean.body,
        rating: clean.rating,
        status: clean.status,
        ratingSubject: 'workplace',
        locationScope: captured.locationScope,
        locationRegistrationId: captured.locationRegistrationId,
        operationalClassId: captured.operationalClassId,
        coursePermissionId: captured.coursePermissionId,
        contextSnapshot: captured.snapshot,
      });
    } catch (err) {
      if (isWorkplaceExperienceUniqueViolation(err)) {
        return res.status(409).json({
          ok: false,
          message: duplicateExperienceMessage('workplace'),
          code: 'duplicate_active',
        });
      }
      throw err;
    }

    return res.status(201).json({
      ok: true,
      data: await experienceToDtoResolved(row),
      ignoredClientPayload: {
        status: clean.ignoredClientStatus,
        bypass: clean.ignoredBypass,
        context: clean.ignoredContext,
        ratingSubject: clean.ignoredRatingSubject,
      },
    });
  }),
);

export { router as workplacesRouter };

/** جداکننده برای مسیرهای /workplace-experiences */
export function createWorkplaceExperiencesRouter(): IRouter {
  const expRouter: IRouter = Router();

  expRouter.get(
    '/mine',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (!isStudentSession(req) || !req.user?.id) {
        return res.status(403).json({ ok: false, message: 'فقط هنرجو فهرست تجربهٔ خودش را می‌بیند.' });
      }
      const rows = await listExperiencesForStudent(str(req.user.id));
      const policy = await loadWorkplaceExperiencesPolicy();
      const items = attachStudentWithdrawFlags(await experiencesToDto(rows), rows, policy);
      return res.json({ ok: true, data: { items } });
    }),
  );

  expRouter.get(
    '/review',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (isStudentSession(req)) {
        return res.status(403).json({ ok: false, message: 'پنل تجربیات برای هنرجو نیست.' });
      }
      const stageKey = resolveReviewStageKey(req);
      if (!stageKey) {
        return res.status(403).json({ ok: false, message: 'نقش شما مجاز به مشاهده تجربیات نیست.' });
      }
      const viewModule = centersModuleForReviewStage(stageKey);
      const viewGate = await assertModuleViewAccess(req, viewModule);
      if (!viewGate.ok) {
        return res.status(viewGate.status || 403).json({ ok: false, message: viewGate.message });
      }

      const scopeQuery = str(req.query.locationScope).toLowerCase();
      if (scopeQuery && scopeQuery !== 'inside_school' && scopeQuery !== 'outside_school') {
        return res.status(400).json({ ok: false, message: 'نوع محل نامعتبر است.' });
      }
      const statusQuery = str(req.query.status).toLowerCase();
      const allowedStatus = ['pending_review', 'submitted', 'approved', 'rejected'];
      if (statusQuery && !allowedStatus.includes(statusQuery)) {
        return res.status(400).json({ ok: false, message: 'وضعیت فیلتر نامعتبر است.' });
      }

      const requestedLimit = Number(req.query.limit);
      const requestedOffset = Number(req.query.offset);
      const listOpts: Parameters<typeof listExperienceReview>[0] = {
        q: str(req.query.q).slice(0, 80),
        limit: Number.isFinite(requestedLimit) ? requestedLimit : 20,
        offset: Number.isFinite(requestedOffset) ? requestedOffset : 0,
      };
      if (scopeQuery === 'inside_school' || scopeQuery === 'outside_school') {
        listOpts.locationScope = scopeQuery;
      }
      if (
        statusQuery === 'pending_review' ||
        statusQuery === 'submitted' ||
        statusQuery === 'approved' ||
        statusQuery === 'rejected'
      ) {
        listOpts.status = statusQuery;
      }

      if (stageKey === 'schoolManager') {
        const school = activeSchoolOrgPath(req);
        if (!school) {
          return res.status(403).json({ ok: false, message: 'مسیر مدرسه مشخص نیست.' });
        }
        listOpts.schoolOrgPathExact = school;
      } else if (stageKey !== 'hqReview') {
        const prefix = expertOrgPathFromRequest(req);
        if (!prefix) {
          return res.status(403).json({ ok: false, message: 'قلمرو سازمانی مشخص نیست.' });
        }
        listOpts.schoolOrgPathPrefix = prefix;
      }

      const page = await listExperienceReview(listOpts);
      // متن تجربه در فهرست نیست. pending/submitted فقط بعد از POST /:id/seen
      // و در GET /:id طبق shouldStaffReceiveExperienceBody برمی‌گردد.
      const items = await attachSchoolTerritoryLabels(
        req,
        await experiencesToDto(page.rows, { includeBody: false }),
      );
      return res.json({
        ok: true,
        data: {
          items,
          total: page.total,
          limit: page.limit,
          offset: page.offset,
          readOnly: true,
        },
      });
    }),
  );

  /**
   * ثبت تجربه روی آخرین محل تأییدشدهٔ هنرجو. محل، نوع، مرکز و مدرسه از سرور؛
   * هیچ شناسه‌ای از بدنه پذیرفته نمی‌شود.
   */
  const createLocationExperience = asyncRoute(async (req: AuthenticatedRequest, res) => {
    if (!isStudentSession(req) || !req.user?.id) {
      return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند تجربه ثبت کند.' });
    }
    const studentUserId = str(req.user.id);
    const policy = await loadWorkplaceExperiencesPolicy();
    const avail = evaluateWorkplaceExperiencesAvailability(policy);
    if (!avail.ok) {
      return res.status(403).json({ ok: false, message: avail.message, code: avail.code });
    }

    const allowedSchoolPaths = await resolveStudentExperienceSchoolPaths(req, studentUserId);
    const eligibility = await evaluateLocationExperienceEligibility({
      studentUserId,
      allowedSchoolPaths,
      policy,
    });
    if (!eligibility.ok) {
      return res.status(403).json({ ok: false, message: eligibility.message, code: eligibility.code });
    }
    const { target } = eligibility;

    const bodyRaw =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const clean = sanitizeExperienceWriteBody(bodyRaw, target.kind);
    if (clean.action === 'SUBMIT' && !clean.body) {
      return res.status(400).json({ ok: false, message: 'متن تجربه الزامی است.' });
    }

    let row;
    try {
      const studentName = await resolveStudentDisplayNameForUser(studentUserId, displayName(req));
      const schoolName = await schoolLabelForPath(req, target.schoolOrgPath);
      const captured = await captureStudentExperienceContext({
        studentUserId,
        studentName,
        schoolOrgPath: target.schoolOrgPath,
        schoolName,
        ratingSubject: target.kind,
        workplaceId: target.workplace?.id ?? null,
        workplaceName: target.workplace?.name ?? null,
      });
      if (captured.locationRegistrationId !== target.locationRegistrationId) {
        return res.status(409).json({
          ok: false,
          message: 'محل کارورزی شما همین حالا تغییر کرد؛ صفحه را تازه کنید و دوباره تلاش کنید.',
          code: 'location_changed',
        });
      }
      row = await insertExperience({
        workplaceId: target.workplace?.id ?? null,
        studentUserId,
        studentName,
        schoolOrgPath: target.schoolOrgPath,
        body: clean.body,
        rating: clean.rating,
        status: clean.status,
        ratingSubject: target.kind,
        locationScope: target.locationScope,
        locationRegistrationId: target.locationRegistrationId,
        operationalClassId: captured.operationalClassId,
        coursePermissionId: captured.coursePermissionId,
        contextSnapshot: {
          ...captured.snapshot,
          ratingSubject: target.kind,
          locationScope: target.locationScope,
        },
      });
    } catch (err) {
      if (isWorkplaceExperienceUniqueViolation(err)) {
        return res.status(409).json({
          ok: false,
          message: LOCATION_EXPERIENCE_MESSAGES.duplicate,
          code: 'duplicate_active',
        });
      }
      throw err;
    }

    return res.status(201).json({
      ok: true,
      data: await experienceToDtoResolved(row),
      ignoredClientPayload: {
        status: clean.ignoredClientStatus,
        bypass: clean.ignoredBypass,
        context: clean.ignoredContext,
        ratingSubject: clean.ignoredRatingSubject,
        workplaceId: bodyRaw.workplaceId ?? bodyRaw.workplace_id,
        locationRegistrationId: bodyRaw.locationRegistrationId ?? bodyRaw.location_registration_id,
      },
    });
  });

  expRouter.post('/', createLocationExperience);
  /** سازگاری با کلاینت قبلی */
  expRouter.post('/course', createLocationExperience);

  expRouter.get(
    '/queue',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const stageKey = resolveReviewStageKey(req);
      if (!stageKey) {
        return res.status(403).json({ ok: false, message: 'نقش شما مجاز به مشاهده صف بررسی نیست.' });
      }
      if (stageKey !== 'schoolManager') {
        return res.status(403).json({
          ok: false,
          message: 'صف بررسی تجربیات فقط برای مدیر هنرستان در دسترس است.',
        });
      }

      const writeModule = centersModuleForReviewStage(stageKey);
      const viewGate = await assertModuleViewAccess(req, writeModule);
      if (!viewGate.ok) {
        return res.status(viewGate.status || 403).json({ ok: false, message: viewGate.message });
      }

      const policy = await loadWorkplaceExperiencesPolicy();
      if (policy.reviewStages.schoolManager?.enabled === false) {
        return res.json({ ok: true, data: { inbox: [], outbox: [], items: [] } });
      }

      const school = activeSchoolOrgPath(req);
      const scope = school ? { schoolOrgPathExact: school } : null;

      if (scope == null) {
        return res.status(403).json({
          ok: false,
          message: 'مسیر مدرسه مشخص نیست.',
        });
      }

      const [inboxRows, outboxRows] = await Promise.all([
        listPendingQueue(scope),
        listDecidedQueue(scope),
      ]);
      const [inbox, outbox] = await Promise.all([
        experiencesToDto(inboxRows, { includeBody: false }),
        experiencesToDto(outboxRows, { includeBody: false }),
      ]);
      // items = inbox برای سازگاری با کلاینت‌های قدیمی
      return res.json({ ok: true, data: { inbox, outbox, items: inbox } });
    }),
  );

  registerWorkplaceExperienceAccessRoutes(expRouter, {
    getExperienceById,
    markWorkplaceExperiencesManagerSeen,
    withdrawOwnExperience,
    loadWorkplaceExperiencesPolicy,
    isStudentSession,
    assertStaffCanViewExperience,
    toStaffDto: async (row, includeBody) => {
      const [dto] = await experiencesToDto([row], { includeBody });
      return dto;
    },
    toStudentDto: async (row, policy) => {
      const [dto] = attachStudentWithdrawFlags(await experiencesToDto([row]), [row], policy);
      return dto;
    },
  });

  expRouter.patch(
    '/:id',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      if (!isStudentSession(req) || !req.user?.id) {
        return res.status(403).json({ ok: false, message: 'فقط هنرجو می‌تواند پیش‌نویس را ویرایش کند.' });
      }
      const id = str(req.params.id);
      if (!isUuid(id)) {
        return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
      }

      const existing = await getExperienceById(id);
      if (!existing || str(existing.student_user_id) !== str(req.user.id)) {
        return res.status(404).json({ ok: false, message: 'تجربه یافت نشد.' });
      }
      if (!canOwnerEditExperience(existing.status)) {
        return res.status(409).json({ ok: false, message: 'فقط پیش‌نویس قابل ویرایش است.' });
      }

      const policy = await loadWorkplaceExperiencesPolicy();
      const avail = evaluateWorkplaceExperiencesAvailability(policy);
      if (!avail.ok) {
        return res.status(403).json({ ok: false, message: avail.message });
      }

      const kind = experienceKindFromRatingSubject(existing.rating_subject);
      const bodyRaw =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const clean = sanitizeExperienceWriteBody(bodyRaw, kind);
      void clean.ignoredContext;
      void clean.ignoredRatingSubject;
      if (clean.action === 'SUBMIT' && !clean.body) {
        return res.status(400).json({ ok: false, message: 'متن تجربه الزامی است.' });
      }

      const transition = assertTransitionAllowed({
        fromStatus: existing.status,
        toStatus: clean.status,
        kind,
      });
      if (!transition.ok) {
        return res.status(409).json({ ok: false, message: transition.message });
      }

      const studentUserId = str(req.user.id);
      const schoolPaths = await resolveStudentExperienceSchoolPaths(req, studentUserId);
      const linkedWorkplace = existing.workplace_id
        ? await getWorkplaceById(existing.workplace_id)
        : null;
      let schoolPath: string;
      if (existing.location_registration_id) {
        const eligibility = await evaluateLocationExperienceEligibility({
          studentUserId,
          allowedSchoolPaths: schoolPaths,
          policy,
          excludeExperienceId: id,
        });
        if (!eligibility.ok) {
          return res.status(403).json({ ok: false, message: eligibility.message });
        }
        if (
          eligibility.target.locationRegistrationId !== existing.location_registration_id ||
          eligibility.target.kind !== kind
        ) {
          return res.status(409).json({
            ok: false,
            message: 'این پیش‌نویس مربوط به محل کارورزی قبلی شماست و دیگر قابل ارسال نیست.',
          });
        }
        schoolPath = eligibility.target.schoolOrgPath;
      } else if (kind === 'workplace' && linkedWorkplace) {
        const eligibility = await evaluateWorkplaceExperienceCreateEligibility({
          studentUserId,
          studentSchoolOrgPaths: schoolPaths,
          workplace: linkedWorkplace,
          policy,
          excludeExperienceId: id,
        });
        if (!eligibility.ok) {
          return res.status(403).json({ ok: false, message: eligibility.message });
        }
        schoolPath = normalizeOrgPath(linkedWorkplace.school_org_path);
      } else {
        return res.status(409).json({ ok: false, message: 'این پیش‌نویس قابل ارسال نیست.' });
      }

      const schoolName = await schoolLabelForPath(req, schoolPath);
      const captured = await captureStudentExperienceContext({
        studentUserId,
        studentName: existing.student_name,
        schoolOrgPath: schoolPath,
        schoolName,
        ratingSubject: kind,
        workplaceId: linkedWorkplace?.id ?? null,
        workplaceName: linkedWorkplace?.name ?? null,
      });

      let updated;
      try {
        updated = await updateDraftExperience({
          id,
          body: clean.body,
          rating: clean.rating,
          status: clean.status,
          locationScope: captured.locationScope,
          locationRegistrationId: captured.locationRegistrationId,
          operationalClassId: captured.operationalClassId,
          coursePermissionId: captured.coursePermissionId,
          contextSnapshot: captured.snapshot,
        });
      } catch (err) {
        if (isWorkplaceExperienceUniqueViolation(err)) {
          return res.status(409).json({
            ok: false,
            message: duplicateExperienceMessage(kind),
            code: 'duplicate_active',
          });
        }
        throw err;
      }
      if (!updated) {
        return res.status(409).json({ ok: false, message: 'به‌روزرسانی ممکن نیست.' });
      }

      return res.json({
        ok: true,
        data: await experienceToDtoResolved(updated),
        ignoredClientPayload: { status: clean.ignoredClientStatus },
      });
    }),
  );

  expRouter.post(
    '/:id/decision',
    asyncRoute(async (req: AuthenticatedRequest, res) => {
      const stageKey = resolveReviewStageKey(req);
      if (!stageKey) {
        return res.status(403).json({ ok: false, message: 'نقش شما مجاز به تصمیم‌گیری نیست.' });
      }

      const writeModule = centersModuleForReviewStage(stageKey);
      const writeGate = await assertModuleWriteAccess(
        req,
        writeModule,
        MODULE_ACCESS_READ_ONLY_MESSAGE_FA,
      );
      if (!writeGate.ok) {
        return res.status(writeGate.status || 403).json({ ok: false, message: writeGate.message });
      }

      const id = str(req.params.id);
      if (!isUuid(id)) {
        return res.status(400).json({ ok: false, message: 'شناسه نامعتبر است.' });
      }

      const bodyRaw =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const decision = resolveReviewDecision(bodyRaw);
      if (!decision) {
        return res.status(400).json({ ok: false, message: 'نوع تصمیم نامعتبر است (APPROVE یا REJECT).' });
      }

      // یادداشت مدیر در محصول نیست — فیلدهای note کلاینت strip می‌شوند
      void bodyRaw.note;
      void bodyRaw.reviewNote;
      void bodyRaw.comment;
      // strip forged status from client
      void bodyRaw.status;

      const policy = await loadWorkplaceExperiencesPolicy();
      const gate = assertWorkplaceExperienceReviewAllowed(policy, stageKey, decision);
      if (!gate.ok) {
        return res.status(gate.status).json({ ok: false, message: gate.message });
      }

      const existing = await getExperienceById(id);
      if (!existing) {
        return res.status(404).json({ ok: false, message: 'تجربه یافت نشد.' });
      }
      const decisionKind = experienceKindFromRatingSubject(existing.rating_subject);
      if (decisionKind === 'course' || str(existing.status).toLowerCase() === 'submitted') {
        return res.status(409).json({
          ok: false,
          message: 'تجربهٔ دوره فقط برای مشاهده است و انتشار روی مرکز ندارد.',
        });
      }
      // تأیید و ردِ در انتظار فقط مدیر؛ کارشناسان فقط حذف از انتشار (REJECT روی approved)
      if (stageKey !== 'schoolManager') {
        const from = str(existing.status).toLowerCase();
        if (decision === 'APPROVE' || from !== 'approved') {
          return res.status(403).json({
            ok: false,
            message: 'برای نقش شما فقط حذف تجربهٔ منتشرشده از نمایش مجاز است.',
          });
        }
      }
      if (!canApplyReviewDecision(existing.status, decision)) {
        const from = str(existing.status).toLowerCase();
        if (decision === 'APPROVE') {
          return res.status(409).json({ ok: false, message: 'این تجربه در صف بررسی نیست.' });
        }
        if (from === 'approved') {
          return res.status(409).json({ ok: false, message: 'این تجربه قبلاً از انتشار حذف شده است.' });
        }
        return res.status(409).json({ ok: false, message: 'این تجربه در صف بررسی نیست.' });
      }

      if (stageKey === 'schoolManager') {
        const school = activeSchoolOrgPath(req);
        if (!school || normalizeOrgPath(existing.school_org_path) !== normalizeOrgPath(school)) {
          return res.status(403).json({ ok: false, message: 'این تجربه در قلمرو مدرسه شما نیست.' });
        }
      } else if (stageKey !== 'hqReview') {
        const prefix = expertOrgPathFromRequest(req);
        const wp = existing.workplace_id ? await getWorkplaceById(existing.workplace_id) : null;
        const inTerritory = Boolean(
          prefix &&
            (wp
              ? workplaceVisibleInScope(wp, { kind: 'territory', orgPathPrefix: prefix })
              : orgPathWithinScope(existing.school_org_path, prefix)),
        );
        if (!inTerritory) {
          return res.status(403).json({ ok: false, message: 'این تجربه در قلمرو شما نیست.' });
        }
      }

      const nextStatus = statusFromReviewDecision(decision);
      const transition = assertTransitionAllowed({
        fromStatus: existing.status,
        toStatus: nextStatus,
        kind: 'workplace',
      });
      if (!transition.ok) {
        return res.status(409).json({ ok: false, message: transition.message });
      }

      const updated = await applyExperienceDecision({
        id,
        status: nextStatus,
        reviewerUserId: str(req.user?.id),
      });
      if (!updated) {
        return res.status(409).json({ ok: false, message: 'ثبت تصمیم ممکن نیست.' });
      }

      return res.json({ ok: true, data: await experienceToDtoResolved(updated) });
    }),
  );

  return expRouter;
}
