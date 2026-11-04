/**
 * اجرای درخواست ویرایش نمرات پس از تأیید نهایی (نسخه‌دار / اسنپ‌شات‌حفظ‌شونده).
 */
import { query } from '../db/index.js';
import {
  evaluateGradePostCompletionActions,
  requireNonEmptyGradeRevisionReason,
  type GradePostCompletionActionsDto,
} from './classGradePostCompletion.js';
import {
  appendClassGradeEvent,
  findClassGradeProfileByOperationalClassId,
  listActiveStudentsForClass,
  syncStudentGradeRows,
  type ClassGradeProfileRow,
} from './classGradeRepo.js';
import { pruneRemovedStudentGrades } from './operationalClassGradeMutationGate.js';
import {
  applyStudentGradeSidaPlan,
  loadStudentGradeSidaSources,
} from './classStudentGradeSidaIdentity.js';
import {
  extraToJson,
  mergeRoleUpdate,
  parseClassGradeExtra,
} from './classGradeExtra.js';
import { deleteFlowInstance } from './hqInternshipReset.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolvePostApprovalGradeRevisionParams,
  type PostApprovalGradeRevisionParams,
} from './internshipRuntimePolicies.js';
import { getLatestSnapshotVersion } from './studentCertificateRepo.js';
import {
  clearSidaExportMarks,
  countSidaSentGradeRows,
  loadSidaGradeExportPolicy,
  SIDA_EDIT_LOCKED_FA,
} from './sidaGradeExportService.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type GradePostCompletionMutationResult =
  | {
      ok: true;
      operationalClassId: string;
      profileId: string;
      actions: GradePostCompletionActionsDto;
      deletedCertificates: number;
      previousSnapshotVersion: number | null;
      message: string;
    }
  | {
      ok: false;
      status: number;
      message: string;
      code?: string;
      actions?: GradePostCompletionActionsDto;
    };

async function loadPostApprovalPolicy(): Promise<PostApprovalGradeRevisionParams> {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    return resolvePostApprovalGradeRevisionParams(
      mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data),
    );
  } catch {
    return resolvePostApprovalGradeRevisionParams({});
  }
}

async function countIssuedCertificates(profileId: string): Promise<number> {
  const r = await query<{ n: string }>(
    `SELECT COUNT(*)::text AS n
     FROM internship.student_internship_certificates
     WHERE profile_id = $1::uuid AND status = 'issued'`,
    [profileId],
  );
  return parseInt(r.rows[0]?.n || '0', 10) || 0;
}

export async function buildGradePostCompletionActions(
  profile: ClassGradeProfileRow,
): Promise<GradePostCompletionActionsDto> {
  const [policy, latestSnapshotVersion, issuedCertificateCount] = await Promise.all([
    loadPostApprovalPolicy(),
    getLatestSnapshotVersion(profile.id),
    countIssuedCertificates(profile.id),
  ]);
  return evaluateGradePostCompletionActions({
    workflowStatus: profile.workflow_status,
    latestSnapshotVersion,
    issuedCertificateCount,
    policy,
  });
}

async function clearTargetSyncedAt(profileId: string): Promise<void> {
  await query(
    `UPDATE internship.class_student_grades
     SET target_synced_at = NULL, updated_at = NOW()
     WHERE profile_id = $1::uuid`,
    [profileId],
  );
}

async function deleteIssuedCertificatesForProfile(profileId: string): Promise<number> {
  const r = await query<{ c: number }>(
    `WITH deleted AS (
       DELETE FROM internship.student_internship_certificates
       WHERE profile_id = $1::uuid AND status = 'issued'
       RETURNING 1
     )
     SELECT COUNT(*)::int AS c FROM deleted`,
    [profileId],
  );
  return r.rows[0]?.c ?? 0;
}

/**
 * باز کردن قفل تأیید نهایی برای اصلاح مدیر:
 * - اسنپ‌شات‌های قبلی دست‌نخورده می‌مانند
 * - نمرات زنده حفظ می‌شوند
 * - target_synced_at پاک می‌شود تا خروجی بعدی فقط پس از تأیید مجدد sync شود
 * - گواهی‌های issued حذف می‌شوند (قابل صدور مجدد با نسخهٔ جدید اسنپ‌شات)
 * - اینستنس فلو قبلی حذف و فیلدهای فلو ریست می‌شوند
 */
