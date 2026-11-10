import { FLOW_RUNTIME_API_BASE } from './config';
import {
  FLOW_NODE_LABELS_FA,
  LIMS_INQUIRY_FLOW_KEY,
  type LimsFlowNodeId,
} from '@/lib/limsFlowCatalog';

export interface FlowFormSpecDocument {
  key: string;
  version?: number;
  name?: string;
  description?: string | null;
  spec?: {
    sections?: Array<Record<string, unknown>>;
    decisions?: string[];
    settings?: Record<string, unknown>;
    relatedWorkflowKey?: string;
  };
}

export type FlowSpecMeta = {
  name: string;
  labels: Record<string, string>;
};

const formSpecCache = new Map<string, { at: number; value: FlowFormSpecDocument }>();
const CACHE_MS = 5 * 60_000;

function extractNodeDisplayLabelsFromFlowSpec(spec: unknown): Record<string, string> {
  const labels: Record<string, string> = { ...FLOW_NODE_LABELS_FA };
  const root = spec as { nodes?: Record<string, { id?: string; name?: string }> } | null;
  const nodes = root?.nodes;
  if (!nodes || typeof nodes !== 'object') return labels;
  for (const [id, node] of Object.entries(nodes)) {
    const name = String(node?.name ?? '').trim();
    if (name) labels[id] = name;
  }
  return labels;
}

export async function getFormSpec(
  formKey: string,
  version?: number,
  opts?: { latestAnyVersion?: boolean },
): Promise<FlowFormSpecDocument> {
  const cacheKey = `${formKey}@${version ?? (opts?.latestAnyVersion ? 'latest' : 'published')}`;
  const hit = formSpecCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const q = new URLSearchParams();
  if (version != null) q.set('version', String(version));
  else if (opts?.latestAnyVersion) q.set('mode', 'latest');

  const url = `${FLOW_RUNTIME_API_BASE}/business/forms/${encodeURIComponent(formKey)}${
    q.size ? `?${q}` : ''
  }`;
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
  const body = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: FlowFormSpecDocument;
    error?: string;
  } | null;
  if (!res.ok || !body?.ok || !body.data?.spec) {
    throw new Error(body?.error || `form spec ${formKey} unavailable`);
  }
  formSpecCache.set(cacheKey, { at: Date.now(), value: body.data });
  return body.data;
}

export const LIMS_FLOW_SPEC_FALLBACK: FlowSpecMeta = {
  name: 'چرخه عمر استعلام حقوقی',
  labels: { ...FLOW_NODE_LABELS_FA },
};

/** GET /api/v1/flow-runtime/business/flows/:flowKey/spec */
export async function fetchPublishedFlowSpecMeta(
  flowKey: string = LIMS_INQUIRY_FLOW_KEY,
  fallback: FlowSpecMeta = LIMS_FLOW_SPEC_FALLBACK,
): Promise<FlowSpecMeta> {
  const key = String(flowKey || '').trim();
  if (!key) return fallback;

  try {
    const res = await fetch(
      `${FLOW_RUNTIME_API_BASE}/business/flows/${encodeURIComponent(key)}/spec`,
      { credentials: 'include', cache: 'no-store' },
    );
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: { name?: string; spec?: unknown };
    } | null;
    if (!res.ok || !json?.ok || !json.data) return fallback;
    const name = String(json.data.name || fallback.name).trim();
    return {
      name,
      labels: extractNodeDisplayLabelsFromFlowSpec(json.data.spec ?? json.data),
    };
  } catch {
    return fallback;
  }
}

export function resolveNodeLabel(
  nodeId: LimsFlowNodeId | string,
  labels?: Record<string, string>,
): string {
  return labels?.[nodeId] || FLOW_NODE_LABELS_FA[nodeId as LimsFlowNodeId] || nodeId;
}
