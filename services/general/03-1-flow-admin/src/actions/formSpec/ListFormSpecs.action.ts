import { formSpecRepository, FormSpecFilterOptions, PaginatedResult } from '../../repositories/index.js';
import { FormSpec } from '../../models/index.js';

export interface ListFormSpecsInput {
  workspaceId?: string;
  status?: string;
  domain?: string;
  page?: number;
  limit?: number;
}

export async function listFormSpecs(input: ListFormSpecsInput): Promise<PaginatedResult<FormSpec>> {
  const options: FormSpecFilterOptions = {
    workspaceId: input.workspaceId,
    status: input.status as any,
    domain: input.domain,
    page: input.page || 1,
    limit: input.limit || 20,
  };

  return formSpecRepository.findAll(options);
}
