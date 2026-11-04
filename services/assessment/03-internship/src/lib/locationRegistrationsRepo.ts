import { query } from '../db/index.js';
import {
  appendLocationRegistrationEvent,
  type LocationRegistrationEventAction,
} from './locationRegistrationEventsRepo.js';
import type { SchoolWorkplaceSnapshot } from './schoolWorkplaceSnapshot.js';
import {
  recordFinalizedInternshipLocation,
  deleteFinalizedInternshipLocation,
} from './finalizedInternshipLocationSnapshot.js';
import type { LocationFinalizationChannel } from './locationFlowKeys.js';
import { patchIntroductionLetterOnOutsideApproval } from './locationIntroductionLetter.js';
import {
  isIntroductionLetterEnabledInDoc,
  loadInternshipLaunchPhasesDocument,
} from './internshipLaunchPhases.js';

export type LocationRegistrationStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'returned'
  | 'rejected'
  | 'cancelled';

export interface LocationRegistrationRow {
  id: string;
  student_user_id: string;
  student_name: string;
  school_org_path: string;
  school: string;
  province: string;
  region: string;
  status: LocationRegistrationStatus;
  org_name: string;
  org_type: string;
  assigned_by_manager: boolean;
  manager_decision_by: string | null;
  manager_decision_at: string | null;
  manager_decision_note: string;
  correction_note: string;
  rejection_note: string;
  flow_key: string | null;
  flow_instance_id: string | null;
  current_node: string | null;
  tracking_code: string | null;
  form_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface UpsertLocationInput {
  id?: string;
  studentUserId: string;
  studentName: string;
  schoolOrgPath: string;
  school: string;
  province: string;
  region: string;
  status: LocationRegistrationStatus;
  orgName: string;
  orgType: string;
  assignedByManager?: boolean;
  formData: Record<string, unknown>;
  eventMeta?: { actorUserId?: string; actorRole?: string };
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** ثبت جاری — ردیف‌های باطل‌شدهٔ مهمان برای سابقه می‌مانند و اینجا دیده نمی‌شوند. */
const SQL_LR_CURRENT = `LOWER(BTRIM(COALESCE(status, ''))) <> 'cancelled'`;

export async function listByStudentUserId(studentUserId: string): Promise<LocationRegistrationRow[]> {
  const r = await query<LocationRegistrationRow>(
    `SELECT * FROM internship.location_registrations
     WHERE student_user_id = $1
     ORDER BY updated_at DESC`,
    [studentUserId],
  );
  return r.rows;
}

export async function listCurrentByStudentUserId(studentUserId: string): Promise<LocationRegistrationRow[]> {
  const r = await query<LocationRegistrationRow>(
    `SELECT * FROM internship.location_registrations
     WHERE student_user_id = $1 AND ${SQL_LR_CURRENT}
     ORDER BY updated_at DESC`,
    [studentUserId],
  );
  return r.rows;
}

export async function listBySchoolOrgPath(schoolOrgPath: string): Promise<LocationRegistrationRow[]> {
  const path = str(schoolOrgPath);
  if (!path) return [];
  const r = await query<LocationRegistrationRow>(
    `SELECT * FROM internship.location_registrations
     WHERE school_org_path = $1
       AND status <> 'draft'
       AND ${SQL_LR_CURRENT}
     ORDER BY updated_at DESC`,
    [path],
  );
  return r.rows;
}

export async function findById(id: string): Promise<LocationRegistrationRow | null> {
  const r = await query<LocationRegistrationRow>(
    `SELECT * FROM internship.location_registrations WHERE id = $1`,
    [id],
  );
  return r.rows[0] ?? null;
}

export async function findByFlowInstanceId(instanceId: string): Promise<LocationRegistrationRow | null> {
  const r = await query<LocationRegistrationRow>(
    `SELECT * FROM internship.location_registrations WHERE flow_instance_id = $1 LIMIT 1`,
    [str(instanceId)],
  );
  return r.rows[0] ?? null;
}

export async function findByStudentUserId(studentUserId: string): Promise<LocationRegistrationRow | null> {
  const rows = await listCurrentByStudentUserId(studentUserId);
  return rows[0] ?? null;
}

export async function updateLocationFlowMirror(
  id: string,
  fields: {
    flowKey?: string;
    flowInstanceId?: string;
    currentNode?: string;
    trackingCode?: string;
  },
): Promise<void> {
  await query(
    `UPDATE internship.location_registrations SET
       flow_key = COALESCE(NULLIF($2, ''), flow_key),
       flow_instance_id = COALESCE(NULLIF($3, ''), flow_instance_id),
       current_node = COALESCE(NULLIF($4, ''), current_node),
       tracking_code = COALESCE(NULLIF($5, ''), tracking_code),
       updated_at = NOW()
     WHERE id = $1`,
    [
      id,
      fields.flowKey ?? null,
      fields.flowInstanceId ?? null,
      fields.currentNode ?? null,
      fields.trackingCode ?? null,
    ],
  );
}

/** پاک‌کردن پیوند instance پس از لغو فلو قدیمی (مثلاً نسخهٔ منسوخ‌شدهٔ spec). */
export async function clearLocationFlowInstance(registrationId: string): Promise<void> {
  await query(
    `UPDATE internship.location_registrations SET
       flow_instance_id = NULL,
       current_node = NULL,
       updated_at = NOW()
     WHERE id = $1`,
    [registrationId],
  );
}

function resolveSubmitEventAction(
  prevStatus: string | null,
  nextStatus: LocationRegistrationStatus,
): LocationRegistrationEventAction | null {
  if (nextStatus === 'draft') return prevStatus ? null : 'draft_saved';
  if (nextStatus !== 'submitted') return null;
  if (!prevStatus || prevStatus === 'draft') return 'submitted';
  if (prevStatus === 'returned') return 'resubmitted';
  return null;
}

async function logUpsertEvents(
  row: LocationRegistrationRow,
  prevStatus: string | null,
  input: UpsertLocationInput,
): Promise<void> {
  const actorUserId = str(input.eventMeta?.actorUserId) || input.studentUserId;
  const actorRole = str(input.eventMeta?.actorRole) || (input.assignedByManager ? 'manager' : 'student');
  if (input.assignedByManager && row.status === 'submitted' && prevStatus !== 'submitted') {
    await appendLocationRegistrationEvent({
      registrationId: row.id,
      action: 'manager_assigned',
      actorUserId,
      actorRole,
      fromStatus: prevStatus,
      toStatus: row.status,
    });
    return;
  }
  const action = resolveSubmitEventAction(prevStatus, row.status);
  if (!action) return;
  await appendLocationRegistrationEvent({
    registrationId: row.id,
    action,
    actorUserId,
    actorRole,
    fromStatus: prevStatus,
    toStatus: row.status,
  });
}

function buildApprovalCode(id: string): string {
  const short = id.replace(/-/g, '').slice(0, 8).toUpperCase();
  const y = new Date().getFullYear() - 621;
  return `LOC-${y}-${short}`;
}

const STUDENT_OVERWRITABLE_STATUSES = new Set<LocationRegistrationStatus>(['draft', 'returned']);

export async function upsertLocationRegistration(input: UpsertLocationInput): Promise<LocationRegistrationRow> {
  const existingByStudent = await query<{ id: string; status: string }>(
    `SELECT id, status FROM internship.location_registrations
     WHERE student_user_id = $1 AND ${SQL_LR_CURRENT}
     ORDER BY updated_at DESC
     LIMIT 1`,
    [input.studentUserId],
  );
  const existingRow = existingByStudent.rows[0] ?? null;
  const prevStatus = (existingRow?.status as LocationRegistrationStatus | undefined) ?? null;
  // شناسهٔ کلاینت اگر به ردیف باطل‌شده اشاره کند نادیده گرفته می‌شود؛ ثبت دوباره ردیف تازه می‌سازد.
  const targetId = existingRow?.id ?? null;

  if (
    input.status === 'draft' &&
    prevStatus &&
    !STUDENT_OVERWRITABLE_STATUSES.has(prevStatus)
  ) {
    const locked = await query<LocationRegistrationRow>(
      `SELECT * FROM internship.location_registrations WHERE id = $1 AND ${SQL_LR_CURRENT} LIMIT 1`,
      [targetId || existingRow?.id],
    );
    if (locked.rows[0]) return locked.rows[0]!;
  }

  const draftWritableSql =
    input.status === 'draft'
      ? ` AND internship.location_registrations.status IN ('draft', 'returned')`
      : '';

  if (targetId) {
    const r = await query<LocationRegistrationRow>(
      `UPDATE internship.location_registrations SET
         student_name = $2,
         school_org_path = $3,
         school = $4,
         province = $5,
         region = $6,
         status = $7,
         org_name = $8,
         org_type = $9,
         assigned_by_manager = COALESCE($10, assigned_by_manager),
         form_data = $11::jsonb,
         correction_note = CASE WHEN $7 = 'submitted' AND assigned_by_manager = false THEN '' ELSE correction_note END,
         updated_at = NOW()
       WHERE id = $1 AND student_user_id = $12 AND ${SQL_LR_CURRENT}${draftWritableSql}
       RETURNING *`,
      [
        targetId,
        input.studentName,
        input.schoolOrgPath,
        input.school,
        input.province,
        input.region,
        input.status,
        input.orgName,
        input.orgType,
        input.assignedByManager ?? false,
        JSON.stringify(input.formData || {}),
        input.studentUserId,
      ],
    );
    if (r.rows[0]) {
      await logUpsertEvents(r.rows[0], prevStatus, input);
      return r.rows[0]!;
    }
    if (input.status === 'draft' && targetId) {
      const locked = await query<LocationRegistrationRow>(
        `SELECT * FROM internship.location_registrations WHERE id = $1 AND ${SQL_LR_CURRENT} LIMIT 1`,
        [targetId],
      );
      if (locked.rows[0]) return locked.rows[0]!;
    }
  }

  const ins = await query<LocationRegistrationRow>(
    `INSERT INTO internship.location_registrations (
       student_user_id, student_name, school_org_path, school, province, region,
       status, org_name, org_type, assigned_by_manager, form_data
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)
     RETURNING *`,
    [
      input.studentUserId,
      input.studentName,
      input.schoolOrgPath,
      input.school,
      input.province,
      input.region,
      input.status,
      input.orgName,
      input.orgType,
      input.assignedByManager ?? false,
      JSON.stringify(input.formData || {}),
    ],
  );
  const saved = ins.rows[0]!;
  await logUpsertEvents(saved, prevStatus, input);
  return saved;
}

export async function applyManagerDecision(input: {
  id: string;
  status: 'approved' | 'returned' | 'rejected';
  managerUserId: string;
  note?: string;
  managerName?: string;
  decisionMode?: 'standard' | 'inside_school_classify';
  insideSchoolPermit?: {
    coursePermissionId: string;
    planTitle?: string;
  } | null;
  schoolDisplayName?: string;
  schoolSnapshot?: SchoolWorkplaceSnapshot | null;
  approvalMetadata?: {
    addToLocationBank?: boolean;
    supervisorInquiryAt?: string;
    supervisorInquiryOutcome?: string;
    workshopExpertPersonnelId?: string;
    supervisorInquirySnapshot?: Record<string, unknown>;
  };
}): Promise<LocationRegistrationRow | null> {
  const before = await findById(input.id);
  if (!before) return null;

  const note = str(input.note);
  const prevForm =
    before.form_data && typeof before.form_data === 'object'
      ? { ...(before.form_data as Record<string, unknown>) }
      : {};

  let approvalPatch: Record<string, unknown> | null = null;
  if (input.status === 'approved') {
    approvalPatch = {
      ...prevForm,
      approvalCode: str(prevForm.approvalCode) || buildApprovalCode(before.id),
      approvedAt: new Date().toISOString(),
      managerName: str(input.managerName),
      placementMode: input.decisionMode === 'inside_school_classify' ? 'inside_school_classify' : 'standard',
    };
    if (input.decisionMode === 'inside_school_classify') {
      const snap = input.schoolSnapshot;
      const schoolLabel = str(snap?.schoolName) || str(input.schoolDisplayName) || str(before.school);
      approvalPatch.workplaceLocationScope = 'inside_school';
      approvalPatch.orgType = 'governmental';
      approvalPatch.orgName = schoolLabel;
      approvalPatch.activityField = str(prevForm.activityField) || 'کارگاه هنرستان';
      approvalPatch.classifiedInsideSchoolAt = new Date().toISOString();
      approvalPatch.consentNotRequired = true;
      approvalPatch.consentWaivedReason = 'inside_school_manager_assign';
      approvalPatch.studentSubmittedSnapshot = {
        orgAddress: prevForm.orgAddress,
        orgPhone: prevForm.orgPhone,
        orgIdentifier: prevForm.orgIdentifier,
        mapLink: prevForm.mapLink,
        orgName: prevForm.orgName ?? before.org_name,
        orgType: prevForm.orgType ?? before.org_type,
        province: prevForm.province ?? before.province,
        region: prevForm.region ?? before.region,
        activityField: prevForm.activityField,
        mapLat: prevForm.mapLat,
        mapLng: prevForm.mapLng,
        placeId: prevForm.placeId,
      };
      if (snap) {
        approvalPatch.orgAddress = snap.orgAddress;
        approvalPatch.orgPhone = snap.orgPhone;
        approvalPatch.orgIdentifier = snap.orgIdentifier;
        approvalPatch.mapLink = snap.mapLink;
        approvalPatch.province = snap.province || str(before.province);
        approvalPatch.region = snap.region || str(before.region);
        approvalPatch.school = snap.schoolName || schoolLabel;
        approvalPatch.mapLat = '';
        approvalPatch.mapLng = '';
        approvalPatch.placeId = null;
        if (snap.principalName) {
          approvalPatch.schoolPrincipalName = snap.principalName;
        }
      }
      if (input.insideSchoolPermit?.coursePermissionId) {
        approvalPatch.insideSchoolCoursePermissionId = input.insideSchoolPermit.coursePermissionId;
        approvalPatch.insideSchoolPermitTitle = str(input.insideSchoolPermit.planTitle);
      }
    } else {
      approvalPatch.workplaceLocationScope = 'outside_school';
      const launchDoc = await loadInternshipLaunchPhasesDocument();
      if (isIntroductionLetterEnabledInDoc(launchDoc)) {
        patchIntroductionLetterOnOutsideApproval(approvalPatch, before);
      }
    }

    const meta = input.approvalMetadata;
    if (meta) {
      if (meta.supervisorInquiryAt) approvalPatch.supervisorInquiryAt = meta.supervisorInquiryAt;
      if (meta.supervisorInquiryOutcome) {
        approvalPatch.supervisorInquiryOutcome = meta.supervisorInquiryOutcome;
      }
      if (meta.workshopExpertPersonnelId) {
        approvalPatch.workshopExpertPersonnelId = meta.workshopExpertPersonnelId;
      }
      if (meta.supervisorInquirySnapshot && typeof meta.supervisorInquirySnapshot === 'object') {
        approvalPatch.supervisorInquirySnapshot = meta.supervisorInquirySnapshot;
      }
      if (meta.addToLocationBank) {
        approvalPatch.addToLocationBank = true;
        approvalPatch.addedToLocationBankRequestedAt = new Date().toISOString();
      }
    }
  }

  const insideClassifyApproved =
    input.status === 'approved' && input.decisionMode === 'inside_school_classify';
  const snap = input.schoolSnapshot;
  const rowProvince =
    insideClassifyApproved && snap?.province ? snap.province : '';
  const rowRegion = insideClassifyApproved && snap?.region ? snap.region : '';
  const rowSchool =
    insideClassifyApproved && snap?.schoolName
      ? snap.schoolName
      : insideClassifyApproved
        ? str(input.schoolDisplayName) || str(before.school)
        : '';

  const r = await query<LocationRegistrationRow>(
    `UPDATE internship.location_registrations SET
       status = $2,
       manager_decision_by = $3,
       manager_decision_at = NOW(),
       manager_decision_note = $4,
       correction_note = CASE WHEN $2 = 'returned' THEN $4 ELSE correction_note END,
       rejection_note = CASE WHEN $2 = 'rejected' THEN $4 ELSE rejection_note END,
       form_data = CASE WHEN $5::jsonb IS NOT NULL THEN $5::jsonb ELSE form_data END,
       org_name = CASE WHEN $6::text <> '' THEN $6::text ELSE org_name END,
       org_type = CASE WHEN $7::text <> '' THEN $7::text ELSE org_type END,
       province = CASE WHEN $8::text <> '' THEN $8::text ELSE province END,
       region = CASE WHEN $9::text <> '' THEN $9::text ELSE region END,
       school = CASE WHEN $10::text <> '' THEN $10::text ELSE school END,
       updated_at = NOW()
     WHERE id = $1
       AND status = 'submitted'
     RETURNING *`,
    [
      input.id,
      input.status,
      input.managerUserId,
      note,
      approvalPatch ? JSON.stringify(approvalPatch) : null,
      insideClassifyApproved ? str(snap?.schoolName) || str(input.schoolDisplayName) || str(before.school) : '',
      insideClassifyApproved ? 'governmental' : '',
      rowProvince,
      rowRegion,
      rowSchool,
    ],
  );
  const saved = r.rows[0] ?? null;
  if (saved) {
    const actionMap: Record<string, LocationRegistrationEventAction> = {
      approved: 'approved',
      returned: 'returned',
      rejected: 'rejected',
    };
    await appendLocationRegistrationEvent({
      registrationId: saved.id,
      action: actionMap[input.status],
      actorUserId: input.managerUserId,
      actorRole: 'manager',
      fromStatus: before.status,
      toStatus: saved.status,
      comment: note,
    });

    if (input.status === 'approved') {
      const channel: LocationFinalizationChannel = saved.assigned_by_manager
        ? 'MANAGER_ASSIGNED'
        : 'STUDENT_SELF';
      try {
        await recordFinalizedInternshipLocation(saved.id, channel);
      } catch (err) {
        console.error('[internship] finalized_internship_locations:', err);
      }
    } else if (input.status === 'rejected') {
      try {
        await deleteFinalizedInternshipLocation(saved.id);
      } catch (err) {
        console.error('[internship] delete finalized_internship_locations:', err);
      }
    }
  }
  return saved;
}
