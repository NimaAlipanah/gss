/**
 * کادر هنرستان: ابلاغ HRM با کد مدرسه (local_id).
 * مدرسهٔ غیردولتی (sida2.organizationtype_id) علاوه بر HRM از view عوامل هم خوانده می‌شود.
 * تطبیق فقط محل ابلاغ (orgt1_orgunits_code). ضمیمه: عوامل و پرسنل از ضمیمه و اصلی.
 * تفکیک آموزشی (هنرآموز/استادکار) vs اداری روی سمت ابلاغ.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganByLocalId,
  fetchOrganDetailsByPathsMap,
  fetchPersonByNationalCode,
  fetchSchoolCadreProfilesAtOrgan,
  type BaseEntityProfileRow,
} from './baseEntityClient.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  isAdministrativeStaffAssignmentEligible,
  isForbiddenAdminPosition,
  mapHrmPositionToCode,
  resolveAdminPositionLabel,
} from './hrmAdministrativePersonnel.js';
import {
  isSchoolOrgPath,
  normalizeOrgPath,
  orgPathFromRoleNotation,
  profileOrPathMatchesSchool,
  provincePathFromOrgPath,
  regionPathFromOrgPath,
} from './orgPath.js';
import {
  readOrganLocalId,
  readOrganPathKey,
  readOrganRandId,
  resolveCadreSourceFromAttachedListRow,
} from './schoolCadreAnnexResolve.js';
import { lookupMainAttachedSchoolByUnitCode } from './mainAttachedSchoolListRepo.js';
import {
  cadreMemberSourceMeta,
  mergeHrmCadreWithSchoolPersonnelView,
  type SchoolPersonnelViewSnapshot,
} from './schoolCadrePersonnelMerge.js';
import {
  schoolOwnershipFromOrgan,
  type SchoolOwnership,
  type SchoolOwnershipSnapshot,
} from './schoolOrganizationOwnership.js';
import { listSchoolPersonnelBySchoolIds } from './schoolPersonnelViewRepo.js';
import type { LegacyRosterUser } from './schoolRoster.js';
import {
  isInternshipYearMetaStatusActive,
  resolveInternshipAcademicYearKey,
} from './uproProfileMeta.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function activeSchoolOrgPath(req: AuthenticatedRequest): string {
  const fromRole = req.user?.role?.orgPath;
  if (Array.isArray(fromRole) && fromRole[0]) return normalizeOrgPath(fromRole[0]);
  return normalizeOrgPath(orgPathFromRoleNotation(str(req.user?.activeRole)));
}

function pathMatchesSchool(orPath: string | null | undefined, schoolOrgPath: string): boolean {
  const school = normalizeOrgPath(schoolOrgPath);
  const raw = normalizeOrgPath(orPath || '');
  if (!school || !raw) return true;
  return raw === school || raw.endsWith(school) || school.endsWith(raw);
}

/** آیا مسیر ابلاغ HRM با یکی از pathهای مجاز کادر (اصلی و در صورت نیاز ضمیمه) match می‌شود؟ */
function hrmPathMatchesAllowed(
  item: { orPath?: string | null; orMainPath?: string | null },
  allowedPaths: string[],
): boolean {
  const allowed = allowedPaths.map((p) => normalizeOrgPath(p)).filter(Boolean);
  if (!allowed.length) return true;
  const candidates = [item.orPath, item.orMainPath].map((p) => normalizeOrgPath(p || '')).filter(Boolean);
  if (!candidates.length) return true;
  return candidates.some((cand) => allowed.some((school) => pathMatchesSchool(cand, school)));
}

type CadreOrganTarget = {
  /** مسیر لاگین (مدرسهٔ جلسه) — برای فیلد خروجی schoolOrgPath */
  loginOrgPath: string;
  /** rand_id واحد لاگین (ضمیمه) */
  loginOrRandId: string;
  /** organ اصلی کادر (mainunit) — برای ضمیمه؛ برای مستقل = لاگین */
  cadreOrRandId: string;
  cadreOrgPath: string;
  kind: 'independent' | 'annex';
  /** `union` = UPRO از اصلی+لاگین؛ `none` = فقط cadreOrRandId */
  annexCadreMode: AnnexCadreMode;
};

