import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface RevertFormSpecToDraftInput {
  workspaceId?: string;
  id: string;
}

export interface RevertFormSpecToDraftResult {
  formSpec: FormSpec | null;
  success: boolean;
  error?: string;
}

export async function revertFormSpecToDraft(input: RevertFormSpecToDraftInput): Promise<RevertFormSpecToDraftResult> {
  const { id } = input;

  const existing = await formSpecRepository.findById(id, input.workspaceId);
  if (!existing) {
    return {
      formSpec: null,
      success: false,
      error: 'فرم یافت نشد',
    };
  }

  if (existing.status === 'DRAFT') {
    return {
      formSpec: null,
      success: false,
      error: 'فرم در حال حاضر پیش‌نویس است',
    };
  }

  const nextVersion = await formSpecRepository.getNextVersion(existing.key, input.workspaceId);

  const newFormSpec = await formSpecRepository.create({
    workspaceId: existing.workspaceId,
    key: existing.key,
    version: nextVersion,
    name: existing.name,
    description: existing.description,
    domain: existing.domain,
    spec: existing.spec,
    status: 'DRAFT',
    createdBy: existing.createdBy,
  });

  return {
    formSpec: newFormSpec,
    success: true,
  };
}
