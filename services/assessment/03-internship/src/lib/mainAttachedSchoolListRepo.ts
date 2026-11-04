/**
 * لیست مدرسهٔ اصلی/ضمیمه — public.orgv103_main_and_attached_school_list_local
 * روی همان DB کارورزی (pool در src/db/index.ts / INTERNSHIP_DB_*).
 *
 * تشخیص:
 * - UnitCode === MainUnitCode (یا بدون ردیف / Main خالی) → مستقل
 * - UnitCode !== MainUnitCode → ضمیمه؛ کادر از MainUnitCode
 * - IsAttachment = تعداد ضمیمه‌ها (اطلاعاتی؛ برای resolve استفاده نمی‌شود)
 */
import { query } from '../db/index.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type MainAttachedSchoolListRow = {
  unitCode: string;
  unitDesc: string;
  mainUnitCode: string;
  mainUnitDesc: string;
  /** تعداد ضمیمه‌ها — informational */
  isAttachment: string;
};

type DbRow = {
  UnitCode?: string | null;
  MainUnitCode?: string | null;
  UnitDesc?: string | null;
  MainUnitDesc?: string | null;
  IsAttachment?: string | number | null;
  unitcode?: string | null;
  mainunitcode?: string | null;
};

/**
 * یک ردیف با UnitCode = کد مدرسهٔ لاگین.
 * اگر جدول/کوئری خطا بدهد → null (سرویس مستقل فرض می‌کند).
 */
export async function lookupMainAttachedSchoolByUnitCode(
  unitCode: string,
): Promise<MainAttachedSchoolListRow | null> {
  const code = str(unitCode);
  if (!code) return null;

  try {
    const res = await query<DbRow>(
      `SELECT
         trim(both FROM "UnitCode"::text) AS "UnitCode",
         trim(both FROM COALESCE("UnitDesc"::text, '')) AS "UnitDesc",
         trim(both FROM COALESCE("MainUnitCode"::text, '')) AS "MainUnitCode",
         trim(both FROM COALESCE("MainUnitDesc"::text, '')) AS "MainUnitDesc",
         trim(both FROM COALESCE("IsAttachment"::text, '')) AS "IsAttachment"
       FROM public.orgv103_main_and_attached_school_list_local
       WHERE trim(both FROM "UnitCode"::text) = $1
       LIMIT 1`,
      [code],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      unitCode: str(row.UnitCode ?? row.unitcode),
      unitDesc: str(row.UnitDesc),
      mainUnitCode: str(row.MainUnitCode ?? row.mainunitcode),
      mainUnitDesc: str(row.MainUnitDesc),
      isAttachment: str(row.IsAttachment),
    };
  } catch (err) {
    console.warn('[mainAttachedSchoolList] lookup failed; treating as independent', {
      unitCode: code,
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
