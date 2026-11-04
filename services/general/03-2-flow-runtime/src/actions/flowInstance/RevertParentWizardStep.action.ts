import {
  flowInstanceRepository,
  flowSpecRepository,
  flowInstanceHistoryRepository,
  taskInstanceRepository,
} from '../../repositories/index.js';
import { FlowInstance } from '../../models/index.js';
import {
  collectParentFormSteps,
  parentJourneyActiveIndex,
  type FlowSpecBody,
} from '../../utils/parentWizardPath.js';

export interface RevertParentWizardStepInput {
  instanceId: string;
  expectedWorkspaceId: string;
  userId?: string;
  userRole?: string;
}

export interface RevertParentWizardStepResult {
  success: boolean;
  instance?: FlowInstance | null;
  previousNode?: string;
  currentNode?: string;
  error?: string;
  code?: string;
}

type FlowDefNode = {
  type?: string;
  formKey?: string;
  assignedRole?: string;
  config?: { formKey?: string; assignedRole?: string };
};

export async function revertParentWizardStep(
  input: RevertParentWizardStepInput,
): Promise<RevertParentWizardStepResult> {
  const { instanceId, expectedWorkspaceId, userId, userRole } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return {
      success: false,
      error: 'فرایند یافت نشد',
      code: 'INSTANCE_NOT_FOUND',
    };
  }

  if (instance.workspaceId !== expectedWorkspaceId) {
    return {
      success: false,
      error: 'فرایند یافت نشد',
      code: 'INSTANCE_NOT_FOUND',
    };
  }

  if (instance.status !== 'ACTIVE') {
    return {
      success: false,
      error: 'فرایند فعال نیست',
      code: 'INSTANCE_NOT_ACTIVE',
    };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return {
      success: false,
      error: 'تعریف فلو یافت نشد',
      code: 'FLOW_SPEC_NOT_FOUND',
    };
  }

  const spec = flowSpec.spec as FlowSpecBody;
  const ctx = (instance.runtimeContext || {}) as Record<string, unknown>;
  const formData =
    ctx.formData && typeof ctx.formData === 'object'
      ? (ctx.formData as Record<string, unknown>)
      : undefined;
  const steps = collectParentFormSteps(spec, formData);
  if (steps.length === 0) {
    return {
      success: false,
      error: 'مسیر ویزارد والد در این فلو تعریف نشده است',
      code: 'NO_PARENT_STEPS',
    };
  }

  const idx = parentJourneyActiveIndex(spec, instance.currentNode, formData);
  if (idx <= 0) {
    return {
      success: false,
      error: 'در اولین گام ویزارد هستید',
      code: 'ALREADY_FIRST_PARENT_STEP',
    };
  }

  const targetNodeId = steps[idx - 1]!.nodeId;
  const fromNode = instance.currentNode;

  await flowInstanceRepository.update(instanceId, {
    currentNode: targetNodeId,
  });

  await flowInstanceHistoryRepository.create({
    instanceId,
    fromNode,
    toNode: targetNodeId,
    action: 'REVERT_PARENT_WIZARD',
    actorId: userId || 'parent',
    actorRole: userRole || 'PARENT',
    data: {},
  });

  const flowDef = flowSpec.spec as { nodes?: Record<string, FlowDefNode> };
  const targetNodeDef = flowDef.nodes?.[targetNodeId];
  if (targetNodeDef?.type === 'task.form') {
    const nextFormKey = targetNodeDef.formKey ?? targetNodeDef.config?.formKey;
    const nextAssignedRole = targetNodeDef.assignedRole ?? targetNodeDef.config?.assignedRole;
    if (nextFormKey) {
      await taskInstanceRepository.upsert({
        instanceId,
        nodeId: targetNodeId,
        taskKey: nextFormKey,
        assignedRole: nextAssignedRole || 'PARENT',
        status: 'OPEN',
      });
    }
  }

  const updated = await flowInstanceRepository.findById(instanceId);

  return {
    success: true,
    instance: updated,
    previousNode: fromNode,
    currentNode: targetNodeId,
  };
}