/** حالت merge کادر ضمیمه — برای annex همیشه union. */
export type AnnexCadreMode = 'none' | 'union';

function includesAnnexCadreUpro(target: CadreOrganTarget): boolean {
  return target.kind === 'annex' && target.annexCadreMode === 'union';
}

/** مسیرهای UPRO مجاز — ضمیمه: اصلی + لاگین. */
export function cadreUproAllowedPaths(target: CadreOrganTarget): string[] {
  if (
    includesAnnexCadreUpro(target) &&
    target.cadreOrgPath !== target.loginOrgPath
  ) {
    return [target.cadreOrgPath, target.loginOrgPath];
  }
  return [target.cadreOrgPath];
}

/** organهای UPRO — ضمیمه: اصلی + لاگین. */
export function cadreUproOrganRandIds(target: CadreOrganTarget): string[] {
  if (
    includesAnnexCadreUpro(target) &&
    target.loginOrRandId &&
    target.loginOrRandId !== target.cadreOrRandId
  ) {
    return [target.cadreOrRandId, target.loginOrRandId];
  }
  return [target.cadreOrRandId];
}

/** مسیرهای HRM — همهٔ ضمیمه‌ها (رفتار قبلی): main + login اگر path متفاوت. */
export function cadreHrmAllowedPaths(target: CadreOrganTarget): string[] {
  if (target.kind === 'annex' && target.cadreOrgPath !== target.loginOrgPath) {
    return [target.cadreOrgPath, target.loginOrgPath];
  }
  return [target.cadreOrgPath];
}

function profileMatchesAnyCadrePath(
  orPath: string[] | null | undefined,
  allowedPaths: string[],
): boolean {
  return allowedPaths.some((path) => profileOrPathMatchesSchool(orPath, path));
}

async function fetchCadreProfilesForTarget(
  req: AuthenticatedRequest,
  target: CadreOrganTarget,
): Promise<BaseEntityProfileRow[]> {
  const organIds = cadreUproOrganRandIds(target);
  const batches = await Promise.all(
    organIds.map((id) => fetchSchoolCadreProfilesAtOrgan(req, id)),
  );
  const byPersonBranch = new Map<string, BaseEntityProfileRow>();
  for (const row of batches.flat()) {
    const personId = str(row.prRandId);
    const branch = str(row.branch);
    if (!personId || !branch) continue;
    byPersonBranch.set(`${personId}::${branch}`, row);
  }
  return [...byPersonBranch.values()];
}

/**
 * اگر ضمیمه باشد (UnitCode ≠ MainUnitCode در orgv103)، organ اصلی را با local_id=MainUnitCode پیدا می‌کند.
 */
async function resolveCadreOrganTarget(
  req: AuthenticatedRequest,
  loginOrgPath: string,
  loginOrgan: Record<string, unknown> | undefined,
): Promise<CadreOrganTarget | null> {
  const loginRandId = readOrganRandId(loginOrgan);
  if (!loginRandId) return null;

  const loginLocalId = readOrganLocalId(loginOrgan);
  const listRow = loginLocalId ? await lookupMainAttachedSchoolByUnitCode(loginLocalId) : null;
  const resolved = resolveCadreSourceFromAttachedListRow({
    unitCode: loginLocalId,
    mainUnitCode: listRow?.mainUnitCode,
  });

  if (resolved.kind === 'independent' || !resolved.cadreSourceLocalId) {
    return {
      loginOrgPath,
      loginOrRandId: loginRandId,
      cadreOrRandId: loginRandId,
      cadreOrgPath: loginOrgPath,
      kind: 'independent',
      annexCadreMode: 'none',
    };
  }

  const mainOrgan = await fetchOrganByLocalId(req, resolved.cadreSourceLocalId);
  const mainRandId = readOrganRandId(mainOrgan);
  const mainPath = normalizeOrgPath(readOrganPathKey(mainOrgan));
  if (!mainRandId || !mainPath || !isSchoolOrgPath(mainPath)) {
    console.warn(
      '[schoolCadreRoster] annex MainUnitCode organ not found; falling back to login organ',
      {
        loginOrgPath,
        loginLocalId,
        mainUnitCode: resolved.mainunitId,
      },
    );
    return {
      loginOrgPath,
      loginOrRandId: loginRandId,
      cadreOrRandId: loginRandId,
      cadreOrgPath: loginOrgPath,
      kind: 'annex',
      // اصلی resolve نشد — فقط لاگین؛ union با همان id تکراری نمی‌سازد
      annexCadreMode: 'union',
    };
  }

  return {
    loginOrgPath,
    loginOrRandId: loginRandId,
    cadreOrRandId: mainRandId,
    cadreOrgPath: mainPath,
    kind: 'annex',
    annexCadreMode: 'union',
  };
}

