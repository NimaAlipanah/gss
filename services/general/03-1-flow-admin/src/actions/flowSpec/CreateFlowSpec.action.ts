import { flowSpecRepository, ruleSpecRepository, taskSpecRepository } from '../../repositories/index.js';
import { FlowSpec } from '../../models/index.js';
import { canonicalizeFlowSpecEntity } from './canonicalizeFlowSpec.js';
import { normalizeFlowSpecForPersistence } from './flowSpecPersistence.js';

export interface CreateFlowSpecInput {
  workspaceId: string;
  key: string;
  spec: {
    name?: string;
    description?: string;
    nodes?: Record<string, unknown>;
    [key: string]: unknown;
  };
  domain?: string;
  createdBy?: string;
}

export interface CreateFlowSpecResult {
  flowSpec: FlowSpec;
  success: boolean;
  error?: string;
}

export async function createFlowSpec(input: CreateFlowSpecInput): Promise<CreateFlowSpecResult> {
  const { workspaceId, key, spec, domain, createdBy } = input;

  if (!key || !spec) {
    return {
      flowSpec: null as any,
      success: false,
      error: 'key و spec الزامی هستند',
    };
  }

  try {
    const normalizedSpec = await normalizeFlowSpecForPersistence(spec as Record<string, unknown>, {
      ruleSpecRepository,
      taskSpecRepository,
    });

    const flowSpec = await flowSpecRepository.create({
      workspaceId,
      key,
      spec: normalizedSpec,
      domain: domain || 'default',
      name: (normalizedSpec.name as string | undefined) || key,
      description: (normalizedSpec.description as string | undefined) || null,
      createdBy: createdBy || 'system',
    });

    return {
      flowSpec: canonicalizeFlowSpecEntity(flowSpec),
      success: true,
    };
  } catch (error: any) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return {
        flowSpec: null as any,
        success: false,
        error: 'فلو با این کلید قبلاً وجود دارد',
      };
    }
    throw error;
  }
}
