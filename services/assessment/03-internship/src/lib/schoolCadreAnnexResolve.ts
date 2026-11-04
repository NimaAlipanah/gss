/**
 * Resolve organ منبع کادر برای مدارس ضمیمه.
 *
 * منبع حقیقت (جدول):
 *   public.orgv103_main_and_attached_school_list_local
 *   UnitCode / MainUnitCode / IsAttachment(=تعداد ضمیمه، informational)
 *
 * قاعده:
 * - UnitCode === MainUnitCode (یا بدون ردیف / Main خالی) → مستقل → کادر از همین organ
 * - UnitCode !== MainUnitCode → ضمیمه → کادر از organ با local_id = MainUnitCode
 *
 * organ.hrm.mainunit_id دیگر برای resolve کادر استفاده نمی‌شود (legacy helper نگه داشته شده).
 */

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type CadreSchoolKind = 'independent' | 'annex';

export type CadreSourceResolveInput = {
  loginLocalId: string;
  /** MainUnitCode از جدول لیست اصلی/ضمیمه (یا legacy mainunit_id) */
  mainunitId?: string | null;
};

export type CadreSourceResolveResult = {
  kind: CadreSchoolKind;
  /** local_id واحدی که UPRO/HRM کادر از آن خوانده می‌شود */
  cadreSourceLocalId: string;
  loginLocalId: string;
  mainunitId: string;
};

/** خواندن mainunit_id از organ.hrm (JSONB) — legacy / تست. */
export function readOrganHrmMainunitId(organ: Record<string, unknown> | null | undefined): string {
  if (!organ || typeof organ !== 'object') return '';
  const hrm =
    organ.hrm && typeof organ.hrm === 'object'
      ? (organ.hrm as Record<string, unknown>)
      : organ.metadata &&
          typeof organ.metadata === 'object' &&
          (organ.metadata as Record<string, unknown>).hrm &&
          typeof (organ.metadata as Record<string, unknown>).hrm === 'object'
        ? ((organ.metadata as Record<string, unknown>).hrm as Record<string, unknown>)
        : null;
  if (!hrm) return '';
  return str(hrm.mainunit_id ?? hrm.mainUnitId ?? hrm.main_unit_id);
}

export function readOrganLocalId(organ: Record<string, unknown> | null | undefined): string {
  if (!organ || typeof organ !== 'object') return '';
  return str(organ.localId ?? organ.local_id);
}

export function readOrganRandId(organ: Record<string, unknown> | null | undefined): string {
  if (!organ || typeof organ !== 'object') return '';
  return str(organ.randId ?? organ.rand_id);
}

/** path[1] یا string path از پاسخ organ API */
export function readOrganPathKey(organ: Record<string, unknown> | null | undefined): string {
  if (!organ || typeof organ !== 'object') return '';
  const path = organ.path;
  if (Array.isArray(path) && path.length > 0) return str(path[0]);
  return str(path);
}

/**
 * اگر UnitCode (loginLocalId) با MainUnitCode یکی باشد (یا Main خالی) → مستقل.
 * در غیر این صورت ضمیمه و منبع کادر = MainUnitCode.
 */
export function resolveCadreSourceLocalId(input: CadreSourceResolveInput): CadreSourceResolveResult {
  const loginLocalId = str(input.loginLocalId);
  const mainunitId = str(input.mainunitId);
  if (!loginLocalId) {
    return {
      kind: 'independent',
      cadreSourceLocalId: '',
      loginLocalId: '',
      mainunitId,
    };
  }
  if (!mainunitId || mainunitId === loginLocalId) {
    return {
      kind: 'independent',
      cadreSourceLocalId: loginLocalId,
      loginLocalId,
      mainunitId,
    };
  }
  return {
    kind: 'annex',
    cadreSourceLocalId: mainunitId,
    loginLocalId,
    mainunitId,
  };
}

/** alias واضح برای ردیف جدول لیست اصلی/ضمیمه */
export function resolveCadreSourceFromAttachedListRow(input: {
  unitCode: string;
  mainUnitCode?: string | null;
}): CadreSourceResolveResult {
  return resolveCadreSourceLocalId({
    loginLocalId: input.unitCode,
    mainunitId: input.mainUnitCode,
  });
}
