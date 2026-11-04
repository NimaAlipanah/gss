import type FlowSpecModel from '../../models/FlowSpec.model.js';
import flowSpecRepository from '../../repositories/FlowSpec.repository.js';

type FlowRow = InstanceType<typeof FlowSpecModel> & { domain?: string | null };

export type GetPublishedFlowSpecResult =
  | { ok: true; data: { key: string; version: number; name: string; description: string; domain: string; spec: unknown } }
  | { ok: false; code: 'FLOW_NOT_FOUND' };

export async function getPublishedFlowSpec(
  flowKey: string,
  workspaceId: string,
): Promise<GetPublishedFlowSpecResult> {
  const row = (await flowSpecRepository.findLatestPublished(workspaceId, flowKey)) as FlowRow | null;
  if (!row) {
    return { ok: false, code: 'FLOW_NOT_FOUND' };
  }
  return {
    ok: true,
    data: {
      key: row.key,
      version: row.version,
      name: String(row.name ?? row.key),
      description: String(row.description ?? ''),
      domain: String(row.domain ?? ''),
      spec: row.spec,
    },
  };
}
