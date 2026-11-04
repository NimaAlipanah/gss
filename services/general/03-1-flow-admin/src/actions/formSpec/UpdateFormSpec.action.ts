import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface UpdateFormSpecInput {
  workspaceId?: string;
  id: string;
  spec: {
    name?: string;
    description?: string;
    sections?: unknown[];
    [key: string]: unknown;
  };
}

export interface UpdateFormSpecResult {
  formSpec: FormSpec | null;
  success: boolean;
  error?: string;
}

export async function updateFormSpec(input: UpdateFormSpecInput): Promise<UpdateFormSpecResult> {
  const { id, spec } = input;

  const [affectedCount, affectedRows] = await formSpecRepository.updateDraft(id, {
    spec,
    name: spec.name,
    description: spec.description,
  }, input.workspaceId);

  if (affectedCount === 0) {
    return {
      formSpec: null,
      success: false,
      error: 'فرم یافت نشد یا قابل ویرایش نیست',
    };
  }

  return {
    formSpec: affectedRows[0],
    success: true,
  };
}
