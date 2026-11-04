import { flowSpecRepository, ruleSpecRepository, taskSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { canonicalizeFlowSpecEntity } from './canonicalizeFlowSpec.js';
import { normalizeFlowSpecForPersistence } from './flowSpecPersistence.js';

export interface UpdateFlowSpecInput {
  workspaceId?: string;
  id: string;
  spec: {
    name?: string;
    description?: string;
    domain?: string;
    nodes?: Record<string, unknown>;
    [key: string]: unknown;
  };
  domain?: string;
}

export interface UpdateFlowSpecResult {
  flowSpec: FlowSpec | null;
  success: boolean;
  error?: string;
}

export async function updateFlowSpec(input: UpdateFlowSpecInput): Promise<UpdateFlowSpecResult> {
  const { workspaceId, id, spec, domain } = input;
  const normalizedSpec = await normalizeFlowSpecForPersistence(spec as Record<string, unknown>, {
    ruleSpecRepository,
    taskSpecRepository,
  });
  const payload: Parameters<typeof flowSpecRepository.updateDraft>[1] = {
    spec: normalizedSpec,
    name: (normalizedSpec.name as string | undefined) ?? undefined,
    description: (normalizedSpec.description as string | undefined) ?? undefined,
  };
  if (domain !== undefined) {
    payload.domain = domain;
  }

  const [affectedCount, affectedRows] = await flowSpecRepository.updateDraft(id, payload, workspaceId);

  if (affectedCount === 0) {
    return {
      flowSpec: null,
      success: false,
      error: 'فلو یافت نشد یا قابل ویرایش نیست',
    };
  }

  return {
    flowSpec: canonicalizeFlowSpecEntity(affectedRows[0]),
    success: true,
  };
}
