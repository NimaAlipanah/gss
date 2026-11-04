import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface GetFormSpecInput {
  workspaceId?: string;
  id?: string;
  key?: string;
  version?: number;
  published?: boolean;
}

export interface GetFormSpecResult {
  formSpec: FormSpec | null;
  found: boolean;
}

export async function getFormSpec(input: GetFormSpecInput): Promise<GetFormSpecResult> {
  let formSpec: FormSpec | null = null;

  if (input.id) {
    formSpec = await formSpecRepository.findById(input.id, input.workspaceId);
  } else if (input.key) {
    if (input.version) {
      formSpec = await formSpecRepository.findByKeyAndVersion(input.key, input.version, input.workspaceId);
    } else if (input.published) {
      formSpec = await formSpecRepository.findLatestPublished(input.key, input.workspaceId);
    } else {
      formSpec = await formSpecRepository.findByKey(input.key, input.workspaceId);
    }
  }

  return {
    formSpec,
    found: formSpec !== null,
  };
}
