import { flowInstanceRepository } from '../../repositories/index.js';
import type { FlowInstance } from '../../models/index.js';

export interface GetInstancesForGuardianInput {
  workspaceId: string;
  guardianRowId: string;
  /** اگر خالی باشد، همهٔ فلوهایی که flowKey با `pre_registration.` شروع می‌شود */
  flowKeys?: string[];
}

export interface GetInstancesForGuardianResult {
  instances: FlowInstance[];
}

export async function getInstancesForGuardian(
  input: GetInstancesForGuardianInput,
): Promise<GetInstancesForGuardianResult> {
  const { workspaceId, guardianRowId, flowKeys } = input;
  const keys = Array.isArray(flowKeys) ? flowKeys.filter(Boolean) : [];
  const instances = await flowInstanceRepository.findForGuardianStudentPreReg(guardianRowId, keys, workspaceId);
  return { instances };
}
