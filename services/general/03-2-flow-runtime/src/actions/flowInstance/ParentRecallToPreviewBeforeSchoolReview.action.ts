import {
  flowInstanceHistoryRepository,
  flowInstanceRepository,
  flowSpecRepository,
  taskInstanceRepository,
} from '../../repositories/index.js';

const SCHOOL_MANAGER_REVIEW_FORM_KEY = 'pre_registration.school_manager_review';
const PARENT_PREVIEW_FORM_KEY = 'pre_registration.wizard_07_preview';

const PREVIEW_CONFIRMATION_FIELD_IDS = [
  'previewFatherConfirmed',
  'previewMotherConfirmed',
  'previewStudentConfirmed',
  'previewParentsConfirmed',
  'previewSchoolConfirmed',
  'previewAddressConfirmed',
  'previewAllConfirmed',
  'canContinueWithoutPayment',
  'submitRegistrationRequest',
] as const;

function clearPreviewStepConfirmations(fd: Record<string, unknown>): Record<string, unknown> {
  const out = { ...fd };
  for (const id of PREVIEW_CONFIRMATION_FIELD_IDS) {
    if (Object.prototype.hasOwnProperty.call(out, id)) {
      out[id] = false;
    }
  }
  return out;
}

export type ParentRecallToPreviewBeforeSchoolReviewInput = {
  instanceId: string;
  expectedWorkspaceId: string;
  userId?: string;
};

export type ParentRecallToPreviewBeforeSchoolReviewResult = {
  success: boolean;
  currentNode?: string;
  error?: string;
  code?: string;
};

export async function parentRecallToPreviewBeforeSchoolReview(
  input: ParentRecallToPreviewBeforeSchoolReviewInput,
): Promise<ParentRecallToPreviewBeforeSchoolReviewResult> {
  const instance = await flowInstanceRepository.findById(input.instanceId);
  if (!instance) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.workspaceId !== input.expectedWorkspaceId) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.status !== 'ACTIVE') {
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
  const curId = instance.currentNode ?? '';
  const curDef = nodes[curId];
  const curFk = curDef?.formKey ?? curDef?.config?.formKey;
  const curRole = curDef?.assignedRole ?? curDef?.config?.assignedRole;
  if (
    curDef?.type !== 'task.form' ||
    curRole !== 'SCHOOL_MANAGER' ||
    curFk !== SCHOOL_MANAGER_REVIEW_FORM_KEY
  ) {
    return {
      success: false,
      error: 'پرونده در مرحلهٔ بررسی مدیر مدرسه نیست',
      code: 'NOT_AT_SCHOOL_MANAGER_REVIEW',
    };
  }

  let previewNodeId: string | null = null;
  for (const [nid, def] of Object.entries(nodes)) {
    if (!def || def.type !== 'task.form') continue;
    const fk = def.formKey ?? def.config?.formKey;
    if (fk === PARENT_PREVIEW_FORM_KEY) {
      previewNodeId = nid;
      break;
    }
  }
  if (!previewNodeId) {
    return { success: false, error: 'نود پیش‌نمایش والد در فلو یافت نشد', code: 'PREVIEW_NODE_NOT_FOUND' };
  }

  const ctx = (instance.runtimeContext || {}) as Record<string, any>;
  const fd =
    ctx.formData && typeof ctx.formData === 'object' && !Array.isArray(ctx.formData)
      ? clearPreviewStepConfirmations(ctx.formData as Record<string, unknown>)
      : {};
  const newCtx = {
    ...ctx,
    formData: fd,
    parentRecallToPreviewBeforeSchoolReviewAt: new Date().toISOString(),
  };

  await taskInstanceRepository.markDoneByInstanceAndNode(instance.id, curId);
  await flowInstanceRepository.updateCurrentNode(instance.id, previewNodeId, newCtx);

  await flowInstanceHistoryRepository.create({
    instanceId: instance.id,
    fromNode: curId,
    toNode: previewNodeId,
    action: 'PARENT_RECALL_PREVIEW_BEFORE_SCHOOL_REVIEW',
    actorId: input.userId || 'parent',
    actorRole: 'PARENT',
    data: {},
  });

  const previewDef = nodes[previewNodeId];
  const taskKey = previewDef?.formKey ?? PARENT_PREVIEW_FORM_KEY;
  const assignedRole = previewDef?.assignedRole ?? previewDef?.config?.assignedRole ?? 'PARENT';
  await taskInstanceRepository.upsert({
    instanceId: instance.id,
    nodeId: previewNodeId,
    taskKey,
    assignedRole: assignedRole || 'PARENT',
    status: 'OPEN',
  });

  return { success: true, currentNode: previewNodeId };
}
