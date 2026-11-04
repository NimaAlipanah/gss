import { advanceInstance } from '../actions/flowInstance/AdvanceInstance.action.js';
import { flowInstanceRepository } from '../repositories/index.js';
import { ensureOpenFormTask, PASS_THROUGH_NODE_TYPES } from './ensureOpenFormTask.js';

export interface PumpThroughPassThroughInput {
  instanceId: string;
  expectedWorkspaceId: string;
  flowNodes: Record<string, { type?: string; formKey?: string; assignedRole?: string; config?: { formKey?: string; assignedRole?: string } }>;
  actorUserId?: string;
  actorRole?: string;
  maxSteps?: number;
}

export interface PumpThroughPassThroughResult {
  currentNode: string;
  status: string;
  pumpedSteps: number;
}

/**
 * پس از submit-form، اگر نود بعدی task.send و مشابه باشد، با advance تا رسیدن به task.form پیش می‌رود
 * و task کارتابل نقش‌محور را می‌سازد (مثل مسیر permit_request → notify → region_review در کارورزی).
 */
export async function pumpThroughPassThroughNodes(
  input: PumpThroughPassThroughInput,
): Promise<PumpThroughPassThroughResult> {
  const { instanceId, expectedWorkspaceId, flowNodes, actorUserId, actorRole, maxSteps = 30 } = input;

  const inst0 = await flowInstanceRepository.findById(instanceId);
  if (!inst0) {
    return { currentNode: '', status: '', pumpedSteps: 0 };
  }

  let currentNode = inst0.currentNode;
  let status = String(inst0.status || 'ACTIVE');
  let pumpedSteps = 0;

  for (let step = 0; step < maxSteps; step++) {
    const nodeDef = flowNodes[currentNode];
    if (!nodeDef) break;
    if (nodeDef.type === 'task.form' || nodeDef.type === 'task.end') break;
    if (!nodeDef.type || !PASS_THROUGH_NODE_TYPES.has(nodeDef.type)) break;

    const adv = await advanceInstance({
      instanceId,
      expectedWorkspaceId,
      actorUserId,
      actorRole,
    });
    if (!adv.success || !adv.newNode) break;

    currentNode = adv.newNode;
    if (adv.instance && typeof adv.instance.status === 'string') {
      status = adv.instance.status;
    }
    pumpedSteps += 1;
  }

  const landedDef = flowNodes[currentNode];
  if (status === 'ACTIVE') {
    await ensureOpenFormTask(instanceId, currentNode, landedDef);
  }

  return { currentNode, status, pumpedSteps };
}