type HrmItem = {
  prRandId?: string | null;
  nationalId?: string | null;
  employeeId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  orgPositionDesc?: string | null;
  orgPositionCode?: string | null;
  orPath?: string | null;
  orMainPath?: string | null;
  isMainOrgUnit?: boolean;
  isAttachment?: boolean;
  significationHours?: string | null;
  orgUnitCode?: string | null;
  orgUnitCodeMain?: string | null;
};

export type SchoolCadreKind = 'administrative' | 'educational';

export type SchoolCadreMember = {
  personnelId: string;
  displayName: string;
  nationalId: string;
  employeeId: string | null;
  /** سازگاری: اگر هر دو نقش باشد educational ترجیح داده می‌شود */
  cadreKind: SchoolCadreKind;
  isEducational: boolean;
  isAdministrative: boolean;
  /** نقش آموزشی برای کلاس‌بندی / تب پرسنل آموزشی */
  educationalRole: 'supervisor' | 'workshop_expert' | null;
  personnelPosition: string;
  personnelPositionLabel: string;
  orgPositionCode: string | null;
  /** نام جدا از ابلاغ HRM یا ویو — حدس از displayName ممنوع */
  firstName: string;
  lastName: string;
  /** orgt3_orgposition_desc از HRM — برای فیلتر لیست اداری */
  hrmOrgPositionDesc: string;
  /** ساعت ابلاغ HRM (`bkft2_significationdetail_hours`) */
  hrmSignificationHours: string | null;
  source: 'hrm_eblagh' | 'upro_cadre' | 'school_personnel_view';
  /** ابلاغ HRM برای همین نفر وجود دارد — جدا از meta تا قابل فیلتر باشد */
  hasHrmEblagh: boolean;
  /** عکس ردیف view در لحظهٔ ساخت کادر؛ برای مدارس دولتی null است */
  personnelView: SchoolPersonnelViewSnapshot | null;
  schoolOwnership: SchoolOwnership;
  organizationTypeId: number | null;
  /** عکس منبع برای ذخیره در meta — سمت سرور ساخته می‌شود */
  sourceMeta: Record<string, unknown>;
  schoolOrgPath: string;
  major: string;
  majorGroup: string;
  uproBranches: string[];
};

/** فقط هنرآموز / استادکار — نه «معلم» عمومی */
const ART_TEACHER_BLOB_RE = /هنرآموز|ART_TEACHER/i;
const MASTER_CRAFTSMAN_BLOB_RE = /استادکار|MASTER_CRAFTSMAN|کارشناس\s*کارگاه|workshop[-_]?expert/i;

const ADMIN_UPRO_BRANCHES = new Set([
  'roles.admin',
  'roles.staff',
  'roles.mvn-amoozesh',
  'roles.mvn-parvaresh',
  'roles.mvn-ejra',
]);

function displayNameFromHrm(item: HrmItem, fallback: string): string {
  const name = `${str(item.firstName)} ${str(item.lastName)}`.trim();
  return name || fallback;
}

function metaField(meta: Record<string, unknown> | null | undefined, key: string): unknown {
  if (!meta || typeof meta !== 'object') return undefined;
  return meta[key];
}

function educationalRoleFromStrictBlob(blob: string): 'supervisor' | 'workshop_expert' | null {
  if (!blob) return null;
  if (MASTER_CRAFTSMAN_BLOB_RE.test(blob)) return 'workshop_expert';
  if (ART_TEACHER_BLOB_RE.test(blob)) return 'supervisor';
  if (isForbiddenAdminPosition(blob)) {
    return /استادکار|MASTER_CRAFTSMAN/i.test(blob) ? 'workshop_expert' : 'supervisor';
  }
  return null;
}

