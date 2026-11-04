import flowSpecRepository from '../repositories/FlowSpec.repository.js';

export interface FlowSpecMeta {
  roles?: Record<string, string>;
  /** نقش IAM (roleSpec قبل از @) → assigned_role داخلی فلو */
  iamRoleBindings?: Record<string, string>;
}

const WORKSPACE_INDEX_TTL_MS = 60_000;

type WorkspaceBindingIndex = Map<string, string>;

const workspaceBindingCache = new Map<string, { expiresAt: number; index: WorkspaceBindingIndex }>();

/** roleSpec از نوتیشن IAM؛ مثلاً apps.myprofile.roles.tech-specialist@IR2O2 → apps.myprofile.roles.tech-specialist */
export function extractRoleSpecFromIamNotation(iamNotation: string): string {
  const raw = String(iamNotation ?? '').trim();
  if (!raw) return '';
  const at = raw.indexOf('@');
  return at >= 0 ? raw.slice(0, at).trim() : raw;
}

export function metaFromFlowSpec(spec: unknown): FlowSpecMeta {
  if (!spec || typeof spec !== 'object') return {};
  const meta = (spec as { meta?: FlowSpecMeta }).meta;
  return meta && typeof meta === 'object' ? meta : {};
}

/** نگاشت یک roleSpec با meta.roles / meta.iamRoleBindings اسپک فلو */
export function resolveRoleSpecFromFlowMeta(roleSpec: string, meta: FlowSpecMeta): string | null {
  if (!roleSpec) return null;

  const bindings = meta.iamRoleBindings;
  if (bindings && typeof bindings === 'object') {
    const bound = bindings[roleSpec];
    if (bound != null && String(bound).trim()) return String(bound).trim();
  }

  const roles = meta.roles;
  if (roles && typeof roles === 'object' && Object.prototype.hasOwnProperty.call(roles, roleSpec)) {
    return roleSpec;
  }

  return null;
}

async function getWorkspaceBindingIndex(workspaceId: string): Promise<WorkspaceBindingIndex> {
  const cached = workspaceBindingCache.get(workspaceId);
  if (cached && cached.expiresAt > Date.now()) return cached.index;

  const index: WorkspaceBindingIndex = new Map();
  const rows = await flowSpecRepository.findAllPublishedForWorkspace(workspaceId);
  const seenFlowKeys = new Set<string>();

  for (const row of rows) {
    if (seenFlowKeys.has(row.key)) continue;
    seenFlowKeys.add(row.key);

    const meta = metaFromFlowSpec(row.spec);
    const bindings = meta.iamRoleBindings;
    if (!bindings || typeof bindings !== 'object') continue;

    for (const [iamRole, flowRole] of Object.entries(bindings)) {
      const iam = String(iamRole).trim();
      const flow = String(flowRole ?? '').trim();
      if (!iam || !flow) continue;
      if (!index.has(iam)) index.set(iam, flow);
    }
  }

  workspaceBindingCache.set(workspaceId, {
    expiresAt: Date.now() + WORKSPACE_INDEX_TTL_MS,
    index,
  });
  return index;
}

export function invalidateFlowRoleBindingCache(workspaceId?: string): void {
  if (workspaceId) workspaceBindingCache.delete(workspaceId);
  else workspaceBindingCache.clear();
}

/**
 * IAM notation → assigned_role داخلی task_instances.
 * اول از meta.iamRoleBindings / meta.roles اسپک فلو (با flowKey اگر داده شده)،
 * سپس از ایندکس workspace؛ در نهایت pass-through roleSpec.
 */
export async function resolveFlowRoleFromIam(
  workspaceId: string,
  iamNotation: string,
  flowKey?: string | null,
): Promise<string> {
  const roleSpec = extractRoleSpecFromIamNotation(iamNotation);
  if (!roleSpec) return '';

  const trimmedFlowKey = flowKey != null ? String(flowKey).trim() : '';
  if (trimmedFlowKey) {
    const row = await flowSpecRepository.findLatestPublished(workspaceId, trimmedFlowKey);
    if (row?.spec) {
      const fromSpec = resolveRoleSpecFromFlowMeta(roleSpec, metaFromFlowSpec(row.spec));
      if (fromSpec) return fromSpec;
    }
  }

  const fromWorkspace = (await getWorkspaceBindingIndex(workspaceId)).get(roleSpec);
  if (fromWorkspace) return fromWorkspace;

  return roleSpec;
}
