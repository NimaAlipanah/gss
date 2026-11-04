import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  fetchOrganDetailsByPathsMap,
  fetchOrganNamesByPathsMap,
  fetchPersonByNationalCode,
} from './baseEntityClient.js';
import { findInsideSchoolPermitForMajor } from './classClassificationRepo.js';
import { getBaseEntityInternalClient } from './baseEntityInternalClient.js';
import {
  activeSchoolOrgPath,
  listAdministrativePersonnel,
  listEducationalPersonnel,
  listWorkshopExpertPersonnel,
} from './schoolRoster.js';

import { normalizeNationalIdDigits } from './nationalIdDigits.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export { normalizeNationalIdDigits };

export type SupervisorInquiryStatus =
  | 'found_in_school'
  | 'found_in_base_entity'
  | 'not_found';

export type SupervisorInquiryOutcome = 'has_role' | 'found_no_role' | 'not_found';

export type SupervisorInquiryResult = {
  status: SupervisorInquiryStatus;
  inquiryOutcome: SupervisorInquiryOutcome;
  hasWorkshopExpertRole: boolean;
  nationalId: string;
  personId?: string;
  fullName?: string;
  school?: string;
  roleLabel?: string;
  message: string;
  canImport: boolean;
};

function rosterMatchByNationalId(
  rows: Array<Record<string, unknown>>,
  nationalId: string,
  schoolName: string,
): Record<string, unknown> | null {
  return (
    rows.find((row) => normalizeNationalIdDigits(row.nationalId || row.natCode) === nationalId) ??
    null
  );
}