function educationalRoleFromBranches(branches: string[]): 'supervisor' | 'workshop_expert' | null {
  if (branches.some((b) => b === 'apps.internship.roles.workshop-expert')) {
    return 'workshop_expert';
  }
  if (branches.some((b) => b === 'apps.internship.roles.supervisor')) {
    return 'supervisor';
  }
  return null;
}

function hasAdministrativeFootprint(branches: string[], hrmBlob: string, isEducational: boolean): boolean {
  if (!isEducational) return true;
  if (branches.some((b) => ADMIN_UPRO_BRANCHES.has(b))) return true;
  if (hrmBlob && !educationalRoleFromStrictBlob(hrmBlob)) return true;
  return false;
}

function uproPositionHint(branches: string[], meta: Record<string, unknown>): string {
  const fromMeta =
    str(metaField(meta, 'position')) ||
    str(metaField(meta, 'administrativePosition')) ||
    str(metaField(meta, 'personnelPosition'));
  if (fromMeta) return fromMeta;
  if (branches.includes('roles.admin')) return 'مدیر';
  if (branches.includes('roles.mvn-amoozesh')) return 'معاون آموزشی';
  if (branches.includes('roles.mvn-parvaresh')) return 'معاون پرورشی';
  if (branches.includes('roles.mvn-ejra')) return 'معاون اجرایی';
  if (branches.includes('roles.staff')) return 'عامل اداری';
  if (branches.includes('apps.internship.roles.workshop-expert')) return 'استادکار';
  if (branches.includes('apps.internship.roles.supervisor')) return 'هنرآموز';
  if (branches.includes('roles.teacher')) return 'معلم';
  return '';
}

export type SchoolCadreClassification = {
  isEducational: boolean;
  isAdministrative: boolean;
  educationalRole: 'supervisor' | 'workshop_expert' | null;
  /** سازگاری با تست‌ها / مصرف‌کنندگان قدیمی */
  kind: SchoolCadreKind;
};

/**
 * کادر آموزشی/اداری هم مثل هنرجو: فقط meta[سال جاری].status = 1
 * (سال از INTERNSHIP_CURRENT_ACADEMIC_YEAR، پیش‌فرض 1404).
 */
export function isCadreProfileActiveForCurrentYear(
  meta: Record<string, unknown> | null | undefined,
  academicYearKey = resolveInternshipAcademicYearKey(),
): boolean {
  return isInternshipYearMetaStatusActive(meta, academicYearKey);
}

/**
 * آموزشی = فقط هنرآموز/استادکار.
 * اداری = بقیه (از جمله معلم خالی)؛ نقش دوگانه → هر دو true.
 */
export function classifySchoolCadreMember(input: {
  hrmDesc?: string;
  hrmCode?: string;
  uproBranches: string[];
  uproPositionHint?: string;
}): SchoolCadreClassification {
  const hrmBlob = `${str(input.hrmDesc)} ${str(input.hrmCode)}`.trim();
  const branches = input.uproBranches.map((b) => str(b)).filter(Boolean);
  const hint = str(input.uproPositionHint);

  let educationalRole =
    educationalRoleFromStrictBlob(hrmBlob) ||
    educationalRoleFromBranches(branches) ||
    educationalRoleFromStrictBlob(hint);

  const isEducational = educationalRole != null;
  let isAdministrative = hasAdministrativeFootprint(branches, hrmBlob, isEducational);

  // سمت HRM آموزشی (هنرآموز/استادکار/دبیر) هرگز در لیست اداری نیست — حتی با roles.teacher
  if (isForbiddenAdminPosition(str(input.hrmDesc))) {
    isAdministrative = false;
  }

  return {
    isEducational,
    isAdministrative,
    educationalRole,
    kind:
      isEducational && !isAdministrative
        ? 'educational'
        : isEducational
          ? 'educational'
          : 'administrative',
  };
}

export { isAdministrativeStaffAssignmentEligible } from './hrmAdministrativePersonnel.js';

type PersonSeed = {
  personnelId: string;
  branches: string[];
  meta: Record<string, unknown>;
  major: string;
  majorGroup: string;
};