export async function requestClassGradePostApprovalRevision(input: {
  operationalClassId: string;
  actorUserId: string;
  reason: unknown;
}): Promise<GradePostCompletionMutationResult> {
  const operationalClassId = str(input.operationalClassId);
  const profile = await findClassGradeProfileByOperationalClassId(operationalClassId);
  if (!profile) {
    return { ok: false, status: 404, message: 'پروفایل نمره یافت نشد.', code: 'PROFILE_NOT_FOUND' };
  }

  const actions = await buildGradePostCompletionActions(profile);
  const reasonGate = requireNonEmptyGradeRevisionReason(
    input.reason,
    actions.policy.requireReason,
  );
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

  const sidaPolicy = await loadSidaGradeExportPolicy();
  const sidaSentCount = await countSidaSentGradeRows(operationalClassId);
  if (sidaSentCount > 0 && sidaPolicy.lockEditingAfterSuccess) {
    const partial = str(profile.sida_export_status) === 'partial';
    return {
      ok: false,
      status: 409,
      message: partial
        ? 'برخی نمرات به سیدا رفته است. فقط هنرجویانی که ثبت نشده‌اند قابل اصلاح هستند؛ ویرایش کل کلاس قفل است.'
        : SIDA_EDIT_LOCKED_FA,
      code: 'SIDA_LOCKED',
      actions,
    };
  }
  if (sidaSentCount > 0) {
    await clearSidaExportMarks(profile.id);
  }

  const instanceId = str(profile.flow_instance_id);
  if (instanceId) {
    const flowDel = await deleteFlowInstance(instanceId);
    if (!flowDel.ok) {
      return {
        ok: false,
        status: 502,
        message: 'بازگشایی فلو برای ویرایش ناموفق بود؛ دادهٔ نمرات دست‌نخورده مانده است.',
        code: 'FLOW_DELETE_FAILED',
        actions,
      };
    }
  }

  let deletedCertificates = 0;
  if (actions.policy.supersedeCertificates) {
    deletedCertificates = await deleteIssuedCertificatesForProfile(profile.id);
  }

  await clearTargetSyncedAt(profile.id);

  const previousSnapshotVersion = actions.latestSnapshotVersion;
  const fromStatus = str(profile.workflow_status);
  const nowIso = new Date().toISOString();
  let nextExtra = parseClassGradeExtra(profile.extra);
  nextExtra = mergeRoleUpdate(nextExtra, 'supervisor', {
    submit: 'submitted',
    unlocked: true,
    at: nowIso,
  });
  nextExtra = {
    ...nextExtra,
    entryPath: 'manager_post_approval_revision',
    ui: { editMode: true },
    postApprovalRevision: {
      active: true,
      reason: reasonGate.reason,
      previousSnapshotVersion,
      requestedAt: nowIso,
      requestedBy: str(input.actorUserId),
    },
  };

  await query(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = 'manager_in_progress',
       manager_decision = 'none',
       manager_comment = $2,
       manager_user_id = $3,
       manager_decided_at = NULL,
       flow_key = NULL,
       flow_instance_id = NULL,
       current_node = NULL,
       flow_business_state = NULL,
       extra = $4::jsonb,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [
      profile.id,
      reasonGate.reason,
      str(input.actorUserId),
      JSON.stringify(extraToJson(nextExtra)),
    ],
  );

  const roster = await listActiveStudentsForClass(operationalClassId);
  const rosterIds = roster.map((s) => s.studentUserId);
  await pruneRemovedStudentGrades(operationalClassId, rosterIds);
  const sidaPlan = await loadStudentGradeSidaSources({
    profileId: profile.id,
    operationalClassId,
    studentUserIds: rosterIds,
  });
  await syncStudentGradeRows(
    profile.id,
    operationalClassId,
    roster.map((s) => ({
      studentUserId: s.studentUserId,
      studentName: s.studentName,
    })),
  );
  await applyStudentGradeSidaPlan({ profileId: profile.id, plan: sidaPlan });

  await appendClassGradeEvent({
    profileId: profile.id,
    operationalClassId,
    action: 'post_approval_revision_requested',
    actorUserId: str(input.actorUserId),
    actorRole: 'manager',
    fromStatus,
    toStatus: 'manager_in_progress',
    comment: reasonGate.reason,
    meta: {
      previousSnapshotVersion,
      deletedCertificates,
      supersedeCertificates: actions.policy.supersedeCertificates,
      keepSnapshots: true,
      clearTargetSyncedAt: true,
    },
  });

  const refreshed = await findClassGradeProfileByOperationalClassId(operationalClassId);
  const nextActions = refreshed
    ? await buildGradePostCompletionActions(refreshed)
    : actions;

  return {
    ok: true,
    operationalClassId,
    profileId: profile.id,
    actions: nextActions,
    deletedCertificates,
    previousSnapshotVersion,
    message:
      'نمرات برای ویرایش باز شد. پس از اصلاح، دوباره «تأیید و ثبت نهایی» را بزنید.',
  };
}
