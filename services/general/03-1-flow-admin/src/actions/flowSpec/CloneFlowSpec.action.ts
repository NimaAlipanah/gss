import { flowSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { canonicalizeFlowSpecEntity } from './canonicalizeFlowSpec.js';

export interface CloneFlowSpecInput {
  workspaceId?: string;
  id: string;
  createdBy?: string;
}

export interface CloneFlowSpecResult {
  flowSpec: FlowSpec | null;
  success: boolean;
  error?: string;
}

export async function cloneFlowSpec(input: CloneFlowSpecInput): Promise<CloneFlowSpecResult> {
  const { workspaceId, id, createdBy } = input;

  const existing = await flowSpecRepository.findById(id, workspaceId);
  if (!existing) {
    return {
      flowSpec: null,
      success: false,
      error: 'فلو یافت نشد',
    };
  }

  const newVersion = await flowSpecRepository.getNextVersion(existing.key, workspaceId);

  const flowSpec = await flowSpecRepository.create({
    workspaceId: existing.workspaceId,
    key: existing.key,
    version: newVersion,
    name: existing.name,
    description: existing.description,
    spec: existing.spec,
    createdBy: createdBy || 'system',
  });

  return {
    flowSpec: canonicalizeFlowSpecEntity(flowSpec),
    success: true,
  };
}