function buildPersonSeeds(profiles: BaseEntityProfileRow[]): PersonSeed[] {
  const byPerson = new Map<string, PersonSeed>();
  for (const profile of profiles) {
    const personnelId = str(profile.prRandId);
    if (!personnelId) continue;
    const branch = str(profile.branch);
    const meta =
      profile.meta && typeof profile.meta === 'object'
        ? (profile.meta as Record<string, unknown>)
        : {};
    const major = str(metaField(meta, 'major') ?? metaField(meta, 'majorTitle'));
    const majorGroup = str(metaField(meta, 'majorGroup') ?? major);
    const prev = byPerson.get(personnelId);
    if (!prev) {
      byPerson.set(personnelId, {
        personnelId,
        branches: branch ? [branch] : [],
        meta,
        major,
        majorGroup,
      });
      continue;
    }
    if (branch && !prev.branches.includes(branch)) prev.branches.push(branch);
    if (!prev.major && major) prev.major = major;
    if (!prev.majorGroup && majorGroup) prev.majorGroup = majorGroup;
    prev.meta = { ...prev.meta, ...meta };
  }
  return [...byPerson.values()];
}

function personnelIdFromHrm(item: HrmItem): string {
  return str(item.prRandId) || (str(item.employeeId) ? `hrm-emp:${str(item.employeeId)}` : '') || (str(item.nationalId) ? `hrm-nid:${str(item.nationalId)}` : '');
}

function schoolCadreMemberFromHrm(hrm: HrmItem, schoolOrgPath: string): SchoolCadreMember | null {
  const personnelId = personnelIdFromHrm(hrm);
  if (!personnelId) return null;

  const hrmOrgPositionDesc = str(hrm.orgPositionDesc);
  const classified = classifySchoolCadreMember({
    hrmDesc: hrmOrgPositionDesc,
    hrmCode: str(hrm.orgPositionCode),
    uproBranches: [],
  });

  const isEducational = classified.isEducational;
  const isAdministrative = classified.isAdministrative;
  if (!isEducational && !isAdministrative) return null;

  const educationalRole = classified.educationalRole;
  const positionCode = mapHrmPositionToCode(str(hrm.orgPositionDesc), str(hrm.orgPositionCode));

  let personnelPosition: string;
  let personnelPositionLabel: string;
  if (isEducational && educationalRole && !isAdministrative) {
    personnelPosition = educationalRole === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER';
    personnelPositionLabel = educationalRole === 'workshop_expert' ? 'استادکار' : 'هنرآموز';
  } else {
    personnelPosition = positionCode || 'ADMINISTRATIVE';
    personnelPositionLabel = resolveAdminPositionLabel({
      positionCode,
      hrmDesc: hrmOrgPositionDesc,
    });
  }

  const nationalId = str(hrm.nationalId);
  const employeeId = str(hrm.employeeId) || null;

  return {
    personnelId,
    displayName: displayNameFromHrm(hrm, personnelId),
    nationalId,
    employeeId,
    cadreKind: classified.kind,
    isEducational,
    isAdministrative,
    educationalRole,
    personnelPosition,
    personnelPositionLabel,
    orgPositionCode: str(hrm.orgPositionCode) || null,
    firstName: str(hrm.firstName),
    lastName: str(hrm.lastName),
    hrmOrgPositionDesc,
    hrmSignificationHours: str(hrm.significationHours) || null,
    source: 'hrm_eblagh',
    hasHrmEblagh: true,
    personnelView: null,
    schoolOwnership: 'government',
    organizationTypeId: null,
    sourceMeta: {},
    schoolOrgPath,
    major: '',
    majorGroup: '',
    uproBranches: [],
  };
}

function stampCadreProvenance(
  members: SchoolCadreMember[],
  ownership: SchoolOwnershipSnapshot,
): SchoolCadreMember[] {
  return members.map((member) => ({
    ...member,
    schoolOwnership: ownership.schoolOwnership,
    organizationTypeId: ownership.organizationTypeId,
    sourceMeta: cadreMemberSourceMeta(member, ownership),
  }));
}

