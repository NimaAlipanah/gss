import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface CreateFormSpecInput {
  workspaceId: string;
  key: string;
  spec: {
    name?: string;
    description?: string;
    sections?: unknown[];
    [key: string]: unknown;
  };
  domain?: string;
  createdBy?: string;
}

export interface CreateFormSpecResult {
  formSpec: FormSpec;
  success: boolean;
  error?: string;
}

export async function createFormSpec(input: CreateFormSpecInput): Promise<CreateFormSpecResult> {
  const { workspaceId, key, spec, domain, createdBy } = input;

  if (!key || !spec) {
    return {
      formSpec: null as any,
      success: false,
      error: 'key و spec الزامی هستند',
    };
  }

  try {
    const formSpec = await formSpecRepository.create({
      workspaceId,
      key,
      spec,
      domain: domain || 'default',
      name: spec.name || key,
      description: spec.description || null,
      createdBy: createdBy || 'system',
    });

    return {
      formSpec,
      success: true,
    };
  } catch (error: any) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return {
        formSpec: null as any,
        success: false,
        error: 'فرم با این کلید قبلاً وجود دارد',
      };
    }
    throw error;
  }
}
