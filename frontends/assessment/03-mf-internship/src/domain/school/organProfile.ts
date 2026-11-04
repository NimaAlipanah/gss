/**
 * پروفایل هویتی مدرسه از رکورد organ بیس‌انتیتی (entity.ir_organs).
 *
 * ورودی، همان شیء `organization` است که `api/baseEntity.lookupSchoolOrganizationByPath`
 * برمی‌گرداند — یعنی رکورد کامل organ از `GET /organs/details-by-paths` به‌علاوهٔ نام
 * استان/منطقه. اینجا فقط normalize می‌شود؛ هیچ fetchی انجام نمی‌گیرد.
 *
 * ترتیب fallback فیلدها عمداً همان چیزی است که سرویس‌ها استفاده می‌کنند:
 *  - آدرس/تلفن: `sida2` → `sida` (PascalCase قدیمی) → `hrm` → `meta`
 *    (منبع: services/assessment/03-internship/src/lib/schoolWorkplaceSnapshot.ts)
 *  - کدهای سیدا: فقط ستون `sida2`
 *    (منبع: services/assessment/02-student-pre-registration/src/lib/schoolOrganSida2Profile.ts)
 */

export type SchoolOrganProfile = {
  orgPath: string;
  schoolName: string;
  schoolCode: string;
  provinceName: string;
  regionName: string;
  isActive: boolean;
  statusLabel: string;
  stageTypeId: number | null;
  stageTypeLabel: string;
  isVocational: boolean;
  organizationTypeId: number | null;
  organizationTypeLabel: string;
  schoolModelTypeId: number | null;
  schoolModelTypeLabel: string;
  genderTypeId: number | null;
  genderTypeLabel: string;
  address: string;
  phone: string;
  principalName: string;
};

/**
 * مقطع مدرسه در ستون `sida2.stagetype_id` (مدرسه، نه دانش‌آموز).
 *
 * منبع اصلی: `labelMaps.schoolStage` در اسپک پیش‌ثبت‌نام +
 * `preregSchoolCycle.ts` (۳ ابتدایی، ۵ متوسطه اول، ۱۱–۱۵ متوسطه دوم).
 * ۳۷ از فیلتر هنرستان بیس‌انتیتی (`vocationalSchool.ts`).
 * دیکشنری `stagetype` دانش‌آموز (meduSida) را اینجا استفاده نکن — معانی فرق دارند.
 */
export const SCHOOL_STAGE_TYPE_TITLES_FA: Record<number, string> = {
  1: 'پیش‌دبستان',
  3: 'ابتدایی',
  4: 'راهنمایی (دوره اول)',
  5: 'متوسطه اول',
  6: 'متوسطه سالی واحدی',
  11: 'متوسطه دوم (نظری)',
  12: 'متوسطه دوم (فنی و حرفه‌ای)',
  13: 'متوسطه دوم (فنی و حرفه‌ای)',
  14: 'متوسطه دوم (فنی و حرفه‌ای)',
  15: 'متوسطه دوم (کار و دانش)',
  26: 'پیش‌دانشگاهی',
  30: 'آمادگی',
  31: 'استثنایی ابتدایی',
  37: 'هنرستان',
};

/** هنرستان — همان مجموعه‌ای که کارورزی/برون‌سپاری بر مبنای آن فیلتر می‌کند. */
export const VOCATIONAL_STAGE_TYPE_IDS = [12, 15, 37];

/** `sida2.gendertype_id` — منبع: services/assessment/03-internship/src/lib/schoolOrganGender.ts */
export const SCHOOL_GENDER_TYPE_TITLES_FA: Record<number, string> = {
  1: 'پسرانه',
  2: 'دخترانه',
  3: 'مختلط',
};

/** `sida2.schoolmodeltype_id` — منبع: .../lib/sidaSchoolModelType.ts */
export const SCHOOL_MODEL_TYPE_TITLES_FA: Record<number, string> = {
  2: 'عادی',
  3: 'استثنایی',
};

/**
 * `sida2.organizationtype_id` — دیکشنری سیدا.
 * منبع: services/assessment/02-student-pre-registration/src/lib/schoolOrganizationType.ts
 */
export const SCHOOL_ORGANIZATION_TYPE_TITLES_FA: Record<number, string> = {
  0: 'نامشخص',
  1: 'عادی دولتی',
  2: 'نمونه دولتی',
  3: 'نمونه مردمی',
  4: 'غیر دولتی',
  5: 'ایثارگران',
  6: 'شاهد',
  7: 'عشایری دولتی',
  8: 'شبانه روزی',
  9: 'سایر',
  10: 'استعدادهای درخشان',
  11: 'نهضت سواد آموزی',
  12: 'بزرگسالان',
  13: 'مشارکت مردمی',
  14: 'عشایری غیردولتی',
  15: 'وابسته غیر دولتی نوع اول',
  16: 'جوار',
  17: 'مجتمع آموزشی تطبیقی بین‌الملل',
  18: 'مدرسه بین‌المللی غیر دولتی',
  19: 'وابسته دولتی',
  20: 'غیر دولتی حمایتی',
  21: 'طرح پراکنده شاهد',
  22: 'آموزش از راه دور دولتی',
  23: 'آموزش از راه دور غیر دولتی',
  24: 'هیئت امنایی',
  25: 'غیر دولتی خیریه',
  26: 'غیر دولتی عام‌المنفعه',
  27: 'مدرسه بین‌المللی دولتی',
  28: 'تربیت معلم آموزش دو ساله',
  29: 'تربیت معلم آموزش چهارساله',
  30: 'دانشگاه شهید رجایی',
  31: 'دانشگاه فرهنگیان',
  63: 'مجتمع آموزشی و پرورشی',
};

