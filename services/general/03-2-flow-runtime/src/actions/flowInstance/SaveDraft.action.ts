import { flowInstanceRepository } from '../../repositories/index.js';
import { FlowInstance } from '../../models/index.js';

export interface SaveDraftInput {
  instanceId: string;
  expectedWorkspaceId: string;
  formData: Record<string, unknown>;
  userId?: string;
}

export interface SaveDraftResult {
  instance: FlowInstance | null;
  savedAt: string;
  success: boolean;
  error?: string;
}

export async function saveDraft(input: SaveDraftInput): Promise<SaveDraftResult> {
  const { instanceId, expectedWorkspaceId, formData, userId } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return {
      instance: null,
      savedAt: '',
      success: false,
      error: 'فرایند یافت نشد',
    };
  }

  if (instance.workspaceId !== expectedWorkspaceId) {
    return {
      instance: null,
      savedAt: '',
      success: false,
      error: 'فرایند یافت نشد',
    };
  }

  const currentContext = (instance.runtimeContext || {}) as Record<string, any>;
  const updatedContext = {
    ...currentContext,
    formData: {
      ...(currentContext.formData || {}),
      ...formData,
    },
    lastDraftSave: {
      userId,
      savedAt: new Date().toISOString(),
    },
  };

  await flowInstanceRepository.update(instanceId, {
    runtimeContext: updatedContext,
  });

  const savedAt = new Date().toISOString();

  return {
    instance,
    savedAt,
    success: true,
  };
}