export async function inquireSupervisorNationalId(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
): Promise<SupervisorInquiryResult> {
  const nationalId = normalizeNationalIdDigits(nationalIdInput);
  if (!/^\d{10}$/.test(nationalId)) {
    throw new Error('کد ملی سرپرست کارگاه باید ۱۰ رقم باشد.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  const organNames = await fetchOrganNamesByPathsMap(req, [schoolOrgPath]);
  const schoolName = str(organNames[schoolOrgPath]);

  const workshopExperts = await listWorkshopExpertPersonnel(req);
  const asWorkshopExpert = workshopExperts.find(
    (row) => normalizeNationalIdDigits(row.nationalId || row.natCode) === nationalId,
  );
  if (asWorkshopExpert) {
    return {
      status: 'found_in_school',
      inquiryOutcome: 'has_role',
      hasWorkshopExpertRole: true,
      nationalId,
      personId: str(asWorkshopExpert.id),
      fullName: str(asWorkshopExpert.name),
      school: str(asWorkshopExpert.school) || schoolName,
      roleLabel: 'سرپرست کارگاه',
      message: 'نقش دارد — سرپرست کارگاه در سامانه این هنرستان ثبت شده است.',
      canImport: false,
    };
  }

  const [educational, administrative] = await Promise.all([
    listEducationalPersonnel(req),
    listAdministrativePersonnel(req),
  ]);
  const allStaff = [...educational, ...administrative] as Array<Record<string, unknown>>;
  const inSchool = rosterMatchByNationalId(allStaff, nationalId, schoolName);

  const bePerson = await fetchPersonByNationalCode(req, nationalId);
  if (bePerson || inSchool) {
    return {
      status: inSchool ? 'found_in_school' : 'found_in_base_entity',
      inquiryOutcome: 'found_no_role',
      hasWorkshopExpertRole: false,
      nationalId,
      personId: str(bePerson?.randId || inSchool?.id),
      fullName: str(bePerson?.displayName || inSchool?.name),
      school: str(inSchool?.school) || schoolName,
      roleLabel: inSchool
        ? str(inSchool.personnelPosition || inSchool.administrativePosition || inSchool.role)
        : '',
      message: 'کاربر یافت شد ولی نقش سرپرست کارگاه ندارد.',
      canImport: true,
    };
  }

  return {
    status: 'not_found',
    inquiryOutcome: 'not_found',
    hasWorkshopExpertRole: false,
    nationalId,
    message: 'کاربری با این کد ملی در سامانه یافت نشد.',
    canImport: false,
  };
}

export async function importSupervisorToSchool(
  req: AuthenticatedRequest,
  nationalIdInput: unknown,
  options?: { major?: string; position?: string },
): Promise<SupervisorInquiryResult> {
  const inquiry = await inquireSupervisorNationalId(req, nationalIdInput);
  if (inquiry.inquiryOutcome === 'has_role' || inquiry.hasWorkshopExpertRole) return inquiry;
  if (inquiry.inquiryOutcome === 'not_found' || !inquiry.personId) {
    throw new Error(inquiry.message || 'شخص برای افزودن به سامانه یافت نشد.');
  }

  const schoolOrgPath = activeSchoolOrgPath(req);
  const organMap = await fetchOrganDetailsByPathsMap(req, [schoolOrgPath]);
  const organ = organMap[schoolOrgPath] || {};
  const orRandId = str(organ.randId ?? organ.rand_id);
  if (!orRandId) {
    throw new Error('شناسه واحد سازمانی مدرسه یافت نشد.');
  }

  const year = str(process.env.INTERNSHIP_CURRENT_ACADEMIC_YEAR || '1404') || '1404';
  const major = str(options?.major);
  const position = str(options?.position) || 'سرپرست کارگاه';
  const meta: Record<string, unknown> = {
    [year]: {
      position,
      ...(major ? { major, majorTitle: major } : {}),
    },
  };

  await getBaseEntityInternalClient().createPersonOrganProfile({
    pr_rand_id: inquiry.personId,
    or_rand_id: orRandId,
    branch: 'apps.internship.roles.workshop-expert',
    or_path: [schoolOrgPath],
    meta,
  });

  return inquireSupervisorNationalId(req, inquiry.nationalId);
}

export async function verifySupervisorReadyForApproval(
  req: AuthenticatedRequest,
  supervisorNationalId: unknown,
): Promise<{ ok: boolean; message: string }> {
  const nationalId = normalizeNationalIdDigits(supervisorNationalId);
  if (!nationalId) {
    return { ok: true, message: '' };
  }
  if (!/^\d{10}$/.test(nationalId)) {
    return { ok: false, message: 'کد ملی سرپرست کارگاه نامعتبر است.' };
  }
  const inquiry = await inquireSupervisorNationalId(req, nationalId);
  if (inquiry.inquiryOutcome === 'has_role' || inquiry.hasWorkshopExpertRole) {
    return { ok: true, message: '' };
  }
  if (inquiry.inquiryOutcome === 'found_no_role') {
    return {
      ok: false,
      message: 'کاربر یافت شد ولی نقش سرپرست کارگاه ندارد — ابتدا نقش را اختصاص دهید.',
    };
  }
  return {
    ok: false,
    message: inquiry.message || 'سرپرست کارگاه با این کد ملی در سامانه یافت نشد.',
  };
}

export function supervisorInquirySnapshotFromResult(
  result: SupervisorInquiryResult,
): Record<string, unknown> {
  return {
    status: result.status,
    inquiryOutcome: result.inquiryOutcome,
    hasWorkshopExpertRole: result.hasWorkshopExpertRole,
    nationalId: result.nationalId,
    personId: result.personId,
    fullName: result.fullName,
    school: result.school,
    roleLabel: result.roleLabel,
    message: result.message,
    verifiedBy: 'server_inquiry',
  };
}

export type SupervisorApprovalMetadata = {
  supervisorInquiryAt: string;
  supervisorInquiryOutcome: string;
  workshopExpertPersonnelId?: string;
  supervisorInquirySnapshot: Record<string, unknown>;
};

/** متادیتای inquiry فقط از سرور — نه از body کلاینت */
export async function resolveSupervisorApprovalMetadata(
  req: AuthenticatedRequest,
  formData: Record<string, unknown>,
): Promise<
  | { ok: true; metadata?: SupervisorApprovalMetadata }
  | { ok: false; message: string }
> {
  const nationalId = normalizeNationalIdDigits(formData.supervisorNationalId);
  if (!nationalId) {
    return { ok: true };
  }

  const verify = await verifySupervisorReadyForApproval(req, nationalId);
  if (!verify.ok) {
    return { ok: false, message: verify.message };
  }

  const inquiry = await inquireSupervisorNationalId(req, nationalId);
  return {
    ok: true,
    metadata: {
      supervisorInquiryAt: new Date().toISOString(),
      supervisorInquiryOutcome: inquiry.inquiryOutcome,
      workshopExpertPersonnelId: inquiry.personId,
      supervisorInquirySnapshot: supervisorInquirySnapshotFromResult(inquiry),
    },
  };
}
