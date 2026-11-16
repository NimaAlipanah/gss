/**
 * کاتالوگ فلو منتشرشدهٔ LIMS از flow-runtime — الگو: flowSpecCatalog.ts کارورزی.
 * فقط از API موتور می‌خواند (منبع حقیقت = seed در flow_orchestrator).
 */
const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || "http://127.0.0.1:4021").replace(/\/+$/, "");
const FLOW_BUSINESS = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/business`;

export const LIMS_FLOW_KEY = process.env.LIMS_FLOW_KEY || "lims.inquiry.lifecycle.v1";
export const LIMS_SUBJECT_TYPE = "LIMS_INQUIRY";

const CATALOG_TTL_MS = 60_000;

export interface LimsFlowCatalogDto {
  flowKey: string;
  flowVersion: number;
  flowName: string;
  iamRoleBindings: Record<string, string>;
  roleLabels: Record<string, string>;
  /** نودهای task.form به ترتیب اجرا (بدون APPLICANT) */
  reviewStages: Array<{
    nodeId: string;
    flowRole: string;
    label: string;
    formKey?: string;
    stageNumber: number;
  }>;
  applicantNodeIds: string[];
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
};

const APPLICANT_FLOW_ROLE = "APPLICANT";

let catalogCache: { expiresAt: number; catalog: LimsFlowCatalogDto } | null = null;

function collectFormNodeOrder(nodes: Record<string, FlowNode>, initialNode: string): string[] {
  const order: string[] = [];
  const visited = new Set<string>();
  const queue = [initialNode];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = nodes[id];
    if (!node) continue;
    if (node.type === "task.form") order.push(id);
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
}): LimsFlowCatalogDto {
  const root = (payload.spec && typeof payload.spec === "object" ? payload.spec : {}) as Record<string, unknown>;
  const meta = (root.meta && typeof root.meta === "object" ? root.meta : {}) as FlowMeta;
  const nodes = (root.nodes && typeof root.nodes === "object" ? root.nodes : {}) as Record<string, FlowNode>;

  const iamRoleBindings = { ...(meta.iamRoleBindings || {}) };
  const roleLabels = { ...(meta.roles || {}) };

  const reviewStages: LimsFlowCatalogDto["reviewStages"] = [];
  const applicantNodeIds: string[] = [];
  const initialNode = String(root.initialNode || "start");
  const ordered = collectFormNodeOrder(nodes, initialNode);
  let stageNumber = 0;
  for (const nodeId of ordered) {
    const node = nodes[nodeId];
    if (!node) continue;
    const assignedRole = String(node.config?.assignedRole || "").trim();
    if (!assignedRole) continue;
    if (assignedRole === APPLICANT_FLOW_ROLE) {
      applicantNodeIds.push(nodeId);
      continue;
    }
    stageNumber += 1;
    reviewStages.push({
      nodeId,
      flowRole: assignedRole,
      label: String(node.name || roleLabels[assignedRole] || assignedRole),
      formKey: node.config?.formKey ? String(node.config.formKey) : undefined,
      stageNumber,
    });
  }

  return {
    flowKey: payload.key,
    flowVersion: payload.version,
    flowName: payload.name,
    iamRoleBindings,
    roleLabels,
    reviewStages,
    applicantNodeIds,
    terminalNodeIds: Array.isArray(root.terminalNodes) ? root.terminalNodes.map(String) : [],
  };
}

async function fetchPublishedFlowCatalog(): Promise<LimsFlowCatalogDto> {
  const url = `${FLOW_BUSINESS}/flows/${encodeURIComponent(LIMS_FLOW_KEY)}/spec`;
  const res = await fetch(url, { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" });
  const json = (await res.json().catch(() => null)) as
    | { ok?: boolean; data?: { key: string; version: number; name: string; spec: unknown } }
    | null;
  if (!res.ok || !json?.ok || !json.data) {
    throw new Error((json as { error?: string } | null)?.error || `دریافت فلو منتشرشده ناموفق بود (${res.status})`);
  }
  return parsePublishedFlowCatalog(json.data);
}

export async function getLimsFlowCatalog(options?: { force?: boolean }): Promise<LimsFlowCatalogDto> {
  const now = Date.now();
  if (!options?.force && catalogCache && catalogCache.expiresAt > now) {
    return catalogCache.catalog;
  }
  const catalog = await fetchPublishedFlowCatalog();
  catalogCache = { expiresAt: now + CATALOG_TTL_MS, catalog };
  return catalog;
}

export function invalidateLimsFlowCatalogCache(): void {
  catalogCache = null;
}

export function resolveReviewStage(
  catalog: LimsFlowCatalogDto,
  key: string,
): LimsFlowCatalogDto["reviewStages"][number] | null {
  const k = String(key || "").trim();
  if (!k) return null;
  return (
    catalog.reviewStages.find((s) => s.nodeId === k) ??
    catalog.reviewStages.find((s) => s.flowRole === k) ??
    catalog.reviewStages.find((s) => String(s.stageNumber) === k) ??
    null
  );
}

/** نگاشت رشتهٔ نقش IAM (مثل apps.legal-inquiry.roles.expert) به نقش فلو (LEGAL_EXPERT) */
export function iamRoleToFlowRoleFromCatalog(
  catalog: LimsFlowCatalogDto,
  roleNotation: string | null | undefined,
): string | undefined {
  if (!roleNotation || !String(roleNotation).trim()) return undefined;
  const spec = String(roleNotation).split("@")[0]?.trim().toLowerCase() ?? "";
  if (catalog.iamRoleBindings[spec]) return catalog.iamRoleBindings[spec];
  if (spec.startsWith("apps.legal-inquiry.roles.")) {
    const leaf = spec.split(".").filter(Boolean).pop() || "";
    if (leaf === "expert-province") return "LEGAL_EXPERT";
    if (leaf) return leaf.replace(/-/g, "_").toUpperCase();
  }
  return undefined;
}

export function reviewStagesForFlowRole(
  catalog: LimsFlowCatalogDto,
  flowRole: string | null | undefined,
): LimsFlowCatalogDto["reviewStages"] {
  if (!flowRole) return [];
  return catalog.reviewStages.filter((s) => s.flowRole === flowRole);
}

/** نگاشت نود فعلی موتور به کد وضعیت کسب‌وکار (S1..S10) — از meta اسپک */
export function nodeToInquiryStatus(catalog: LimsFlowCatalogDto, node: string, instanceStatus: string): string | null {
  if (instanceStatus === "COMPLETED") {
    const terminalStatus: Record<string, string> = {
      end_rejected: "REJECTED",
      end_expired: "EXPIRED",
      end_closed: "CLOSED",
    };
    return terminalStatus[node] ?? null;
  }
  const stage = catalog.reviewStages.find((s) => s.nodeId === node);
  if (stage) {
    const byRole: Record<string, string> = {
      LEGAL_EXPERT: "IN_REVIEW",
      DIRECTOR_GENERAL: "PENDING_APPROVAL",
    };
    return byRole[stage.flowRole] ?? null;
  }
  if (catalog.applicantNodeIds.includes(node)) return "SUBMITTED";
  return null;
}
