import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import {
  listLocationRegistrationEventsResolved,
  LOCATION_EVENT_ACTION_FA,
} from './locationRegistrationEventsRepo.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';
import { buildLocationQrPayload, encodeLocationQrPayload } from './locationVerification.js';
import {
  isInsideSchoolLocation,
  locationApprovalModeFa,
  locationOrgTypeFa,
  resolveLocationManagerName,
  resolveLocationOrgAddressForDisplay,
  resolveWorkplaceLocationScope,
} from './locationApprovalPresentation.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

const STATUS_FA: Record<string, string> = {
  approved: 'تایید شده',
  submitted: 'ارسال شده',
  draft: 'پیش‌نویس',
  returned: 'بازگشت برای اصلاح',
  rejected: 'رد شده',
};

export type LocationApprovalPrintData = {
  registrationId: string;
  approvalCode: string;
  status: string;
  issuedAt: string;
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  courseHours: string;
  orgName: string;
  orgType: string;
  orgTypeFa: string;
  orgAddress: string;
  activityField: string;
  supervisorName: string;
  supervisorRole: string;
  managerName: string;
  managerDecisionAt: string;
  statusFa: string;
  workplaceLocationScope: string;
  approvalModeFa: string;
  qrPayload: string;
  verifyPagePath: string;
  workflowEvents: Array<{
    action: string;
    actionFa: string;
    actorRole: string;
    comment: string;
    createdAt: string;
  }>;
};

export async function buildLocationApprovalPrintData(
  row: LocationRegistrationRow,
  opts?: { schoolLocalId?: string | null; req?: AuthenticatedRequest },
): Promise<LocationApprovalPrintData> {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  const approvalCode =
    fdStr(row, 'approvalCode') ||
    `LOC-${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const supervisorName = [fdStr(row, 'supervisorFirstName'), fdStr(row, 'supervisorLastName')]
    .filter(Boolean)
    .join(' ');
  const events = await listLocationRegistrationEventsResolved(row);
  const schoolLocalId = str(opts?.schoolLocalId) || fdStr(row, 'schoolLocalId');
  const workplaceLocationScope = resolveWorkplaceLocationScope(row);
  const orgAddress = await resolveLocationOrgAddressForDisplay(row, { req: opts?.req });
  const qrPayload = buildLocationQrPayload({
    registrationId: row.id,
    approvalCode,
    schoolLocalId,
  });

  const orgName =
    row.org_name ||
    fdStr(row, 'orgName') ||
    (isInsideSchoolLocation(row) ? row.school : '');
  const managerName = (await resolveLocationManagerName(row)) || '—';

  return {
    registrationId: row.id,
    approvalCode,
    status: row.status,
    issuedAt:
      normalizeInternshipInstant(row.manager_decision_at) ||
      normalizeInternshipInstant((fd as Record<string, unknown>).approvedAt) ||
      normalizeInternshipInstant(row.updated_at) ||
      '',
    studentName: row.student_name,
    nationalId: fdStr(row, 'nationalId') || fdStr(row, 'natCode'),
    school: row.school,
    schoolLocalId,
    statusFa: STATUS_FA[row.status] || row.status,
    province: row.province,
    region: row.region,
    grade: fdStr(row, 'grade'),
    major: fdStr(row, 'major'),
    courseHours: fdStr(row, 'courseHours'),
    orgName,
    orgType: row.org_type || fdStr(row, 'orgType'),
    orgTypeFa: locationOrgTypeFa(row),
    orgAddress,
    activityField: fdStr(row, 'activityField'),
    supervisorName: supervisorName || '—',
    supervisorRole: fdStr(row, 'supervisorRole'),
    managerName,
    managerDecisionAt: normalizeInternshipInstant(row.manager_decision_at) || '',
    workplaceLocationScope,
    approvalModeFa: locationApprovalModeFa(row),
    qrPayload: encodeLocationQrPayload(qrPayload),
    verifyPagePath: '/internship/#/workflows/permit-verify',
    workflowEvents: events.map((e) => ({
      action: e.action,
      actionFa: LOCATION_EVENT_ACTION_FA[e.action] || e.action,
      actorRole: e.actor_role,
      comment: e.comment,
      createdAt: normalizeInternshipInstant(e.created_at) || e.created_at,
    })),
  };
}
