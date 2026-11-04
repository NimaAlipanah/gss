/**
 * side-effectهای دامنهٔ ثبت نمره — هنگام عبور فلو از نود send/sideEffect (هم‌سبک issue-permit).
 */
import type { PoolClient } from 'pg';
import { query } from '../db/index.js';
import {
  extraToJson,
  mergeRoleUpdate,
  parseClassGradeExtra,
  supervisorSubmitStatus,
  workshopSubmitStatus,
  type ClassGradeExtra,
} from './classGradeExtra.js';
import {
  mergeWorkflowAfterSupervisorSubmit,
  mergeWorkflowAfterWorkshopSubmit,
  workflowAfterSupervisorReturn,
  workflowAfterWorkshopReturn,
} from './classGradeFlowKeys.js';
import {
  applyStudentGradeSidaPlan,
  loadStudentGradeSidaSources,
} from './classStudentGradeSidaIdentity.js';
import {
  finalizeTargetData,
  insertClassGradeFinalizedSnapshot,
  listStudentGradesForProfile,
  type ClassGradeProfileRow,
} from './classGradeRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

async function loadProfile(profileId: string, client?: PoolClient): Promise<ClassGradeProfileRow | null> {
  const q = client ? client.query.bind(client) : query;
  const r = await q<ClassGradeProfileRow>(
    `SELECT * FROM internship.class_grade_profiles WHERE id = $1::uuid`,
    [profileId],
  );
  return r.rows[0] ?? null;
}

export async function applySupervisorSubmitDomain(
  profileId: string,
  actorUserId: string,
  client?: PoolClient,
): Promise<void> {
  const profile = await loadProfile(profileId, client);
  if (!profile) return;
  const q = client ? client.query.bind(client) : query;
  const nowIso = new Date().toISOString();
  let nextExtra = parseClassGradeExtra(profile.extra);
  nextExtra = mergeRoleUpdate(nextExtra, 'supervisor', {
    submit: 'submitted',
    at: nowIso,
    unlocked: false,
  });
  const nextWorkflow = mergeWorkflowAfterSupervisorSubmit(profile.workflow_status);
  await q(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = $2,
       extra = $3::jsonb,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId, nextWorkflow, JSON.stringify(extraToJson(nextExtra))],
  );
}

export async function applyWorkshopSubmitDomain(
  profileId: string,
  actorUserId: string,
  client?: PoolClient,
): Promise<void> {
  const profile = await loadProfile(profileId, client);
  if (!profile) return;
  const q = client ? client.query.bind(client) : query;
  const nowIso = new Date().toISOString();
  let nextExtra = parseClassGradeExtra(profile.extra);
  nextExtra = mergeRoleUpdate(nextExtra, 'workshop', {
    submit: 'submitted',
    at: nowIso,
    unlocked: false,
  });
  const nextWorkflow = mergeWorkflowAfterWorkshopSubmit(profile.workflow_status);
  await q(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = $2,
       extra = $3::jsonb,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId, nextWorkflow, JSON.stringify(extraToJson(nextExtra))],
  );
}

export async function applyManagerUnlockDomain(
  profileId: string,
  section: 'supervisor' | 'workshop',
  client?: PoolClient,
): Promise<void> {
  const profile = await loadProfile(profileId, client);
  if (!profile) return;
  const q = client ? client.query.bind(client) : query;
  let nextExtra = parseClassGradeExtra(profile.extra);
  nextExtra = mergeRoleUpdate(nextExtra, section, { unlocked: true });
  await q(
    `UPDATE internship.class_grade_profiles SET extra = $2::jsonb, updated_at = NOW() WHERE id = $1::uuid`,
    [profileId, JSON.stringify(extraToJson(nextExtra))],
  );
}

