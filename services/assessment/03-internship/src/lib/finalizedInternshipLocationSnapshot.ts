/**
 * snapshot نهایی محل کارورزی — هم‌تراز student_pre_registration.finalized_registration_targets
 */
import { query } from '../db/index.js';
import type { LocationFinalizationChannel } from './locationFlowKeys.js';
import { findById, type LocationRegistrationRow } from './locationRegistrationsRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function fdStr(row: LocationRegistrationRow, key: string): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? row.form_data : {};
  return str((fd as Record<string, unknown>)[key]);
}

function pickLocationScope(row: LocationRegistrationRow): string {
  const fd = row.form_data && typeof row.form_data === 'object' ? (row.form_data as Record<string, unknown>) : {};
  const scope = str(fd.workplaceLocationScope);
  if (scope) return scope;
  if (str(fd.placementMode) === 'inside_school_classify') return 'inside_school';
  return 'outside_school';
}

function pickAcademicYear(row: LocationRegistrationRow): string {
  const fromEnv = str(process.env.INTERNSHIP_ACADEMIC_YEAR || '');
  if (fromEnv) return fromEnv;
  return fdStr(row, 'academicYear') || String(new Date().getFullYear() - 621);
}

function buildFinalizedLocationMeta(
  row: LocationRegistrationRow,
  channel: LocationFinalizationChannel,
): Record<string, unknown> {
  const fd = row.form_data && typeof row.form_data === 'object' ? { ...(row.form_data as Record<string, unknown>) } : {};
  return {
    schemaVersion: 1,
    channel,
    registrationId: row.id,
    flowInstanceId: row.flow_instance_id ?? null,
    flowKey: row.flow_key ?? null,
    studentUserId: row.student_user_id,
    studentName: row.student_name,
    nationalId: fdStr(row, 'nationalId') || fdStr(row, 'natCode'),
    schoolOrgPath: row.school_org_path,
    school: row.school,
    province: row.province,
    region: row.region,
    major: fdStr(row, 'major'),
    grade: fdStr(row, 'grade'),
    orgName: row.org_name || fdStr(row, 'orgName'),
    orgType: row.org_type || fdStr(row, 'orgType'),
    locationScope: pickLocationScope(row),
    approvalCode: fdStr(row, 'approvalCode') || row.tracking_code,
    managerDecisionBy: row.manager_decision_by,
    managerDecisionAt: row.manager_decision_at,
    assignedByManager: row.assigned_by_manager,
    locationFormData: fd,
    finalizedAt: new Date().toISOString(),
  };
}

export async function recordFinalizedInternshipLocation(
  registrationId: string,
  channel: LocationFinalizationChannel,
): Promise<void> {
  const id = str(registrationId);
  if (!id) return;

  const row = await findById(id);
  if (!row || row.status !== 'approved') return;

  const approvalCode =
    fdStr(row, 'approvalCode') ||
    str(row.tracking_code) ||
    `LOC-${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

  const meta = buildFinalizedLocationMeta(row, channel);

  await query(
    `INSERT INTO internship.finalized_internship_locations (
       registration_id, flow_instance_id, student_user_id, school_org_path,
       academic_year, location_scope, approval_code, channel, meta, finalized_at, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,NOW(),NOW(),NOW())
     ON CONFLICT (registration_id) DO UPDATE SET
       flow_instance_id = COALESCE(EXCLUDED.flow_instance_id, internship.finalized_internship_locations.flow_instance_id),
       student_user_id = EXCLUDED.student_user_id,
       school_org_path = EXCLUDED.school_org_path,
       academic_year = EXCLUDED.academic_year,
       location_scope = EXCLUDED.location_scope,
       approval_code = EXCLUDED.approval_code,
       channel = EXCLUDED.channel,
       meta = EXCLUDED.meta,
       finalized_at = NOW(),
       updated_at = NOW()`,
    [
      row.id,
      row.flow_instance_id ?? null,
      row.student_user_id,
      row.school_org_path,
      pickAcademicYear(row),
      pickLocationScope(row),
      approvalCode,
      channel,
      JSON.stringify(meta),
    ],
  );

  if (!str(row.tracking_code)) {
    await query(
      `UPDATE internship.location_registrations SET tracking_code = $2, updated_at = NOW() WHERE id = $1`,
      [row.id, approvalCode],
    );
  }
}

export async function deleteFinalizedInternshipLocation(registrationId: string): Promise<void> {
  await query(`DELETE FROM internship.finalized_internship_locations WHERE registration_id = $1`, [
    str(registrationId),
  ]);
}
