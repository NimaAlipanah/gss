/**
 * همان منطق `flowJourney.ts` در میکروفرانت: مسیر فرم‌های والد در spec منتشرشده.
 */

import { resolveRouterNextNode, type RouterNodeDef } from './routerEvaluation.js';

export type FlowNodeDef = {
  type?: string;
  formKey?: string;
  assignedRole?: string;
  next?: string;
  wizard_item?: boolean;
  sort_order?: number;
  config?: {
    conditions?: Array<{ condition?: string; next?: string }>;
    default?: string;
    formKey?: string;
    formVersion?: number;
    assignedRole?: string;
    wizard_item?: boolean;
    sort_order?: number;
  };
  conditions?: Array<{ condition?: string; next?: string }>;
  default?: string;
};

export type FlowSpecBody = {
  startNode?: string;
  endNodes?: string[];
  nodes?: Record<string, FlowNodeDef>;
};

const PREREG_NODE_IDS = {
  SchoolSelectionNew: 'parent_school_selection_form',
  SchoolSelectionOld: 'w4_school_selection',
  PostalAddressNew: 'parent_postal_address_form',
  PostalAddressOld: 'w5_postal_address',
  RouteAfterSchoolNew: 'route_after_parent_school_selection',
  RouteAfterSchoolOld: 'route_after_school',
} as const;

/** همان normalizePreregFlowSpec در flowJourney (میکروفرانت): جلوگیری از گیر کردن walk روی w5 تکراری */
export function normalizePreregFlowSpec(spec: FlowSpecBody): FlowSpecBody {
  const nodes = spec.nodes;
  if (!nodes) return spec;
  const routeKey =
    PREREG_NODE_IDS.RouteAfterSchoolNew in nodes
      ? PREREG_NODE_IDS.RouteAfterSchoolNew
      : PREREG_NODE_IDS.RouteAfterSchoolOld in nodes
        ? PREREG_NODE_IDS.RouteAfterSchoolOld
        : null;
  const schoolKey =
    PREREG_NODE_IDS.SchoolSelectionNew in nodes
      ? PREREG_NODE_IDS.SchoolSelectionNew
      : PREREG_NODE_IDS.SchoolSelectionOld in nodes
        ? PREREG_NODE_IDS.SchoolSelectionOld
        : null;
  const route = routeKey ? nodes[routeKey] : undefined;
  const w4 = schoolKey ? nodes[schoolKey] : undefined;
  if (
    route &&
    w4 &&
    (w4.next === PREREG_NODE_IDS.PostalAddressOld || w4.next === PREREG_NODE_IDS.PostalAddressNew) &&
    (route.type === 'task.router' || !route.type)
  ) {
    return {
      ...spec,
      nodes: {
        ...nodes,
        [schoolKey as string]: { ...w4, next: routeKey as string },
      },
    };
  }
  return spec;
}

export type ParentJourneyStep = {
  nodeId: string;
  formKey: string;
  assignedRole?: string;
  sortOrder?: number;
};

function resolveWizardItem(node: FlowNodeDef | undefined): boolean | undefined {
  if (!node) return undefined;
  if (typeof node.wizard_item === 'boolean') return node.wizard_item;
  if (typeof node.config?.wizard_item === 'boolean') return node.config.wizard_item;
  return undefined;
}

function resolveSortOrder(node: FlowNodeDef | undefined): number | undefined {
  if (!node) return undefined;
  const direct = node.sort_order;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const cfg = node.config?.sort_order;
  if (typeof cfg === 'number' && Number.isFinite(cfg)) return cfg;
  return undefined;
}

function resolveNext(
  _nodeId: string,
  node: FlowNodeDef | undefined,
  _endNodes: string[],
  formData?: Record<string, unknown>,
): string | null {
  if (!node) return null;
  if (node.next) return node.next;
  if (node.type === 'task.router') {
    if (formData) {
      const n = resolveRouterNextNode(node as unknown as RouterNodeDef, { formData });
      if (n) return n;
    }
    const d = node.config?.default ?? node.default;
    if (typeof d === 'string' && d) return d;
    const c = node.config?.conditions;
    if (Array.isArray(c) && c[0]?.next) return c[0].next;
  }
  return null;
}

export function walkMainPath(spec: FlowSpecBody, formData?: Record<string, unknown>): string[] {
  const specNorm = normalizePreregFlowSpec(spec);
  const nodes = specNorm.nodes ?? {};
  const endNodes = specNorm.endNodes ?? [];
  const path: string[] = [];
  let cur: string | null = specNorm.startNode ?? null;
  const guard = new Set<string>();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    path.push(cur);
    if (endNodes.includes(cur)) break;
    const n = nodes[cur];
    cur = resolveNext(cur, n, endNodes, formData);
  }
  return path;
}