/** نفرهای view-only را در صورت وجود شخص در Base Entity به prRandId وصل می‌کند. */
async function resolveViewPersonnelRandIds(
  req: AuthenticatedRequest,
  members: SchoolCadreMember[],
): Promise<SchoolCadreMember[]> {
  const pending = members.filter(
    (member) => member.source === 'school_personnel_view' && member.personnelId.startsWith('view-nid:'),
  );
  const randByViewId = new Map<string, string>();
  const chunkSize = 8;
  for (let i = 0; i < pending.length; i += chunkSize) {
    const slice = pending.slice(i, i + chunkSize);
    await Promise.all(
      slice.map(async (member) => {
        const person = await fetchPersonByNationalCode(req, member.nationalId);
        const randId = str(person?.randId);
        if (randId) randByViewId.set(member.personnelId, randId);
      }),
    );
  }
  if (!randByViewId.size) return members;
  return members.map((member) => {
    const randId = randByViewId.get(member.personnelId);
    if (!randId) return member;
    return { ...member, personnelId: randId };
  });
}

function dedupeCadrePreferHrm(members: SchoolCadreMember[]): SchoolCadreMember[] {
  const byKey = new Map<string, SchoolCadreMember>();
  for (const member of members) {
    const key = `${member.personnelId}::${member.cadreKind}`;
    const prev = byKey.get(key);
    if (!prev || (member.hasHrmEblagh && !prev.hasHrmEblagh)) byKey.set(key, member);
  }
  return [...byKey.values()];
}

/**
 * کادر کامل هنرستان.
 * دولتی (یا بدون organizationtype_id): فقط ابلاغ HRM، شامل ضمیمه.
 * غیردولتی: HRM و view عوامل، ادغام با کد ملی.
 */
export async function loadSchoolCadreEnriched(
  req: AuthenticatedRequest,
  schoolOrgPathHint?: string,
): Promise<SchoolCadreMember[]> {
  const schoolOrgPath =
    normalizeOrgPath(schoolOrgPathHint || '') || activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) {
    return [];
  }

  const organDetails = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
  const organ = organDetails[schoolOrgPath] || organDetails[normalizeOrgPath(schoolOrgPath)];
  const schoolLocalId = readOrganLocalId(organ);
  if (!schoolLocalId) return [];

  const ownership = schoolOwnershipFromOrgan(organ);

  let items: HrmItem[] = [];
  try {
    const res = await getBaseEntityInternalClient().lookupHrmEblaghMoalemNemone({
      orgUnitCode: schoolLocalId,
      includeMainSchool: true,
    });
    items = (res.items || []) as HrmItem[];
  } catch (err) {
    console.warn('[schoolCadreRoster] HRM school-code lookup failed', err);
    if (ownership.schoolOwnership !== 'non_government') return [];
  }

  const byKey = new Map<string, { member: SchoolCadreMember; prefer: boolean }>();
  for (const hrm of items) {
    const member = schoolCadreMemberFromHrm(hrm, schoolOrgPath);
    if (!member) continue;
    const key = `${member.personnelId}::${member.cadreKind}`;
    const prefer = Boolean(hrm.isMainOrgUnit) || !hrm.isAttachment;
    const prev = byKey.get(key);
    if (!prev || (prefer && !prev.prefer)) {
      byKey.set(key, { member, prefer });
    }
  }

  let members = [...byKey.values()].map((row) => row.member);
  if (ownership.schoolOwnership === 'non_government') {
    const schoolIds = [schoolLocalId];
    const listRow = await lookupMainAttachedSchoolByUnitCode(schoolLocalId);
    const mainUnitCode = str(listRow?.mainUnitCode);
    if (mainUnitCode && mainUnitCode !== schoolLocalId) schoolIds.push(mainUnitCode);
    const viewRows = await listSchoolPersonnelBySchoolIds(
      schoolIds,
      resolveInternshipAcademicYearKey(),
    );
    members = mergeHrmCadreWithSchoolPersonnelView(
      members,
      viewRows,
      schoolOrgPath,
      classifySchoolCadreMember,
    );
    members = await resolveViewPersonnelRandIds(req, members);
    members = dedupeCadrePreferHrm(members);
  }

  return stampCadreProvenance(members, ownership);
}

