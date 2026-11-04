import {
  flowInstanceHistoryRepository,
  flowInstanceRepository,
  flowSpecRepository,
  taskInstanceRepository,
} from '../../repositories/index.js';
import {
  canReopenFlowInstanceForParentSchoolRetry,
  clearSchoolSelectionFromFormData,
  findSchoolSelectionNodeId,
  mustReactivateFlowInstanceForParentSchoolRetry,
  PREREG_SCHOOL_SELECTION_FORM_KEY,
} from './parentRetryAfterSchoolRejectLogic.js';

export type ParentRetryAfterSchoolRejectInput = {
  instanceId: string;
  expectedWorkspaceId: string;
  userId?: string;
};

export type ParentRetryAfterSchoolRejectResult = {
  success: boolean;
  currentNode?: string;
  reactivated?: boolean;
  error?: string;
  code?: string;
};

/**
 * پس از رد پرونده توسط مدیر مدرسه: بازگردانی فلو به گام انتخاب مدرسه.
 * اگر نمونه به‌خاطر شاخه REJECT به COMPLETED/CANCELLED رفته باشد، دوباره ACTIVE می‌شود.
 */
export async function parentRetryAfterSchoolReject(
  input: ParentRetryAfterSchoolRejectInput,
): Promise<ParentRetryAfterSchoolRejectResult> {
  const instance = await flowInstanceRepository.findById(input.instanceId);
  if (!instance) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.workspaceId !== input.expectedWorkspaceId) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (!canReopenFlowInstanceForParentSchoolRetry(instance.status)) {
    return { success: false, error: 'فرایند فعال نیست', code: 'INSTANCE_NOT_ACTIVE' };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return { success: false, error: 'تعریف فلو یافت نشد', code: 'FLOW_SPEC_NOT_FOUND' };
  }

  const nodes = (flowSpec.spec as { nodes?: Record<string, any> }).nodes ?? {};
  const targetNodeId = findSchoolSelectionNodeId(nodes);
  if (!targetNodeId) {
    return { success: false, error: 'نود انتخاب مدرسه در فلو یافت نشد', code: 'SCHOOL_NODE_NOT_FOUND' };
  }

  const ctx = (instance.runtimeContext || {}) as Record<string, any>;
  const prevFd =
    ctx.formData && typeof ctx.formData === 'object' ? (ctx.formData as Record<string, unknown>) : {};
  const fd = clearSchoolSelectionFromFormData(prevFd);

  const newCtx = {
    ...ctx,
    formData: fd,
    parentRetryAfterSchoolRejectAt: new Date().toISOString(),
  };

  const reactivated = mustReactivateFlowInstanceForParentSchoolRetry(instance.status);
  if (reactivated) {
    await flowInstanceRepository.update(instance.id, {
      currentNode: targetNodeId,
      runtimeContext: newCtx,
      status: 'ACTIVE',
    });
  } else {
    await flowInstanceRepository.updateCurrentNode(instance.id, targetNodeId, newCtx);
  }

  await flowInstanceHistoryRepository.create({
    instanceId: instance.id,
    fromNode: instance.currentNode,
    toNode: targetNodeId,
    action: 'PARENT_RETRY_SCHOOL',
    actorId: input.userId || 'parent',
    actorRole: 'PARENT',
    data: reactivated ? { reactivatedFrom: instance.status } : {},
  });

  const nodeDef = nodes[targetNodeId];
  const taskKey = nodeDef?.formKey ?? PREREG_SCHOOL_SELECTION_FORM_KEY;
  const assignedRole = nodeDef?.assignedRole ?? nodeDef?.config?.assignedRole ?? 'PARENT';
  await taskInstanceRepository.upsert({
    instanceId: instance.id,
    nodeId: targetNodeId,
    taskKey,
    assignedRole: assignedRole || 'PARENT',
    status: 'OPEN',
  });

  return { success: true, currentNode: targetNodeId, reactivated };
}
