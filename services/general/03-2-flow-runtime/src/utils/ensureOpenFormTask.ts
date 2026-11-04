import { taskInstanceRepository } from '../repositories/index.js';

export interface FormNodeLike {
  type?: string;
  formKey?: string;
  assignedRole?: string;
  config?: { formKey?: string; assignedRole?: string };
}

/** نودهایی که پس از submit-form باید با advance عبور داده شوند تا به task.form برسیم. */
export const PASS_THROUGH_NODE_TYPES = new Set([
  'task.send',
  'task.query',
  'task.rules',
  'task.compute',
]);

export async function ensureOpenFormTask(
  instanceId: string,
  nodeId: string,
  nodeDef: FormNodeLike | undefined,
): Promise<void> {
  if (!nodeDef || nodeDef.type !== 'task.form') return;
  const formKey = nodeDef.formKey ?? nodeDef.config?.formKey;
  const assignedRole = nodeDef.assignedRole ?? nodeDef.config?.assignedRole;
  if (!formKey) return;
  await taskInstanceRepository.upsert({
    instanceId,
    nodeId,
    taskKey: formKey,
    assignedRole: assignedRole || 'USER',
    status: 'OPEN',
  });
}