export async function applyManagerReturnDomain(
  profileId: string,
  section: 'supervisor' | 'workshop',
  comment: string,
  actorUserId: string,
  client?: PoolClient,
): Promise<void> {
  const profile = await loadProfile(profileId, client);
  if (!profile) return;
  const q = client ? client.query.bind(client) : query;
  const nowIso = new Date().toISOString();
  const nextWorkflow =
    section === 'supervisor' ? workflowAfterSupervisorReturn() : workflowAfterWorkshopReturn();
  let nextExtra = parseClassGradeExtra(profile.extra);
  nextExtra = mergeRoleUpdate(nextExtra, section, {
    submit: 'returned',
    unlocked: false,
  });
  if (section === 'supervisor') {
    nextExtra = mergeRoleUpdate(nextExtra, 'supervisor', { unlocked: false });
  }
  nextExtra = {
    ...nextExtra,
    lastReturn: { at: nowIso, by: actorUserId, comment },
  };
  await q(
    `UPDATE internship.class_grade_profiles SET
       workflow_status = $2,
       extra = $3::jsonb,
       manager_decision = 'returned',
       manager_user_id = $4,
       manager_comment = $5,
       manager_decided_at = NOW(),
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [profileId, nextWorkflow, JSON.stringify(extraToJson(nextExtra)), actorUserId, comment],
  );
}

export async function applyManagerFinalizeDomain(
  profileId: string,
  actorUserId: string,
  client?: PoolClient,
): Promise<{ snapshotVersion: number }> {
  const profile = await loadProfile(profileId, client);
  if (!profile) return { snapshotVersion: 0 };
  if (str(profile.workflow_status) === 'manager_approved') {
    return { snapshotVersion: 0 };
  }
  const q = client ? client.query.bind(client) : query;
  const existingRows = await listStudentGradesForProfile(profileId, client);
  const sidaPlan = await loadStudentGradeSidaSources({
    profileId,
    operationalClassId: profile.operational_class_id,
    studentUserIds: existingRows.map((row) => str(row.student_user_id)),
  });
  await applyStudentGradeSidaPlan({ profileId, plan: sidaPlan, client });
  const gradeRows = await listStudentGradesForProfile(profileId, client);
  const snapshotVersion = await insertClassGradeFinalizedSnapshot(profile, gradeRows, actorUserId, client);
  const parsedExtra = parseClassGradeExtra(profile.extra);
  const nowIso = new Date().toISOString();
  const shouldRewriteExtra =
    !!parsedExtra.postApprovalRevision?.active ||
    parsedExtra.classificationRosterStale?.active === true;
  if (shouldRewriteExtra) {
    const nextExtra: ClassGradeExtra = {
      ...parsedExtra,
      postApprovalRevision: parsedExtra.postApprovalRevision?.active
        ? {
            ...parsedExtra.postApprovalRevision,
            active: false,
            closedAt: nowIso,
            closedWithSnapshotVersion: snapshotVersion,
          }
        : parsedExtra.postApprovalRevision,
      classificationRosterStale: parsedExtra.classificationRosterStale
        ? {
            ...parsedExtra.classificationRosterStale,
            active: false,
            clearedAt: nowIso,
            clearedOnFinalize: true,
          }
        : undefined,
      ui: { editMode: false },
    };
    await q(
      `UPDATE internship.class_grade_profiles SET
         workflow_status = 'manager_approved',
         manager_decision = 'approved',
         manager_user_id = $2,
         manager_decided_at = NOW(),
         current_node = 'end_manager_approved',
         extra = $3::jsonb,
         updated_at = NOW()
       WHERE id = $1::uuid`,
      [profileId, actorUserId, JSON.stringify(extraToJson(nextExtra))],
    );
  } else {
    await q(
      `UPDATE internship.class_grade_profiles SET
         workflow_status = 'manager_approved',
         manager_decision = 'approved',
         manager_user_id = $2,
         manager_decided_at = NOW(),
         current_node = 'end_manager_approved',
         updated_at = NOW()
       WHERE id = $1::uuid`,
      [profileId, actorUserId],
    );
  }
  await finalizeTargetData(profileId, client);
  return { snapshotVersion };
}

/** وضعیت کارتابل مدیر با توجه به extra */
export function managerReviewWorkflowStatus(profile: {
  workflow_status: string;
  extra: Record<string, unknown>;
}): string {
  const sup = supervisorSubmitStatus(profile);
  const ws = workshopSubmitStatus(profile);
  if (sup === 'submitted' && ws === 'submitted') return 'both_submitted';
  if (ws === 'submitted' && sup !== 'submitted') return 'workshop_submitted';
  if (sup === 'submitted') return 'pending_manager_review';
  return 'pending_manager_review';
}