const EMPTY_LABEL = '—';

function str(value: unknown): string {
  return String(value ?? '').trim();
}

function firstStr(...values: unknown[]): string {
  for (const value of values) {
    const s = str(value);
    if (s) return s;
  }
  return '';
}

function asNum(value: unknown): number | null {
  const s = str(value);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      /* ignore */
    }
  }
  return {};
}

/** برچسب کد از دیکشنری؛ کد ناشناخته → «کد N» (نه برچسب حدسی). */
export function labelFromDictionary(
  dictionary: Record<number, string>,
  id: number | null,
): string {
  if (id == null) return EMPTY_LABEL;
  return dictionary[id] ?? `کد ${id}`;
}

export function isVocationalStageTypeId(id: number | null): boolean {
  return id != null && VOCATIONAL_STAGE_TYPE_IDS.includes(id);
}

/**
 * ستون `sida2` — چه مستقیم روی organ باشد چه زیر `metadata.sida2`
 * (شکل دوم را `toOrganApi` در برخی مسیرها تولید می‌کند).
 */
export function readSida2(organ: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!organ) return {};
  const direct = asObject(organ.sida2);
  if (Object.keys(direct).length > 0) return direct;
  const metadata = asObject(organ.metadata ?? organ.meta);
  return asObject(metadata.sida2);
}

export function emptySchoolOrganProfile(orgPath = ''): SchoolOrganProfile {
  return {
    orgPath: str(orgPath),
    schoolName: '',
    schoolCode: '',
    provinceName: '',
    regionName: '',
    isActive: false,
    statusLabel: EMPTY_LABEL,
    stageTypeId: null,
    stageTypeLabel: EMPTY_LABEL,
    isVocational: false,
    organizationTypeId: null,
    organizationTypeLabel: EMPTY_LABEL,
    schoolModelTypeId: null,
    schoolModelTypeLabel: EMPTY_LABEL,
    genderTypeId: null,
    genderTypeLabel: EMPTY_LABEL,
    address: '',
    phone: '',
    principalName: '',
  };
}

/** رکورد organ → پروفایل هویتی آمادهٔ نمایش. */
export function schoolOrganProfileFromOrganization(
  organization: Record<string, unknown> | null | undefined,
  fallbackPath = '',
): SchoolOrganProfile {
  if (!organization || typeof organization !== 'object') {
    return emptySchoolOrganProfile(fallbackPath);
  }

  const sida2 = readSida2(organization);
  const sida = asObject(organization.sida);
  const hrm = asObject(organization.hrm);
  const metadata = asObject(organization.metadata ?? organization.meta);
  const metaInner = asObject(metadata.meta);
  const contact = asObject(metadata.contact);
  const location = asObject(contact.location);

  const orgPath = firstStr(
    organization.organizationPath,
    organization.schoolPath,
    Array.isArray(organization.path) ? organization.path.join('') : organization.path,
    fallbackPath,
  );

  const stageTypeId = asNum(sida2.stagetype_id);
  const organizationTypeId = asNum(sida2.organizationtype_id);
  const schoolModelTypeId = asNum(sida2.schoolmodeltype_id);
  const genderTypeId = asNum(sida2.gendertype_id);

  // status روی خود رکورد organ است؛ `sida2.isactive` وقتی هست ارجح است.
  const statusId = asNum(sida2.isactive ?? sida2.status ?? organization.status);
  const isActive = statusId === 1;

  return {
    orgPath,
    schoolName: firstStr(organization.name, organization.title, sida2.name, sida2.schoolTitle),
    schoolCode: firstStr(
      organization.schoolCode,
      organization.localId,
      organization.local_id,
      sida2.local_id,
      sida2.schoolId,
      sida2.SchoolId,
    ),
    provinceName: str(organization.provinceName),
    regionName: str(organization.regionName),
    isActive,
    statusLabel: statusId == null ? EMPTY_LABEL : isActive ? 'فعال' : 'غیرفعال',
    stageTypeId,
    stageTypeLabel: labelFromDictionary(SCHOOL_STAGE_TYPE_TITLES_FA, stageTypeId),
    isVocational: isVocationalStageTypeId(stageTypeId),
    organizationTypeId,
    organizationTypeLabel: labelFromDictionary(
      SCHOOL_ORGANIZATION_TYPE_TITLES_FA,
      organizationTypeId,
    ),
    schoolModelTypeId,
    schoolModelTypeLabel: labelFromDictionary(SCHOOL_MODEL_TYPE_TITLES_FA, schoolModelTypeId),
    genderTypeId,
    genderTypeLabel: labelFromDictionary(SCHOOL_GENDER_TYPE_TITLES_FA, genderTypeId),
    address: firstStr(
      sida2.address,
      sida.Address,
      hrm.address,
      location.addressText,
      metaInner.address,
      metadata.address,
    ),
    phone: firstStr(
      sida2.tel,
      sida2.phone,
      sida2.telephone,
      sida2.mobile,
      sida2.managerphone,
      sida.Phone,
      sida.Tel,
      sida.Mobile,
      contact.phone,
      contact.tel,
      hrm.phone,
      metaInner.phone,
    ),
    principalName: firstStr(
      metadata.principalName,
      metadata.managerName,
      metaInner.principalName,
      hrm.principalName,
      hrm.managerName,
      sida2.manager_name,
      sida2.principalName,
      sida2.PrincipalName,
    ),
  };
}
