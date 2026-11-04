/**
 * باز کردن قفل تخصیص ساعت پس از تأیید منطقه.
 * اسنپ‌شات‌های قبلی دست‌نخورده می‌مانند؛ خطوط زنده حفظ می‌شوند؛ اینستنس فلو حذف نمی‌شود.
 */
import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import { listAdminStaffLines, sumAllocatedHours } from './courseAdminStaffAssignmentsRepo.js';
import { listActiveManagerGrantPersonnelIds } from './managerGrantMembershipsRepo.js';
import {
  appendCourseStaffAssignmentEvent,
  findProfileById,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolvePostApprovalStaffRevisionParams,
  type PostApprovalLocationRevisionParams,
} from './internshipRuntimePolicies.js';
import {
  countStaffApprovedSnapshots,
  getLatestStaffApprovedSnapshotVersion,
  insertStaffApprovedSnapshot,
  snapshotPayloadFromApprovedAssignmentJson,
  staffLinesToSnapshotLines,
  STAFF_SNAPSHOT_PRESERVE_FAILED_FA,
  type StaffApprovedSnapshotPayload,
} from './staffAssignmentApprovedSnapshots.js';
import {
  evaluateStaffPostCompletionActions,
  isStaffPostApprovalRevisionActive,
  requireNonEmptyStaffRevisionReason,
  STAFF_POST_COMPLETION_UNLOCKED_FA,
  type StaffPostCompletionActionsDto,
} from './staffAssignmentPostCompletion.js';
import { isStaffAssignmentFinalLockedStatus } from './staffAssignmentFlowKeys.js';
import { runWithLockedStaffAssignmentProfile } from './staffAssignmentProfileLock.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export type StaffPostCompletionMutationResult =
  | {
      ok: true;
      profileId: string;
      actions: StaffPostCompletionActionsDto;
      previousSnapshotVersion: number | null;
      preservedSnapshotVersion: number;
      message: string;
    }
  | {
      ok: false;
      status: number;
      message: string;
      code?: string;
      actions?: StaffPostCompletionActionsDto;
    };

async function loadStaffRevisionPolicy(): Promise<PostApprovalLocationRevisionParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolvePostApprovalStaffRevisionParams(
      mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data),
    );
  } catch {
    return resolvePostApprovalStaffRevisionParams({});
  }
}

export async function buildStaffPostCompletionActions(
  profile: CourseStaffAssignmentProfileRow,
  client?: PoolClient,
): Promise<StaffPostCompletionActionsDto> {
  const policy = await loadStaffRevisionPolicy();
  let latestSnapshotVersion: number | null = null;
  try {
    latestSnapshotVersion = await getLatestStaffApprovedSnapshotVersion(profile.id, client);
  } catch {
    latestSnapshotVersion = null;
  }
  return evaluateStaffPostCompletionActions({
    workflowStatus: profile.workflow_status,
    latestSnapshotVersion,
    formData: profile.form_data,
    policy,
  });
}

export async function staffAssignmentPostCompletionApiFields(
  profile: CourseStaffAssignmentProfileRow,
  client?: PoolClient,
): Promise<{
  postCompletion: StaffPostCompletionActionsDto;
  canRequestStaffRevision: boolean;
  latestSnapshotVersion: number | null;
  approvedAssignmentStale: boolean;
}> {
  const postCompletion = await buildStaffPostCompletionActions(profile, client);
  return {
    postCompletion,
    canRequestStaffRevision: postCompletion.canRequestRevision.allowed === true,
    latestSnapshotVersion: postCompletion.latestSnapshotVersion,
    approvedAssignmentStale: postCompletion.approvedAssignmentStale === true,
  };
}

async function preserveOfficialSnapshotIfMissing(
  client: PoolClient,
  profile: CourseStaffAssignmentProfileRow,
): Promise<number> {
  const existingCount = await countStaffApprovedSnapshots(profile.id, client);
  if (existingCount > 0) {
    const latest = await getLatestStaffApprovedSnapshotVersion(profile.id, client);
    if (latest == null) throw new Error(STAFF_SNAPSHOT_PRESERVE_FAILED_FA);
    return latest;
  }

  const fd = asObject(profile.form_data);
  let payload: StaffApprovedSnapshotPayload | null = snapshotPayloadFromApprovedAssignmentJson(
    fd.approvedAssignment,
  );
  if (!payload || !payload.adminStaff.length) {
    const lines = await listAdminStaffLines(
      profile.course_permission_id,
      profile.school_org_path,
      client,
    );
    const nonHrmPersonnelIds = await listActiveManagerGrantPersonnelIds({
      personnelIds: lines.map((line) => str(line.personnel_id)),
      hostSchoolOrgPath: str(profile.school_org_path),
      academicYear: str(profile.academic_year),
    });
    payload = {
      approvedAt: new Date().toISOString(),
      approvedBy: str(profile.region_reviewer_user_id),
      regionComment: str(profile.region_comment),
      schoolOrgPath: str(profile.school_org_path),
      school: str(profile.school),
      academicYear: str(profile.academic_year),
      coursePermissionId: str(profile.course_permission_id),
      hourCap: {
        inside: Number(profile.hour_cap_inside) || 0,
        outside: Number(profile.hour_cap_outside) || 0,
        total: Number(profile.hour_cap_total) || 0,
        allocated: sumAllocatedHours(lines),
        individualCap: Number(profile.individual_hour_cap) || 0,
        formulaVersion: str(profile.hour_cap_formula_version),
      },
      adminStaff: staffLinesToSnapshotLines(lines, nonHrmPersonnelIds),
    };
  }

  try {
    return await insertStaffApprovedSnapshot({
      profileId: profile.id,
      schoolOrgPath: profile.school_org_path,
      coursePermissionId: profile.course_permission_id,
      approvedByUserId: str(profile.region_reviewer_user_id) || 'system',
      payload,
      schoolLocalId: str(profile.school_local_id),
      mainUnitLocalId: str(profile.main_unit_local_id),
      meta: { preservedOnRevision: true },
      client,
    });
  } catch {
    throw new Error(STAFF_SNAPSHOT_PRESERVE_FAILED_FA);
  }
}

