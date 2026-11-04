import { flowSpecRepository } from '../../repositories/index.js';

export interface GetInitialFormInput {
  workspaceId: string;
  flowKey: string;
}

export interface GetInitialFormResult {
  formKey: string | null;
  formVersion?: number;
  found: boolean;
}

interface FlowDef {
  nodes: Record<string, {
    type: string;
    next?: string;
    formKey?: string;
    config?: { formKey?: string; formVersion?: number };
  }>;
  startNode?: string;
  /** workflow-studio saves this as entry point */
  initialNode?: string;
}

/**
 * اولین نود از نوع task.form قابل دسترس از نود شروع را برمی‌گرداند
 * تا اپ بتواند ورژن درست فرم را برای نمایش/پر کردن لود کند.
 */
export async function getInitialForm(input: GetInitialFormInput): Promise<GetInitialFormResult> {
  const { workspaceId, flowKey } = input;

  const flowSpec = await flowSpecRepository.findLatestPublished(workspaceId, flowKey);
  if (!flowSpec) {
    return { formKey: null, found: false };
  }

  const flowDef = flowSpec.spec as FlowDef;
  const startKey =
    flowDef.startNode ??
    flowDef.initialNode ??
    Object.keys(flowDef.nodes).find((k) => flowDef.nodes[k].type === 'task.start');

  if (!startKey || !flowDef.nodes[startKey]) {
    return { formKey: null, found: true };
  }

  let current: string | undefined = startKey;
  const visited = new Set<string>();

  while (current && !visited.has(current)) {
    visited.add(current);
    const node = flowDef.nodes[current] as { type?: string; formKey?: string; next?: string; config?: { formKey?: string; formVersion?: number } } | undefined;
    if (node?.type === 'task.form') {
      const formKey = node.formKey ?? node.config?.formKey;
      const formVersion = node.config?.formVersion;
      return { formKey: formKey ?? null, formVersion, found: true };
    }
    current = node?.next;
  }

  return { formKey: null, found: true };
}
