import { flowInstanceRepository, flowSpecRepository } from '../../repositories/index.js';
import { ensureOpenFormTask } from '../../utils/ensureOpenFormTask.js';
import { pumpThroughPassThroughNodes } from '../../utils/pumpThroughPassThroughNodes.js';

export interface EnsureHumanTaskInput {
  instanceId: string;
  expectedWorkspaceId: string;
}

export interface EnsureHumanTaskResult {
  success: boolean;
  currentNode?: string;
  status?: string;
  pumpedSteps?: number;
  error?: string;
  code?: string;
}

/**
 * اطمینان از وجود task باز برای نود انسانی فعلی — پمپ روی task.send و سپس upsert task.form.
 * برای تعمیر پرونده‌های گیرکرده و پس از submit مدیر هنرستان (لایهٔ اطمینان).
 */
export async function ensureHumanTaskForInstance(
  input: EnsureHumanTaskInput,
): Promise<EnsureHumanTaskResult> {
  const { instanceId, expectedWorkspaceId } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return { success: false, error: 'نمونه یافت نشد', code: 'NOT_FOUND' };
  }
  if (instance.workspaceId !== expectedWorkspaceId) {
    return { success: false, error: 'نمونه یافت نشد', code: 'NOT_FOUND' };
  }
  if (instance.status !== 'ACTIVE') {
    return {
      success: true,
      currentNode: instance.currentNode,
      status: instance.status,
      pumpedSteps: 0,
    };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec?.spec || typeof flowSpec.spec !== 'object') {
    return { success: false, error: 'فلو یافت نشد', code: 'FLOW_NOT_FOUND' };
  }

  const nodes = (flowSpec.spec as { nodes?: Record<string, { type?: string; formKey?: string; assignedRole?: string; config?: { formKey?: string; assignedRole?: string } }> })
    .nodes;
  if (!nodes) {
    return { success: false, error: 'ساختار فلو نامعتبر است', code: 'INVALID_SPEC' };
  }

  const pumped = await pumpThroughPassThroughNodes({
    instanceId,
    expectedWorkspaceId,
    flowNodes: nodes,
    maxSteps: 30,
  });

  return {
    success: true,
    currentNode: pumped.currentNode || instance.currentNode,
    status: pumped.status || instance.status,
    pumpedSteps: pumped.pumpedSteps,
  };
}