/**
 * باز کردن قفل تأیید منطقه برای اصلاح مدیر:
 * - اگر اسنپ‌شات نسخه‌دار نباشد، نسخهٔ ۱ از سند تأیید فعلی ساخته می‌شود (fail-closed)
 * - خطوط زنده حذف نمی‌شوند
 * - اسنپ‌شات قبلی UPDATE/DELETE نمی‌شود
 * - اینستنس فلو COMPLETED حذف نمی‌شود؛ فقط پیوند پروفایل قطع می‌شود (tracking_code می‌ماند)
 */
export async function requestStaffAssignmentPostApprovalRevision(input: {
  profileId: string;
  actorUserId: string;
  reason: unknown;
}): Promise<StaffPostCompletionMutationResult> {
  const profileId = str(input.profileId);
  const profile = await findProfileById(profileId);
  if (!profile) {
    return { ok: false, status: 404, message: 'پروفایل یافت نشد.', code: 'PROFILE_NOT_FOUND' };
  }

  const actions = await buildStaffPostCompletionActions(profile);
  const reasonGate = requireNonEmptyStaffRevisionReason(input.reason, actions.policy.requireReason);
  if (!reasonGate.ok) {
    return { ok: false, status: 400, message: reasonGate.message, code: 'REASON_REQUIRED', actions };
  }
  if (!actions.canRequestRevision.allowed) {
    return {
      ok: false,
      status: 409,
      message: actions.canRequestRevision.message,
      code: actions.canRequestRevision.code,
      actions,
    };
  }
  if (!isStaffAssignmentFinalLockedStatus(profile.workflow_status)) {
    return {
      ok: false,
      status: 409,
      message: actions.canRequestRevision.message,
      code: 'NOT_FINALIZED',
      actions,
    };
  }

  const fromStatus = str(profile.workflow_status);
  const previousFlowInstanceId = str(profile.flow_instance_id) || null;

  try {
    const preserved = await runWithLockedStaffAssignmentProfile(profileId, async (client, locked) => {
      if (!isStaffAssignmentFinalLockedStatus(locked.workflow_status)) {
        throw Object.assign(new Error('پرونده دیگر در وضعیت تأییدشده نیست.'), { status: 409 });
      }
      if (isStaffPostApprovalRevisionActive(locked.form_data)) {
        throw Object.assign(new Error(STAFF_POST_COMPLETION_UNLOCKED_FA), { status: 409 });
      }

      const preservedSnapshotVersion = await preserveOfficialSnapshotIfMissing(client, locked);
      const nowIso = new Date().toISOString();
      const fd = asObject(locked.form_data);
      const nextForm: Record<string, unknown> = {
        ...fd,
        approvedAssignmentStale: true,
        officialSnapshotVersion: preservedSnapshotVersion,
        postApprovalRevision: {
          active: true,
          reason: reasonGate.reason,
          previousSnapshotVersion: preservedSnapshotVersion,
          previousFlowInstanceId,
          requestedAt: nowIso,
          requestedBy: str(input.actorUserId),
        },
      };

      const updated = await client.query<CourseStaffAssignmentProfileRow>(
        `UPDATE internship.course_staff_assignment_profiles SET
           workflow_status = 'admin_draft',
           flow_business_state = 'admin_draft',
           region_status = 'none',
           region_decision = NULL,
           region_comment = '',
           region_reviewer_user_id = NULL,
           region_decided_at = NULL,
           flow_instance_id = NULL,
           current_node = NULL,
           form_data = $2::jsonb,
           updated_at = NOW()
         WHERE id = $1::uuid
           AND workflow_status IN ('region_approved', 'submitted_to_hrm', 'hrm_approved_locked')
         RETURNING *`,
        [locked.id, JSON.stringify(nextForm)],
      );
      if ((updated.rowCount ?? 0) === 0) {
        throw Object.assign(new Error('پرونده دیگر در وضعیت تأییدشده نیست.'), { status: 409 });
      }

      await appendCourseStaffAssignmentEvent(
        {
          profileId: locked.id,
          action: 'post_approval_revision_requested',
          actorUserId: str(input.actorUserId),
          actorRole: 'manager',
          fromStatus,
          toStatus: 'admin_draft',
          comment: reasonGate.reason,
          meta: {
            previousSnapshotVersion: preservedSnapshotVersion,
            previousFlowInstanceId,
            keepLiveLines: true,
            keepSnapshots: true,
            flowInstanceDeleted: false,
            approvedAssignmentStale: true,
          },
        },
        client,
      );

      return {
        preservedSnapshotVersion,
        profile: updated.rows[0]!,
      };
    });

    const nextActions = await buildStaffPostCompletionActions(preserved.profile);
    return {
      ok: true,
      profileId,
      actions: nextActions,
      previousSnapshotVersion: preserved.preservedSnapshotVersion,
      preservedSnapshotVersion: preserved.preservedSnapshotVersion,
      message: STAFF_POST_COMPLETION_UNLOCKED_FA,
    };
  } catch (err) {
    const status = Number((err as { status?: number })?.status) || 409;
    const message =
      err instanceof Error && err.message.trim()
        ? err.message
        : STAFF_SNAPSHOT_PRESERVE_FAILED_FA;
    return { ok: false, status, message, code: 'REVISION_FAILED', actions };
  }
}
