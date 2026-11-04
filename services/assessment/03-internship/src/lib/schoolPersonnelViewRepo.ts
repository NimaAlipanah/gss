/**
 * عوامل مدارس — public.school_personel_data_for_bina
 * روی همان DB کارورزی (مثل orgv103). اگر view نباشد، لیست خالی برمی‌گردد.
 */
import { query } from '../db/index.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type SchoolPersonnelViewRow = {
  nationalCode: string;
  personnelCode: string;
  firstName: string;
  lastName: string;
  academicYear: string;
  doreTypeId: string;
  doreTypeTitle: string;
  roleTypeId: string;
  roleTitle: string;
  schoolId: string;
  schoolTitle: string;
  isOfficial: string;
};

type DbRow = {
  nationalcode?: string | null;
  personelid?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  timeyeartypeid?: string | null;
  timedoretypeid?: string | null;
  timedoretypetitle?: string | null;
  roletypeid?: string | null;
  roletitle?: string | null;
  schoolid?: string | null;
  schooltitle?: string | null;
  isofficial?: string | null;
};

export async function listSchoolPersonnelBySchoolIds(
  schoolIds: string[],
  academicYear: string,
): Promise<SchoolPersonnelViewRow[]> {
  const ids = [...new Set(schoolIds.map((id) => str(id)).filter(Boolean))];
  const year = str(academicYear);
  if (!ids.length || !year) return [];

  try {
    const res = await query<DbRow>(
      `SELECT
         trim(both FROM nationalcode::text) AS nationalcode,
         trim(both FROM COALESCE(personelid::text, '')) AS personelid,
         trim(both FROM COALESCE(firstname::text, '')) AS firstname,
         trim(both FROM COALESCE(lastname::text, '')) AS lastname,
         trim(both FROM COALESCE(timeyeartypeid::text, '')) AS timeyeartypeid,
         trim(both FROM COALESCE(timedoretypeid::text, '')) AS timedoretypeid,
         trim(both FROM COALESCE(timedoretypetitle::text, '')) AS timedoretypetitle,
         trim(both FROM COALESCE(roletypeid::text, '')) AS roletypeid,
         trim(both FROM COALESCE(roletitle::text, '')) AS roletitle,
         trim(both FROM COALESCE(schoolid::text, '')) AS schoolid,
         trim(both FROM COALESCE(schooltitle::text, '')) AS schooltitle,
         trim(both FROM COALESCE(isofficial::text, '')) AS isofficial
       FROM public.school_personel_data_for_bina
       WHERE trim(both FROM schoolid::text) = ANY($1::text[])
         AND trim(both FROM timeyeartypeid::text) = $2`,
      [ids, year],
    );
    return res.rows.map((row) => ({
      nationalCode: str(row.nationalcode),
      personnelCode: str(row.personelid),
      firstName: str(row.firstname),
      lastName: str(row.lastname),
      academicYear: str(row.timeyeartypeid),
      doreTypeId: str(row.timedoretypeid),
      doreTypeTitle: str(row.timedoretypetitle),
      roleTypeId: str(row.roletypeid),
      roleTitle: str(row.roletitle),
      schoolId: str(row.schoolid),
      schoolTitle: str(row.schooltitle),
      isOfficial: str(row.isofficial),
    }));
  } catch (err) {
    console.warn('[schoolPersonnelView] lookup failed; continuing without view rows', {
      schoolIds: ids,
      academicYear: year,
      err: err instanceof Error ? err.message : String(err),
    });
    return [];
  }
}
