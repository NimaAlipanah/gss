import '../loadEnv.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { extractIamRoleSpec } from './iamRoleMap.js';
import { isInternshipAppManager } from './hqAccess.js';

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://127.0.0.1:4021').replace(/\/+$/, '');
const FLOW_BUSINESS = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/business`;

export const INTERNSHIP_FLOW_KEY =
  process.env.INTERNSHIP_FLOW_KEY || 'internship.request.approval.v1';

export const INTERNSHIP_SUBJECT_TYPE = 'INTERNSHIP_PERMIT';

/** کلید legacy API/DB — region | province | hq */
export type LegacyStageKey = 'region' | 'province' | 'hq';

const INTERNSHIP_APP_ROLE_PREFIX = 'apps.internship.roles.';
const APP_MANAGER_FRAGMENT = 'apps.internship.roles.app-manager';
const CATALOG_TTL_MS = 60_000;

const DEFAULT_KARTABL_LEGACY_KEYS: Record<string, LegacyStageKey> = {
  region_review: 'region',
  province_review: 'province',
  hq_expert_review: 'hq',
};

const DEFAULT_REVIEW_POLICY_KEYS: Record<string, string> = {
  region_review: 'regionReview',
  province_review: 'provinceReview',
  hq_expert_review: 'hqReview',
};

const DEFAULT_KARTABL_MODULE_IDS: Record<LegacyStageKey, string> = {
  region: 'timing_kartabl',
  province: 'timing_kartabl_province',
  hq: 'timing_kartabl_hq',
};

const DEFAULT_IAM_ROLE_BINDINGS: Record<string, string> = {
  'apps.internship.roles.region-expert': 'REGION_EXPERT',
  'apps.internship.roles.province-expert': 'PROVINCE_EXPERT',
  'apps.internship.roles.hq': 'HQ_EXPERT',
};

const MANAGER_FLOW_ROLE = 'SCHOOL_MANAGER';

export interface InternshipReviewStageDto {
  nodeId: string;
  flowRole: string;
  label: string;
  formKey?: string;
  iamRoleSpecs: string[];
  /** کلید legacy — region | province | hq */
  legacyKey?: LegacyStageKey;
  /** شماره مرحله (۱=اولین بررسی کارشناس) */
  stageNumber: number;
  /** کلید gate در internshipRuntimePolicies — regionReview | provinceReview | hqReview */
  reviewPolicyKey?: string;
  /** ماژول کارتابل در internship.app_config permissions */
  kartablModuleId?: string;
}

export interface InternshipFlowCatalogDto {
  flowKey: string;
  flowVersion: number;
  flowName: string;
  iamRoleBindings: Record<string, string>;
  roleLabels: Record<string, string>;
  reviewStages: InternshipReviewStageDto[];
  managerNodeIds: string[];
  terminalNodeIds: string[];
}

type FlowNode = {
  id?: string;
  type?: string;
  name?: string;
  next?: string;
  branches?: Array<{ target?: string }>;
  config?: { assignedRole?: string; formKey?: string };
};

type FlowMeta = {
  roles?: Record<string, string>;
  iamRoleBindings?: Record<string, string>;
  kartablLegacyKeys?: Record<string, string>;
  reviewPolicyKeys?: Record<string, string>;
  kartablModuleIds?: Record<string, string>;
};

let catalogCache: { expiresAt: number; catalog: InternshipFlowCatalogDto } | null = null;

function workspaceHeaders(req?: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json' };
  const ws = req?.headers['x-workspace-id'] as string | undefined;
  if (ws != null && String(ws).trim() !== '') h['X-Workspace-Id'] = String(ws).trim();
  return h;
}

function asLegacyStageKey(value: string | undefined): LegacyStageKey | undefined {
  const v = String(value || '').trim();
  if (v === 'region' || v === 'province' || v === 'hq') return v;
  return undefined;
}

function legacyKeyForNode(nodeId: string, meta: FlowMeta): LegacyStageKey | undefined {
  const fromMeta = meta.kartablLegacyKeys?.[nodeId];
  const builtIn = DEFAULT_KARTABL_LEGACY_KEYS[nodeId];
  return asLegacyStageKey(fromMeta) ?? builtIn;
}

function reviewPolicyKeyForNode(nodeId: string, meta: FlowMeta): string | undefined {
  const fromMeta = meta.reviewPolicyKeys?.[nodeId];
  if (fromMeta) return String(fromMeta).trim() || undefined;
  return DEFAULT_REVIEW_POLICY_KEYS[nodeId];
}

function kartablModuleIdForLegacy(
  legacyKey: LegacyStageKey | undefined,
  meta: FlowMeta,
): string | undefined {
  if (!legacyKey) return undefined;
  const fromMeta = meta.kartablModuleIds?.[legacyKey];
  if (fromMeta) return String(fromMeta).trim() || undefined;
  return DEFAULT_KARTABL_MODULE_IDS[legacyKey];
}

function collectReviewNodeOrder(nodes: Record<string, FlowNode>, initialNode: string): string[] {
  const order: string[] = [];
  const visited = new Set<string>();
  const queue = [initialNode];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = nodes[id];
    if (!node) continue;

    const assignedRole = String(node.config?.assignedRole || '').trim();
    if (node.type === 'task.form' && assignedRole && assignedRole !== MANAGER_FLOW_ROLE) {
      order.push(id);
    }

    if (node.next) queue.push(String(node.next));
    if (Array.isArray(node.branches)) {
      for (const branch of node.branches) {
        if (branch?.target) queue.push(String(branch.target));
      }
    }
  }

  return order;
}

function parsePublishedFlowCatalog(payload: {
  key: string;
  version: number;
  name: string;
  spec: unknown;
}): InternshipFlowCatalogDto {
  const root = (payload.spec && typeof payload.spec === 'object'
    ? payload.spec
    : {}) as Record<string, unknown>;
  const meta = (root.meta && typeof root.meta === 'object' ? root.meta : {}) as FlowMeta;
  const nodes = (root.nodes && typeof root.nodes === 'object' ? root.nodes : {}) as Record<
    string,
    FlowNode
  >;

  const iamRoleBindings = {
    ...DEFAULT_IAM_ROLE_BINDINGS,
    ...(meta.iamRoleBindings || {}),
  };
  const roleLabels = { ...(meta.roles || {}) };

  const iamByFlowRole = new Map<string, string[]>();
  for (const [iamSpec, flowRole] of Object.entries(iamRoleBindings)) {
    const key = String(flowRole || '').trim();
    if (!key) continue;
    const list = iamByFlowRole.get(key) || [];
    list.push(String(iamSpec).trim());
    iamByFlowRole.set(key, list);
  }

  const reviewByNode = new Map<string, InternshipReviewStageDto>();
  for (const [nodeId, node] of Object.entries(nodes)) {
    if (!node || typeof node !== 'object') continue;
    if (String(node.type || '') !== 'task.form') continue;
    const assignedRole = String(node.config?.assignedRole || '').trim();
    if (!assignedRole || assignedRole === MANAGER_FLOW_ROLE) continue;

    const legacyKey = legacyKeyForNode(nodeId, meta);
    reviewByNode.set(nodeId, {
      nodeId,
      flowRole: assignedRole,
      label: String(node.name || roleLabels[assignedRole] || assignedRole),
      formKey: node.config?.formKey ? String(node.config.formKey) : undefined,
      iamRoleSpecs: iamByFlowRole.get(assignedRole) || [],
      legacyKey,
      stageNumber: 0,
      reviewPolicyKey: reviewPolicyKeyForNode(nodeId, meta),
      kartablModuleId: kartablModuleIdForLegacy(legacyKey, meta),
    });
  }

  const initialNode = String(root.initialNode || 'start');
  const orderedIds = collectReviewNodeOrder(nodes, initialNode);
  const reviewStages = orderedIds
    .map((nodeId, index) => {
      const stage = reviewByNode.get(nodeId);
      if (!stage) return null;
      return { ...stage, stageNumber: index + 1 };
    })
    .filter((stage): stage is InternshipReviewStageDto => Boolean(stage));

  for (const stage of reviewByNode.values()) {
    if (!reviewStages.some((s) => s.nodeId === stage.nodeId)) {
      reviewStages.push({
        ...stage,
        stageNumber: reviewStages.length + 1,
      });
    }
  }

  const managerNodeIds: string[] = [];
  for (const [nodeId, node] of Object.entries(nodes)) {
    if (String(node.config?.assignedRole || '').trim() === MANAGER_FLOW_ROLE) {
      managerNodeIds.push(nodeId);
    }
  }

  const terminalNodeIds = Array.isArray(root.terminalNodes)
    ? root.terminalNodes.map(String)
    : [];

  return {
    flowKey: payload.key,
    flowVersion: payload.version,
    flowName: payload.name,
    iamRoleBindings,
    roleLabels,
    reviewStages,
    managerNodeIds,
    terminalNodeIds,
  };
}

async function fetchPublishedFlowCatalog(req?: AuthenticatedRequest): Promise<InternshipFlowCatalogDto> {
  const url = `${FLOW_BUSINESS}/flows/${encodeURIComponent(INTERNSHIP_FLOW_KEY)}/spec`;
  const res = await fetch(url, {
    method: 'GET',
    headers: workspaceHeaders(req),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => null)) as
    | { ok?: boolean; data?: { key: string; version: number; name: string; spec: unknown } }
    | null;

  if (!res.ok || !json?.ok || !json.data) {
    throw new Error(
      (json as { error?: string } | null)?.error ||
        `دریافت فلو منتشرشده ناموفق بود (${res.status})`,
    );
  }

  return parsePublishedFlowCatalog(json.data);
}

export async function getInternshipFlowCatalog(
  req?: AuthenticatedRequest,
  options?: { force?: boolean },
): Promise<InternshipFlowCatalogDto> {
  const now = Date.now();
  if (!options?.force && catalogCache && catalogCache.expiresAt > now) {
    return catalogCache.catalog;
  }

  const catalog = await fetchPublishedFlowCatalog(req);
  catalogCache = { expiresAt: now + CATALOG_TTL_MS, catalog };
  return catalog;
}

export function invalidateInternshipFlowCatalogCache(): void {
  catalogCache = null;
}

export function resolveReviewStage(
  catalog: InternshipFlowCatalogDto,
  stageParam: string,
): InternshipReviewStageDto | null {
  const key = String(stageParam || '').trim();
  if (!key) return null;

  const byNode = catalog.reviewStages.find((s) => s.nodeId === key);
  if (byNode) return byNode;

  const byFlowRole = catalog.reviewStages.find((s) => s.flowRole === key);
  if (byFlowRole) return byFlowRole;

  const byLegacy = catalog.reviewStages.find((s) => s.legacyKey === key);
  if (byLegacy) return byLegacy;

  const byNumber = catalog.reviewStages.find((s) => String(s.stageNumber) === key);
  if (byNumber) return byNumber;

  return null;
}

export function reviewStageFromFlowNode(
  catalog: InternshipFlowCatalogDto,
  nodeId: string | null | undefined,
): InternshipReviewStageDto | null {
  const id = String(nodeId || '').trim();
  if (!id) return null;
  return catalog.reviewStages.find((s) => s.nodeId === id) ?? null;
}

export function reviewStageFromStageNumber(
  catalog: InternshipFlowCatalogDto,
  stageNumber: number,
): InternshipReviewStageDto | null {
  const n = Number(stageNumber);
  if (!Number.isFinite(n) || n < 1) return null;
  return catalog.reviewStages.find((s) => s.stageNumber === n) ?? null;
}

export function isInternshipAppManagerSpec(spec: string): boolean {
  const s = String(spec || '').trim().toLowerCase();
  return s === APP_MANAGER_FRAGMENT || s.endsWith('.roles.app-manager');
}

export function iamRoleToFlowRoleFromCatalog(
  catalog: InternshipFlowCatalogDto,
  roleNotation: string | null | undefined,
): string | undefined {
  if (!roleNotation || !String(roleNotation).trim()) return undefined;
  const spec = extractIamRoleSpec(roleNotation);
  if (catalog.iamRoleBindings[spec]) return catalog.iamRoleBindings[spec];

  if (spec.startsWith(INTERNSHIP_APP_ROLE_PREFIX)) {
    const leaf = spec.split('.').filter(Boolean).pop() || '';
    if (leaf === 'region-expert') return 'REGION_EXPERT';
    if (leaf === 'province-expert') return 'PROVINCE_EXPERT';
    if (leaf === 'hq') return 'HQ_EXPERT';
    if (leaf) return leaf.replace(/-/g, '_').toUpperCase();
  }

  return undefined;
}

export function reviewStagesForActiveRole(
  catalog: InternshipFlowCatalogDto,
  activeRole: string | null | undefined,
  req?: AuthenticatedRequest,
): InternshipReviewStageDto[] {
  if (req && isInternshipAppManager(req)) {
    const hq = resolveReviewStage(catalog, 'hq');
    return hq ? [hq] : [];
  }

  if (!activeRole) return [];
  const spec = extractIamRoleSpec(activeRole);
  if (isInternshipAppManagerSpec(spec)) {
    const hq = resolveReviewStage(catalog, 'hq');
    return hq ? [hq] : [];
  }

  const userFlowRole = iamRoleToFlowRoleFromCatalog(catalog, activeRole);
  if (!userFlowRole) return [];
  return catalog.reviewStages.filter((s) => s.flowRole === userFlowRole);
}

export function activeRoleCanAccessReviewStage(
  catalog: InternshipFlowCatalogDto,
  activeRole: string | null | undefined,
  stage: InternshipReviewStageDto,
  req?: AuthenticatedRequest,
): boolean {
  if (req && isInternshipAppManager(req)) return stage.legacyKey === 'hq';
  if (!activeRole) return false;
  const spec = extractIamRoleSpec(activeRole);
  if (isInternshipAppManagerSpec(spec)) return stage.legacyKey === 'hq';
  const userFlowRole = iamRoleToFlowRoleFromCatalog(catalog, activeRole);
  return Boolean(userFlowRole && userFlowRole === stage.flowRole);
}

export function flowActorRoleForReviewStage(
  catalog: InternshipFlowCatalogDto,
  stage: InternshipReviewStageDto,
): string {
  return stage.flowRole;
}

export function legacyStageKeyFromReviewStage(
  stage: InternshipReviewStageDto,
): LegacyStageKey | null {
  return stage.legacyKey ?? null;
}

/** نگاشت نود فعلی فلو به وضعیت نمایشی آیتم — از catalog منتشرشده */
export function nodeToItemState(
  catalog: InternshipFlowCatalogDto,
  node: string,
  status: string,
): { state: string; currentStage: number; isLocked: boolean } {
  if (status === 'COMPLETED') {
    if (node === 'end_issued' || node === 'end_no_permit_required') {
      return { state: 'approved_final', currentStage: 0, isLocked: true };
    }
    if (node === 'end_rejected') {
      return { state: 'rejected_at_any_stage', currentStage: 0, isLocked: true };
    }
    if (node === 'end_draft_saved') {
      return { state: 'draft_stage_1', currentStage: 1, isLocked: false };
    }
    return { state: 'approved_final', currentStage: 0, isLocked: true };
  }

  const reviewStage = reviewStageFromFlowNode(catalog, node);
  if (reviewStage) {
    return {
      state: `pending_stage_${reviewStage.stageNumber}`,
      currentStage: reviewStage.stageNumber,
      isLocked: false,
    };
  }

  if (catalog.managerNodeIds.includes(node)) {
    return { state: 'needs_manager_correction', currentStage: 1, isLocked: false };
  }

  return { state: 'in_progress', currentStage: 1, isLocked: false };
}

export function isInternshipKartablApproverSpec(
  catalog: InternshipFlowCatalogDto,
  iamSpec: string,
): boolean {
  const spec = String(iamSpec || '').trim();
  if (!spec.startsWith(INTERNSHIP_APP_ROLE_PREFIX)) return false;
  if (isInternshipAppManagerSpec(spec)) return false;
  return Object.prototype.hasOwnProperty.call(catalog.iamRoleBindings, spec);
}
