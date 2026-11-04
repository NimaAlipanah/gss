/**
 * ادغام کادر HRM با view عوامل مدرسه.
 * کلید یکتا: کد ملی (۱۰ رقم). اگر همان نفر در HRM باشد، ردیف view جدا ساخته نمی‌شود.
 */
import type { SchoolCadreMember } from './schoolCadreRoster.js';
import type { SchoolPersonnelViewRow } from './schoolPersonnelViewRepo.js';
import {
  mapHrmPositionToCode,
  resolveAdminPositionLabel,
} from './hrmAdministrativePersonnel.js';
import type { SchoolOwnershipSnapshot } from './schoolOrganizationOwnership.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** کلید مقایسهٔ کد ملی — صفر ابتدایی را نگه می‌دارد. */
export function nationalCodeKey(raw: unknown): string {
  const digits = str(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 10) return digits;
  return digits.padStart(10, '0');
}

export type SchoolPersonnelViewSnapshot = {
  personelid: string;
  firstname: string;
  lastname: string;
  roletypeid: string;
  roletitle: string;
  isofficial: string;
  schoolid: string;
  timeyeartypeid: string;
  timedoretypeid: string;
};

export function personnelViewSnapshot(row: SchoolPersonnelViewRow): SchoolPersonnelViewSnapshot {
  return {
    personelid: row.personnelCode,
    firstname: row.firstName,
    lastname: row.lastName,
    roletypeid: row.roleTypeId,
    roletitle: row.roleTitle,
    isofficial: row.isOfficial,
    schoolid: row.schoolId,
    timeyeartypeid: row.academicYear,
    timedoretypeid: row.doreTypeId,
  };
}

export function viewPersonnelId(nationalId: string): string {
  return `view-nid:${nationalCodeKey(nationalId)}`;
}

export function cadreMemberSourceMeta(
  member: Pick<
    SchoolCadreMember,
    | 'hasHrmEblagh'
    | 'employeeId'
    | 'orgPositionCode'
    | 'hrmOrgPositionDesc'
    | 'hrmSignificationHours'
    | 'personnelView'
  >,
  ownership: SchoolOwnershipSnapshot,
): Record<string, unknown> {
  return {
    schoolOwnership: ownership.schoolOwnership,
    organizationTypeId: ownership.organizationTypeId,
    hrm: member.hasHrmEblagh
      ? {
          employeeId: str(member.employeeId),
          orgPositionCode: str(member.orgPositionCode),
          orgPositionDesc: str(member.hrmOrgPositionDesc),
          significationHours: str(member.hrmSignificationHours),
        }
      : null,
    view: member.personnelView,
  };
}

/**
 * ردیف view را به عضو کادر تبدیل می‌کند.
 * طبقه‌بندی آموزشی/اداری همان قواعد سمت HRM است (روی roletitle).
 */
type ClassifyCadre = (input: {
  hrmDesc?: string;
  hrmCode?: string;
  uproBranches: string[];
}) => {
  isEducational: boolean;
  isAdministrative: boolean;
  educationalRole: SchoolCadreMember['educationalRole'];
  kind: SchoolCadreMember['cadreKind'];
};

export function schoolCadreMemberFromPersonnelView(
  row: SchoolPersonnelViewRow,
  schoolOrgPath: string,
  classify: ClassifyCadre,
): SchoolCadreMember | null {
  const nationalId = nationalCodeKey(row.nationalCode);
  const personnelCode = str(row.personnelCode);
  if (!nationalId || nationalId.length < 8 || !personnelCode) return null;

  const roleTitle = str(row.roleTitle);
  const classified = classify({
    hrmDesc: roleTitle,
    hrmCode: str(row.roleTypeId),
    uproBranches: [],
  });
  if (!classified.isEducational && !classified.isAdministrative) return null;

  const educationalRole = classified.educationalRole;
  const positionCode = mapHrmPositionToCode(roleTitle, str(row.roleTypeId));
  let personnelPosition: string;
  let personnelPositionLabel: string;
  if (classified.isEducational && educationalRole && !classified.isAdministrative) {
    personnelPosition = educationalRole === 'workshop_expert' ? 'MASTER_CRAFTSMAN' : 'ART_TEACHER';
    personnelPositionLabel = educationalRole === 'workshop_expert' ? 'استادکار' : 'هنرآموز';
  } else {
    personnelPosition = positionCode || 'ADMINISTRATIVE';
    personnelPositionLabel = resolveAdminPositionLabel({
      positionCode,
      hrmDesc: roleTitle,
    });
  }

  const displayName = `${str(row.firstName)} ${str(row.lastName)}`.trim();

  return {
    personnelId: viewPersonnelId(nationalId),
    displayName: displayName || nationalId,
    nationalId,
    employeeId: personnelCode,
    cadreKind: classified.kind,
    isEducational: classified.isEducational,
    isAdministrative: classified.isAdministrative,
    educationalRole,
    personnelPosition,
    personnelPositionLabel,
    orgPositionCode: str(row.roleTypeId) || null,
    firstName: str(row.firstName),
    lastName: str(row.lastName),
    hrmOrgPositionDesc: roleTitle,
    hrmSignificationHours: null,
    source: 'school_personnel_view',
    hasHrmEblagh: false,
    personnelView: personnelViewSnapshot(row),
    schoolOwnership: 'non_government',
    organizationTypeId: null,
    sourceMeta: {},
    schoolOrgPath,
    major: '',
    majorGroup: '',
    uproBranches: [],
  };
}

/**
 * HRM اولویت دارد. view فقط برای کد ملی‌ای اضافه می‌شود که در همان نوع کادر (اداری/آموزشی) در HRM نیست.
 * اگر باشد، عکس view روی همان عضو HRM می‌نشیند.
 */
export function mergeHrmCadreWithSchoolPersonnelView(
  hrmMembers: SchoolCadreMember[],
  viewRows: SchoolPersonnelViewRow[],
  schoolOrgPath: string,
  classify: ClassifyCadre,
): SchoolCadreMember[] {
  const merged = hrmMembers.map((member) => ({ ...member, personnelView: member.personnelView ?? null }));
  const byNatKind = new Map<string, SchoolCadreMember>();
  for (const member of merged) {
    const nat = nationalCodeKey(member.nationalId);
    if (!nat) continue;
    byNatKind.set(`${nat}::${member.cadreKind}`, member);
  }

  for (const row of viewRows) {
    const draft = schoolCadreMemberFromPersonnelView(row, schoolOrgPath, classify);
    if (!draft) continue;
    const nat = nationalCodeKey(draft.nationalId);
    const existing = byNatKind.get(`${nat}::${draft.cadreKind}`);
    if (existing) {
      existing.personnelView = draft.personnelView;
      if (!str(existing.employeeId) && draft.employeeId) existing.employeeId = draft.employeeId;
      continue;
    }
    byNatKind.set(`${nat}::${draft.cadreKind}`, draft);
    merged.push(draft);
  }

  return merged;
}
