import { formSpecRepository } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface GetFormSpecInput {
  id?: string;
  /** برای جستجو با key الزامی است */
  workspaceId?: string;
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
    formSpec = await formSpecRepository.findById(input.id);
  } else if (input.key) {
    const ws = input.workspaceId;
    if (!ws) {
      formSpec = null;
    } else if (input.version) {
      formSpec = await formSpecRepository.findByKeyAndVersion(ws, input.key, input.version);
    } else if (input.published) {
      formSpec = await formSpecRepository.findLatestPublished(ws, input.key);
    } else {
      formSpec = await formSpecRepository.findByKey(ws, input.key);
    }
  }

  return {
    formSpec,
    found: formSpec !== null,
  };
}
