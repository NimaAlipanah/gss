/**
 * آینهٔ DB از view فلو — هم‌سبک permitStatus / upsertPermitRequest در مجوز زمان‌بندی.
 */
import { query } from '../db/index.js';
import {
  GRADE_SUBMISSION_FLOW_KEY,
  isClassGradeFinalLocked,
} from './classGradeFlowKeys.js';
import { managerReviewWorkflowStatus } from './classGradeFlowDomainEffects.js';
import { findClassGradeProfileById, type ClassGradeProfileRow } from './classGradeRepo.js';
import type { InstanceView } from './flowRuntime.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/** وضعیت بیزینسی پروفایل از نود/وضعیت runtime */
export function gradeWorkflowStatusFromView(
  node: string,
  runtimeStatus: string,
  profile?: ClassGradeProfileRow | null,
): string {
  const n = str(node);
  const st = str(runtimeStatus);

  if (st === 'COMPLETED' || n === 'end_manager_approved') return 'manager_approved';

  const cfgState = nodeBusinessStateFromView(n, null);
  if (cfgState) {
    if (n === 'manager_review' && profile) return managerReviewWorkflowStatus(profile);
    return cfgState;
  }

  if (profile && str(profile.workflow_status)) return str(profile.workflow_status);
  return 'in_progress';
}

function nodeBusinessStateFromView(
  node: string,
  view: InstanceView | null,
): string | null {
  if (view) {
    const cfg = view.currentNodeInfo as { config?: Record<string, unknown> } | null | undefined;
    const fromCfg = str(cfg?.config?.businessState);
    if (fromCfg) return fromCfg;
  }
  const map: Record<string, string> = {
    supervisor_grade_entry: 'supervisor_draft',
    workshop_grade_entry: 'workshop_draft',
    manager_review: 'pending_manager_review',
    supervisor_after_return: 'returned_to_supervisor',
    manager_direct_entry: 'manager_in_progress',
    end_manager_approved: 'manager_approved',
  };
  return map[node] ?? null;
}

export function gradeFlowBusinessStateFromView(view: InstanceView | null): string | null {
  if (!view) return null;
  return nodeBusinessStateFromView(str(view.instance.currentNode), view);
}

export async function applyGradeProfileMirrorFromView(
  profileId: string,
  view: InstanceView | null,
): Promise<ClassGradeProfileRow | null> {
  if (!view) return findClassGradeProfileById(profileId);

  const existing = await findClassGradeProfileById(profileId);
  if (!existing) return null;

  const node = str(view.instance.currentNode);
  const runtimeStatus = str(view.instance.status);

  if (isClassGradeFinalLocked(existing.workflow_status)) {
    await query(
      `UPDATE internship.class_grade_profiles SET
         flow_key = COALESCE(flow_key, $2),
         flow_instance_id = COALESCE(flow_instance_id, $3),
         current_node = CASE WHEN $4 = 'end_manager_approved' THEN $4 ELSE current_node END,
         flow_business_state = 'manager_approved',
         updated_at = NOW()
       WHERE id = $1::uuid`,
      [profileId, GRADE_SUBMISSION_FLOW_KEY, view.instance.id, node],
    );
    return findClassGradeProfileById(profileId);
  }

  const workflowStatus = gradeWorkflowStatusFromView(node, runtimeStatus, existing);
  const flowBusinessState = gradeFlowBusinessStateFromView(view) ?? workflowStatus;

  await query(
    `UPDATE internship.class_grade_profiles SET
       flow_key = $2,
       flow_instance_id = $3,
       current_node = $4,
       flow_business_state = $5,
       workflow_status = $6,
       updated_at = NOW()
     WHERE id = $1::uuid`,
    [
      profileId,
      GRADE_SUBMISSION_FLOW_KEY,
      view.instance.id,
      node,
      flowBusinessState,
      workflowStatus,
    ],
  );

  return findClassGradeProfileById(profileId);
}