export function collectParentFormSteps(
  spec: FlowSpecBody,
  formData?: Record<string, unknown>,
): ParentJourneyStep[] {
  const nodes = spec.nodes ?? {};
  const path = walkMainPath(spec, formData);
  const pathIndex = new Map<string, number>();
  path.forEach((nodeId, idx) => pathIndex.set(nodeId, idx));

  const parentFormNodes: Array<{ nodeId: string; node: FlowNodeDef }> = Object.entries(nodes)
    .filter(([, n]) => n?.type === 'task.form' && Boolean(n?.formKey))
    .filter(([, n]) => !n.assignedRole || n.assignedRole === 'PARENT')
    .map(([nodeId, node]) => ({ nodeId, node }));

  const hasWizardOrdering = parentFormNodes.some(
    ({ node }) =>
      typeof resolveWizardItem(node) === 'boolean' ||
      typeof resolveSortOrder(node) === 'number'
  );

  if (hasWizardOrdering) {
    const out: ParentJourneyStep[] = parentFormNodes
      .filter(({ nodeId, node }) => resolveWizardItem(node) === true && pathIndex.has(nodeId))
      .map(({ nodeId, node }) => ({
        nodeId,
        formKey: node.formKey as string,
        assignedRole: node.assignedRole,
        sortOrder: resolveSortOrder(node),
      }));
    out.sort((a, b) => {
      const as = a.sortOrder;
      const bs = b.sortOrder;
      if (typeof as === 'number' && typeof bs === 'number' && as !== bs) return as - bs;
      if (typeof as === 'number' && typeof bs !== 'number') return -1;
      if (typeof as !== 'number' && typeof bs === 'number') return 1;
      const ai = pathIndex.get(a.nodeId);
      const bi = pathIndex.get(b.nodeId);
      if (typeof ai === 'number' && typeof bi === 'number' && ai !== bi) return ai - bi;
      if (typeof ai === 'number' && typeof bi !== 'number') return -1;
      if (typeof ai !== 'number' && typeof bi === 'number') return 1;
      return a.nodeId.localeCompare(b.nodeId);
    });
    return out;
  }

  const out: ParentJourneyStep[] = [];
  for (const nodeId of path) {
    const n = nodes[nodeId];
    if (!n || n.type !== 'task.form' || !n.formKey) continue;
    if (n.assignedRole && n.assignedRole !== 'PARENT') continue;
    out.push({ nodeId, formKey: n.formKey, assignedRole: n.assignedRole });
  }
  return out;
}

function sortParentJourneySteps(
  steps: ParentJourneyStep[],
  pathIndex: Map<string, number>,
): ParentJourneyStep[] {
  return [...steps].sort((a, b) => {
    const as = a.sortOrder;
    const bs = b.sortOrder;
    if (typeof as === 'number' && typeof bs === 'number' && as !== bs) return as - bs;
    if (typeof as === 'number' && typeof bs !== 'number') return -1;
    if (typeof as !== 'number' && typeof bs === 'number') return 1;
    const ai = pathIndex.get(a.nodeId);
    const bi = pathIndex.get(b.nodeId);
    if (typeof ai === 'number' && typeof bi === 'number' && ai !== bi) return ai - bi;
    if (typeof ai === 'number' && typeof bi !== 'number') return -1;
    if (typeof ai !== 'number' && typeof bi === 'number') return 1;
    return a.nodeId.localeCompare(b.nodeId);
  });
}

export function parentJourneyActiveIndex(
  spec: FlowSpecBody,
  currentNodeId: string,
  formData?: Record<string, unknown>,
): number {
  const specNorm = normalizePreregFlowSpec(spec);
  const nodes = specNorm.nodes ?? {};
  const path = walkMainPath(spec, formData);
  const pathIndex = new Map<string, number>();
  path.forEach((nodeId, idx) => pathIndex.set(nodeId, idx));

  let steps = collectParentFormSteps(spec, formData);
  const curNode = nodes[currentNodeId];
  const curFormKey = curNode?.formKey;
  if (
    currentNodeId &&
    curNode?.type === 'task.form' &&
    curFormKey &&
    (!curNode.assignedRole || curNode.assignedRole === 'PARENT') &&
    !steps.some((s) => s.nodeId === currentNodeId)
  ) {
    steps = sortParentJourneySteps(
      [
        ...steps,
        {
          nodeId: currentNodeId,
          formKey: curFormKey,
          assignedRole: curNode.assignedRole,
          sortOrder: resolveSortOrder(curNode),
        },
      ],
      pathIndex,
    );
  }

  const direct = steps.findIndex((s) => s.nodeId === currentNodeId);
  if (direct >= 0) return direct;
  const fk = curFormKey;
  if (fk) {
    const byFormKey = steps.findIndex((s) => s.formKey === fk);
    if (byFormKey >= 0) return byFormKey;
  }
  const pos = path.indexOf(currentNodeId);
  if (pos < 0) return 0;

  let best = -1;
  for (let i = 0; i < steps.length; i++) {
    const p = pathIndex.get(steps[i].nodeId);
    if (typeof p !== 'number') continue;
    if (p <= pos) best = i;
  }
  if (best >= 0) return best;

  let count = 0;
  for (let i = 0; i <= pos; i++) {
    const nid = path[i];
    const n = nodes[nid];
    if (n?.type === 'task.form' && n.formKey && (!n.assignedRole || n.assignedRole === 'PARENT')) {
      count += 1;
    }
  }
  return Math.max(0, Math.min(count - 1, steps.length - 1));
}