function adminEligibleRow(row: SchoolCadreMember): boolean {
  return isAdministrativeStaffAssignmentEligible({
    isAdministrative: row.isAdministrative,
    hrmOrgPositionDesc: row.hrmOrgPositionDesc,
    hrmSignificationHours: row.hrmSignificationHours,
    employeeId: row.employeeId,
    nationalId: row.nationalId,
    source: row.source,
  });
}

/** یک ردیف به‌ازای هر personnelId — جلوگیری از تکرار تصادفی در پاسخ API */
function dedupeCadreByPersonnelId<T extends { personnelId?: string; id?: string }>(
  rows: T[],
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const id = str(row.personnelId ?? row.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(row);
  }
  return out;
}

export async function listAdministrativeCadreForApi(
  req: AuthenticatedRequest,
  schoolOrgPathHint?: string,
): Promise<Array<Record<string, unknown>>> {
  const cadre = await loadSchoolCadreEnriched(req, schoolOrgPathHint);
  return dedupeCadreByPersonnelId(
    cadre
      .filter((row) => adminEligibleRow(row))
      .map((row) => ({
        personnelId: row.personnelId,
        id: row.personnelId,
        displayName: row.displayName,
        fullName: row.displayName,
        nationalId: row.nationalId,
        employeeId: row.employeeId,
        personnelPosition: row.personnelPosition,
        personnelPositionLabel: row.personnelPositionLabel,
        orgPositionCode: row.orgPositionCode,
        hrmSignificationHours: row.hrmSignificationHours,
        source: row.source,
        hasHrmEblagh: row.hasHrmEblagh,
        schoolOwnership: row.schoolOwnership,
        organizationTypeId: row.organizationTypeId,
        sourceMeta: row.sourceMeta,
        workflowRole: 'ADMINISTRATIVE_AGENT',
        selectable: true,
      })),
  );
}

/** روستر آموزشی برای کلاس‌بندی / تب پرسنل آموزشی (شکل LegacyRosterUser) */
export async function listEducationalCadreAsRoster(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return [];

  const cadre = await loadSchoolCadreEnriched(req, schoolOrgPath);
  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';

  return dedupeCadreByPersonnelId(
    cadre
      .filter((row) => row.isEducational && row.educationalRole)
      .map((row) => ({
        id: row.personnelId,
        personnelId: row.personnelId,
        role: row.educationalRole,
        name: row.displayName,
        nationalId: row.nationalId,
        natCode: row.nationalId,
        school: '',
        province: '',
        region: '',
        path: schoolOrgPath,
        provincePath,
        regionPath,
        major: row.major,
        majorGroup: row.majorGroup,
        personnelPosition:
          row.educationalRole === 'workshop_expert' ? 'استادکار' : 'هنرآموز',
        sourceRole:
          row.educationalRole === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER',
        employeeId: row.employeeId,
        orgPositionCode: row.orgPositionCode,
        source: row.source,
        hasHrmEblagh: row.hasHrmEblagh,
        hrmBacked: row.hasHrmEblagh,
        firstName: str(row.firstName) || str(row.personnelView?.firstname),
        lastName: str(row.lastName) || str(row.personnelView?.lastname),
      })),
  );
}

/** روستر اداری سبک برای gateهای بدون HRM سنگین */
export async function listAdministrativeCadreAsRoster(
  req: AuthenticatedRequest,
): Promise<LegacyRosterUser[]> {
  const schoolOrgPath = activeSchoolOrgPath(req);
  if (!schoolOrgPath || !isSchoolOrgPath(schoolOrgPath)) return [];

  const cadre = await loadSchoolCadreEnriched(req, schoolOrgPath);
  const provincePath = provincePathFromOrgPath(schoolOrgPath) || '';
  const regionPath = regionPathFromOrgPath(schoolOrgPath) || '';

  return dedupeCadreByPersonnelId(
    cadre
      .filter((row) => adminEligibleRow(row))
      .map((row) => ({
        id: row.personnelId,
        personnelId: row.personnelId,
        role: 'manager',
        name: row.displayName,
        nationalId: row.nationalId,
        natCode: row.nationalId,
        personnelCode: row.nationalId || row.personnelId,
        school: '',
        province: '',
        region: '',
        path: schoolOrgPath,
        provincePath,
        regionPath,
        administrativePosition: row.personnelPositionLabel,
        personnelPosition: row.personnelPosition,
      })),
  );
}
