/**
 * پرسنل اداری — helpers سمت/کد + لیست عوامل از ابلاغ HRM با کد مدرسه.
 */
import type { AuthenticatedRequest } from '../middleware/auth.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const FORBIDDEN_POSITION_PATTERNS = [
  /هنرآموز/,
  /استادکار/,
  /ART_TEACHER/i,
  /MASTER_CRAFTSMAN/i,
  /** ابلاغ «دبیر» / «دبیردرس…» — سمت آموزشی؛ در عوامل اداری مجاز نیست */
  /دبیر/,
];

/** ساعات ابلاغ استاندارد عوامل اداری (غیر انباردار) */
export const STANDARD_ADMIN_SIGNIFICATION_HOURS = [36, 40, 44] as const;

export const WAREHOUSE_KEEPER_POSITION_RE = /انباردار/;

function parseSignificationHoursValue(raw: unknown): number | null {
  const s = str(raw).replace(/[^\d.]/g, '');
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/** ساعت ابلاغ HRM — helper اختیاری؛ دیگر gate ورود به لیست عوامل اداری نیست. */
export function isEligibleAdminSignificationHours(
  significationHours: unknown,
  orgPositionDesc?: string,
): boolean {
  const hours = parseSignificationHoursValue(significationHours);
  if (hours == null) return false;
  const desc = str(orgPositionDesc);
  if (WAREHOUSE_KEEPER_POSITION_RE.test(desc)) {
    return hours >= 24 && hours <= 44;
  }
  return (STANDARD_ADMIN_SIGNIFICATION_HOURS as readonly number[]).includes(hours);
}

/** شناسه‌های ابلاغ HRM برای ورود به لیست عوامل اداری */
export function hasRequiredAdminHrmIdentity(input: {
  employeeId?: string | null;
  nationalId?: string | null;
  orgPositionDesc?: string | null;
}): boolean {
  const employeeId = str(input.employeeId);
  const nationalId = str(input.nationalId);
  const desc = str(input.orgPositionDesc);
  if (!employeeId) return false;
  if (!nationalId || nationalId.length < 8) return false;
  if (!hasResolvableAdminHrmPosition(desc)) return false;
  return true;
}

export type AdministrativeStaffAssignmentEligibleInput = {
  isAdministrative: boolean;
  hrmOrgPositionDesc: string;
  hrmSignificationHours?: string | null;
  employeeId?: string | null;
  nationalId?: string | null;
  source: 'hrm_eblagh' | 'upro_cadre' | 'school_personnel_view';
};

/**
 * لیست قابل تخصیص عوامل اداری — منبع واحد برای HR و تخصیص ساعت.
 * دولتی: ابلاغ HRM با کد مدرسه (اصلی یا ضمیمه + اصلی) + سمت اداری معتبر.
 * غیردولتی: همان ابلاغ، یا ردیف view عوامل مدرسه با کد پرسنلی و سمت اداری.
 * محدودیت ساعت ابلاغ ۳۶/۴۰/۴۴ دیگر برای ورود به لیست اعمال نمی‌شود.
 */
export function isAdministrativeStaffAssignmentEligible(
  input: AdministrativeStaffAssignmentEligibleInput,
): boolean {
  if (!input.isAdministrative) return false;

  const positionDesc = str(input.hrmOrgPositionDesc);
  if (isForbiddenAdminPosition(positionDesc)) return false;

  if (input.source === 'school_personnel_view') {
    return hasRequiredAdminHrmIdentity({
      employeeId: input.employeeId,
      nationalId: input.nationalId,
      orgPositionDesc: positionDesc,
    });
  }

  if (input.source !== 'hrm_eblagh') return false;

  if (!hasRequiredAdminHrmIdentity({
    employeeId: input.employeeId,
    nationalId: input.nationalId,
    orgPositionDesc: positionDesc,
  })) {
    return false;
  }
  return true;
}

/** برچسب فارسی پایدار برای کد سمت (جدا از کد انگلیسی ذخیره‌شونده) */
export const ADMIN_POSITION_CODE_LABELS_FA: Record<string, string> = {
  MANAGER: 'مدیر',
  DEPUTY_TECHNICAL: 'معاون فنی',
  DEPUTY_EDUCATIONAL: 'معاون آموزشی',
  DEPUTY_EXECUTIVE: 'معاون اجرایی',
  DEPUTY: 'معاون',
  DEPARTMENT_HEAD: 'سرپرست',
  JANITOR: 'خدمتگزار',
  ADMINISTRATIVE: 'عامل اداری',
};

export function labelForAdminPositionCode(code: string): string {
  const key = str(code).toUpperCase();
  return ADMIN_POSITION_CODE_LABELS_FA[key] || 'عامل اداری';
}

/** برچسب کاتالوگ، فقط وقتی کد سمت شناخته‌شده باشد. */
export function knownAdminPositionLabel(code: string): string | null {
  const key = str(code).toUpperCase();
  return Object.prototype.hasOwnProperty.call(ADMIN_POSITION_CODE_LABELS_FA, key)
    ? ADMIN_POSITION_CODE_LABELS_FA[key]
    : null;
}

function hasPersianScript(value: string): boolean {
  return /[\u0600-\u06FF]/.test(value);
}

/** سمت HRM معتبر برای لیست عوامل اداری (توضیح فارسی ابلاغ) */
export function hasResolvableAdminHrmPosition(hrmDesc?: string): boolean {
  const desc = str(hrmDesc);
  return Boolean(desc && hasPersianScript(desc));
}

/**
 * سمت فارسی برای نمایش — فقط از توضیح ابلاغ HRM.
 * اگر نباشد: «مشخص نشده».
 */
export function resolveAdminPositionLabel(input: {
  positionCode: string;
  hrmDesc?: string;
  uproPosition?: string;
}): string {
  const desc = str(input.hrmDesc);
  if (desc && hasPersianScript(desc)) return desc;
  return 'مشخص نشده';
}

/** نگاشت متن سمت HRM → کد پایدار برای جدول عوامل اداری */
export function mapHrmPositionToCode(orgPositionDesc: string, orgPositionCode: string): string {
  const desc = str(orgPositionDesc);
  const code = str(orgPositionCode);
  const blob = `${desc} ${code}`;
  if (/مدیر|MANAGER/i.test(blob) && !/معاون|سرپرست/.test(blob)) return 'MANAGER';
  if (/معاون\s*فنی|DEPUTY_TECHNICAL/i.test(blob)) return 'DEPUTY_TECHNICAL';
  if (/معاون\s*آموزشی|DEPUTY_EDUCATIONAL/i.test(blob)) return 'DEPUTY_EDUCATIONAL';
  if (/معاون\s*اجرایی|DEPUTY_EXECUTIVE/i.test(blob)) return 'DEPUTY_EXECUTIVE';
  if (/معاون|DEPUTY/i.test(blob)) return 'DEPUTY';
  if (/سرپرست|DEPARTMENT_HEAD/i.test(blob)) return 'DEPARTMENT_HEAD';
  if (/خدمتگزار|JANITOR/i.test(blob)) return 'JANITOR';
  if (desc) return 'ADMINISTRATIVE';
  return 'ADMINISTRATIVE';
}

export function isForbiddenAdminPosition(label: string): boolean {
  return FORBIDDEN_POSITION_PATTERNS.some((re) => re.test(label));
}

/**
 * لیست قابل انتخاب عوامل اداری برای تخصیص ساعت دوره.
 * ابلاغ HRM با کد مدرسه → فقط اداری.
 */
export async function listAdministrativePersonnelFromHrm(
  req: AuthenticatedRequest,
  schoolOrgPathHint?: string,
): Promise<Array<Record<string, unknown>>> {
  const { listAdministrativeCadreForApi } = await import('./schoolCadreRoster.js');
  const hrm: Array<Record<string, unknown>> = (await listAdministrativeCadreForApi(req, schoolOrgPathHint)).map((row) => ({
    ...row,
    hrmBacked: true,
    managerGrantActive: false,
  }));
  const { listHostedManagerGrantsAsAdminApi } = await import('./managerGrantService.js');
  const grants = await listHostedManagerGrantsAsAdminApi(req);
  const hrmIds = new Set(hrm.map((row) => str(row.personnelId || row.id)).filter(Boolean));
  return [...hrm, ...grants.filter((row) => !hrmIds.has(str(row.personnelId || row.id)))];
}
