import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';
import { normalizeInternshipInstant } from './internshipTehranTime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

const ORG_TYPE_FA: Record<string, string> = {
  governmental: 'دولتی',
  private: 'خصوصی',
  public: 'دولتی',
};

export type LocationWorkflowSummary = {
  studentName: string;
  nationalId: string;
  school: string;
  schoolLocalId: string;
  province: string;
  region: string;
  grade: string;
  major: string;
  orgName: string;
  orgType: string;
  orgTypeFa: string;
  activityField: string;
  assignedByManager: boolean;
  approvalCode: string;
  trackingCode: string;
  createdAt: string | null;
  updatedAt: string | null;
  managerDecisionAt: string | null;
};

export function buildLocationWorkflowSummary(row: LocationRegistrationRow): LocationWorkflowSummary {
  const orgType = row.org_type || fdStr(row, 'orgType');
  const approvalCode =
    fdStr(row, 'approvalCode') ||
    str(row.tracking_code) ||
    `LOC-${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

  return {
    studentName: row.student_name,
    nationalId: fdStr(row, 'nationalId') || fdStr(row, 'natCode'),
    school: row.school,
    schoolLocalId: fdStr(row, 'schoolLocalId'),
    province: row.province,
    region: row.region,
    grade: fdStr(row, 'grade'),
    major: fdStr(row, 'major'),
    orgName: row.org_name || fdStr(row, 'orgName'),
    orgType,
    orgTypeFa: ORG_TYPE_FA[orgType] || orgType || '—',
    activityField: fdStr(row, 'activityField'),
    assignedByManager: Boolean(row.assigned_by_manager),
    approvalCode,
    trackingCode: approvalCode,
    createdAt: normalizeInternshipInstant(row.created_at),
    updatedAt: normalizeInternshipInstant(row.updated_at),
    managerDecisionAt: normalizeInternshipInstant(row.manager_decision_at),
  };
}
