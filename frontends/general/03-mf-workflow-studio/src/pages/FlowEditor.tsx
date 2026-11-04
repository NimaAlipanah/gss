import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { workflowHref } from '../utils/workflowBase';
import {
  Box,
  Typography,
  Paper,
  CircularProgress,
  Alert,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Checkbox,
  FormControlLabel,
  Grid,
  List,
  ListItem,
  ListItemText,
  Tooltip,
  Snackbar,
  Autocomplete,
  Menu,
} from '@mui/material';
import '@xyflow/react/dist/style.css';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  applyNodeChanges,
  type Connection,
  type Edge as FlowEdge,
  type EdgeMouseHandler,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import {
  ArrowBack as BackIcon,
  Save as SaveIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  PlayArrow as StartIcon,
  Stop as EndIcon,
  Description as FormIcon,
  Rule as RuleIcon,
  Router as RouterIcon,
  Calculate as ComputeIcon,
  Send as SendIcon,
  CallSplit as ParallelIcon,
  Search as QueryIcon,
  ContentCopy as CloneIcon,
  Code as CodeIcon,
  ContentCopy as CopyIcon,
  Link as LinkIcon,
  SwapHoriz as DirectionIcon,
  AutoFixHigh as AutoLayoutIcon,
  RestartAlt as ResetLayoutIcon,
} from '@mui/icons-material';
import { flowSpecsApi, formSpecsApi, domainsApi, FlowSpec, FormSpec, Domain } from '../api';
import {
  autoLayoutNodes,
  buildGraphEdges,
  computeMainPathEdges,
  flowNodeTypes,
  type EdgeStyleMode,
  type LayoutDirection,
  readNodePositions,
  writeNodePositions,
} from '../components/flowCanvas';

/** نقش‌های تعریف‌شده در دامنه (همان کلیدهای UPro). */
export interface DomainRole {
  key: string;
  nameFa: string;
}

function getDomainRoles(domains: Domain[], flowDomain: string | undefined): DomainRole[] {
  if (!flowDomain) return [];
  const domain = domains.find((d) => d.id === flowDomain || d.basename === flowDomain);
  const config = domain?.config as { roles?: DomainRole[] } | undefined;
  return Array.isArray(config?.roles) ? config.roles : [];
}

interface FlowNode {
  id: string;
  type: string;
  name: string;
  description?: string;
  next?: string;
  branches?: Array<{ target: string; decision: string }>;
  wizard_item?: boolean;
  sort_order?: number;
  config?: {
    formKey?: string;
    formVersion?: number; // Optional: specific version, if not set uses latest PUBLISHED
    ruleKeys?: string[];
    assignedRole?: string;
    wizard_item?: boolean;
    sort_order?: number;
    decisions?: string[];
    conditions?: Array<{ condition: string; next: string }>;
    branches?: Array<{ id: string; nodeKey: string; assignedRole: string }>;
    [key: string]: unknown;
  };
}

interface FlowSpecData {
  key: string;
  name: string;
  description?: string;
  domain?: string;
  version: number;
  nodes: Record<string, FlowNode>;
  initialNode: string;
  terminalNodes: string[];
}

function getNodeRuleKeys(node: FlowNode): string[] {
  const fromRuleKeys = Array.isArray(node.config?.ruleKeys) ? node.config!.ruleKeys : [];
  const fromRules = Array.isArray((node.config as any)?.rules)
    ? ((node.config as any).rules as Array<{ key?: string }>)
        .map((r) => String(r?.key || '').trim())
        .filter(Boolean)
    : [];
  return [...new Set([...fromRuleKeys, ...fromRules])];
}

const PREREG_VISUAL_NODE_ORDER = [
  'flow_start',
  'parent_senjesh_entry_form',
  'parent_student_profile_form',
  'parent_registration_track_form',
  'parent_insurance_books_form',
  'parent_school_selection_form',
  'route_after_parent_school_selection',
  'parent_shahed_scoring_form',
  'parent_postal_address_form',
  'parent_supplementary_form',
  'parent_preview_form',
  'route_after_parent_preview',
  'parent_shahed_ethical_charter_form',
  'school_manager_review',
  'shahed_region_review',
  'shahed_province_review',
  'completed_rejected',
  'completed_finalized',
  // Legacy ids for older drafts/specs
  'w0_senjesh_entry',
  'w1_student_profile',
  'w2_registration_track',
  'w3_insurance_books',
  'w4_school_selection',
  'route_after_school',
  'w4b_shahed_scoring',
  'w5_postal_address',
  'w6_supplementary',
  'w7_preview',
  'route_after_w7_preview',
  'w8_shahed_ethical_charter',
] as const;

const PREREG_VISUAL_NODE_ORDER_INDEX = new Map<string, number>(
  PREREG_VISUAL_NODE_ORDER.map((id, idx) => [id, idx])
);

function nodeTypePriority(node: FlowNode): number {
  if (node.type === 'task.start') return 0;
  if (node.type === 'task.form') return 1;
  if (node.type === 'task.router') return 2;
  if (node.type === 'task.rules') return 3;
  if (node.type === 'task.query') return 4;
  if (node.type === 'task.compute') return 5;
  if (node.type === 'task.send') return 6;
  if (node.type === 'task.parallel') return 7;
  if (node.type === 'task.end') return 9;
  return 8;
}

function sortNodeEntries(nodes: Record<string, FlowNode>): Array<[string, FlowNode]> {
  const entries = Object.entries(nodes);
  const getTargets = (node: FlowNode): string[] => {
    const out: string[] = [];
    if (node.next) out.push(String(node.next));
    if (Array.isArray((node as any).branches)) {
      (node as any).branches.forEach((b: any) => {
        if (b?.target) out.push(String(b.target));
      });
    }
    if (Array.isArray(node.config?.conditions)) {
      node.config!.conditions!.forEach((c) => {
        if (c?.next) out.push(String(c.next));
      });
    }
    if (Array.isArray(node.config?.branches)) {
      node.config!.branches!.forEach((b) => {
        if (b?.nodeKey) out.push(String(b.nodeKey));
      });
    }
    return out.filter(Boolean);
  };

  const startId =
    entries.find(([, n]) => n.type === 'task.start')?.[0] ||
    entries.find(([, n]) => n.id === 'flow_start')?.[0] ||
    '';
  const topoIndex = new Map<string, number>();
  if (startId && nodes[startId]) {
    const q: string[] = [startId];
    const seen = new Set<string>();
    let idx = 0;
    while (q.length > 0) {
      const cur = q.shift()!;
      if (seen.has(cur)) continue;
      seen.add(cur);
      topoIndex.set(cur, idx++);
      const node = nodes[cur];
      if (!node) continue;
      getTargets(node).forEach((t) => {
        if (!seen.has(t) && nodes[t]) q.push(t);
      });
    }
  }

  entries.sort(([aKey, aNode], [bKey, bNode]) => {
    const aTopo = topoIndex.get(aKey);
    const bTopo = topoIndex.get(bKey);
    if (typeof aTopo === 'number' && typeof bTopo === 'number' && aTopo !== bTopo) {
      return aTopo - bTopo;
    }
    if (typeof aTopo === 'number' && typeof bTopo !== 'number') return -1;
    if (typeof aTopo !== 'number' && typeof bTopo === 'number') return 1;

    const aPreset = PREREG_VISUAL_NODE_ORDER_INDEX.get(aKey);
    const bPreset = PREREG_VISUAL_NODE_ORDER_INDEX.get(bKey);
    if (typeof aPreset === 'number' && typeof bPreset === 'number' && aPreset !== bPreset) {
      return aPreset - bPreset;
    }
    if (typeof aPreset === 'number' && typeof bPreset !== 'number') return -1;
    if (typeof aPreset !== 'number' && typeof bPreset === 'number') return 1;

    const aSort = aNode.sort_order ?? aNode.config?.sort_order;
    const bSort = bNode.sort_order ?? bNode.config?.sort_order;
    if (typeof aSort === 'number' && typeof bSort === 'number' && aSort !== bSort) return aSort - bSort;
    if (typeof aSort === 'number' && typeof bSort !== 'number') return -1;
    if (typeof aSort !== 'number' && typeof bSort === 'number') return 1;

    const typeDiff = nodeTypePriority(aNode) - nodeTypePriority(bNode);
    if (typeDiff !== 0) return typeDiff;

    return aKey.localeCompare(bKey);
  });
  return entries;
}

function sortNodesObject(nodes: Record<string, FlowNode>): Record<string, FlowNode> {
  return Object.fromEntries(sortNodeEntries(nodes));
}

function normalizeFlowSpec(spec: Record<string, unknown>): FlowSpecData {
  const nodesRaw = (spec.nodes || {}) as Record<string, FlowNode>;
  const nodes = sortNodesObject(nodesRaw);
  const initialNode = (spec.initialNode ?? spec.startNode ?? '') as string;
  let terminalNodes = spec.terminalNodes as string[] | undefined;
  if (!Array.isArray(terminalNodes)) {
    terminalNodes = Object.entries(nodes)
      .filter(([, n]) => n?.type === 'task.end')
      .map(([k]) => k);
  }
  return {
    key: (spec.key ?? '') as string,
    name: (spec.name ?? '') as string,
    description: (spec.description as string) ?? '',
    domain: (spec.domain as string) ?? '',
    version: (spec.version as number) ?? 1,
    nodes,
    initialNode,
    terminalNodes,
  };
}

/**
 * JSON ویرایشگر گاهی شکل ذخیرهٔ API را دارد: `{ key, name, domain, version, spec: { nodes, meta, ... } }`.
 * قبلاً فقط `spec` باز می‌شد و `key`/`name` از دست می‌رفت و اعتبارسنجی خطا می‌داد.
 */
function parseFlowJsonEnvelope(parsed: Record<string, unknown>): Record<string, unknown> {
  const nested = parsed.spec;
  if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
    return parsed;
  }
  const inner = nested as Record<string, unknown>;
  const versionFromInner = inner.version;
  const versionFromOuter = parsed.version;
  const version =
    typeof versionFromInner === 'number'
      ? versionFromInner
      : typeof versionFromOuter === 'number'
        ? versionFromOuter
        : versionFromInner ?? versionFromOuter;

  return {
    ...inner,
    key: typeof inner.key === 'string' ? inner.key : parsed.key,
    name: typeof inner.name === 'string' ? inner.name : parsed.name,
    description: inner.description ?? parsed.description,
    domain: inner.domain ?? parsed.domain,
    ...(version !== undefined ? { version } : {}),
  };
}

function canonicalizeFlowSpec(flowData: FlowSpecData): FlowSpecData {
  return normalizeFlowSpec(flowData as unknown as Record<string, unknown>);
}

const NODE_TYPES = [
  { value: 'task.start', label: 'شروع', icon: <StartIcon fontSize="small" /> },
  { value: 'task.end', label: 'پایان', icon: <EndIcon fontSize="small" /> },
  { value: 'task.form', label: 'فرم', icon: <FormIcon fontSize="small" /> },
  { value: 'task.rules', label: 'قوانین', icon: <RuleIcon fontSize="small" /> },
  { value: 'task.router', label: 'مسیریاب', icon: <RouterIcon fontSize="small" /> },
  { value: 'task.compute', label: 'محاسبه', icon: <ComputeIcon fontSize="small" /> },
  { value: 'task.send', label: 'ارسال', icon: <SendIcon fontSize="small" /> },
  { value: 'task.parallel', label: 'موازی', icon: <ParallelIcon fontSize="small" /> },
  { value: 'task.query', label: 'استعلام', icon: <QueryIcon fontSize="small" /> },
];

/** نقش‌های استاتیک فقط برای فلوهایی که دامنه ندارند یا دامنه نقش تعریف نکرده (سازگاری با قبل). */
const FALLBACK_ROLE_KEYS = [
  'SCHOOL_MANAGER',
  'SANJESH_REGION',
  'REGION_TECH',
  'REGION_HEAD',
  'SECURITY',
  'ASSET_MANAGER',
  'PERFORMANCE_EVAL',
  'ADMIN',
];

interface FlowEditorProps {
  id?: string;
}

export default function FlowEditor({ id }: FlowEditorProps) {
  const navigate = useNavigate();
  const isNew = !id;

  const [flow, setFlow] = useState<FlowSpec | null>(null);
  const [flowData, setFlowData] = useState<FlowSpecData | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const [nodeDialogOpen, setNodeDialogOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<FlowNode | null>(null);
  const [nodeForm, setNodeForm] = useState<FlowNode>({
    id: '',
    type: 'task.form',
    name: '',
    description: '',
    next: '',
    config: {},
  });

  const [flowInfoDialogOpen, setFlowInfoDialogOpen] = useState(isNew);

  // JSON spec dialog (view/edit flow spec as JSON)
  const [jsonDialogOpen, setJsonDialogOpen] = useState(false);
  const [jsonEditValue, setJsonEditValue] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [previewNodes, setPreviewNodes] = useState<Node[]>([]);
  const [previewDirection, setPreviewDirection] = useState<LayoutDirection>('TB');
  const [previewEdgeStyle, setPreviewEdgeStyle] = useState<EdgeStyleMode>('smoothstep');
  const [connectDialogOpen, setConnectDialogOpen] = useState(false);
  const [pendingConnection, setPendingConnection] = useState<Connection | null>(null);
  const [connectionMode, setConnectionMode] = useState<'next' | 'branch' | 'condition' | 'parallel'>('next');
  const [conditionText, setConditionText] = useState('');
  const [decisionText, setDecisionText] = useState('APPROVE');
  const [roleText, setRoleText] = useState('');
  const [edgeMenuAnchor, setEdgeMenuAnchor] = useState<{ mouseX: number; mouseY: number } | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<FlowEdge | null>(null);
  const [selectedPreviewNode, setSelectedPreviewNode] = useState<FlowNode | null>(null);
  const [previewNodeDialogOpen, setPreviewNodeDialogOpen] = useState(false);
  const [layoutIoDialogOpen, setLayoutIoDialogOpen] = useState(false);
  const [layoutIoValue, setLayoutIoValue] = useState('');
  const [layoutPresetName, setLayoutPresetName] = useState('');

  // Form selection state
  const [availableForms, setAvailableForms] = useState<FormSpec[]>([]);
  const [formVersions, setFormVersions] = useState<FormSpec[]>([]);
  const [loadingFormVersions, setLoadingFormVersions] = useState(false);
  const [availableDomains, setAvailableDomains] = useState<string[]>([]);
  /** لیست کامل دامنه‌ها برای خواندن نقش‌ها از config.roles */
  const [domainsList, setDomainsList] = useState<Domain[]>([]);

  // Fetch all forms and domains for dropdown
  useEffect(() => {
    const fetchForms = async () => {
      try {
        const response = await formSpecsApi.list({ status: 'PUBLISHED', limit: 100 });
        const formsMap = new Map<string, FormSpec>();
        response.data.items.forEach((form) => {
          const existing = formsMap.get(form.key);
          if (!existing || form.version > existing.version) {
            formsMap.set(form.key, form);
          }
        });
        setAvailableForms(Array.from(formsMap.values()));
      } catch (err) {
        console.error('Error fetching forms:', err);
      }
    };
    const fetchDomains = async () => {
      try {
        const [distinctRes, listRes] = await Promise.all([
          flowSpecsApi.getDomains(),
          domainsApi.list({ active: true }),
        ]);
        setAvailableDomains(distinctRes.data.domains);
        setDomainsList(listRes.data.items ?? []);
      } catch (err) {
        console.error('Error fetching domains:', err);
      }
    };
    fetchForms();
    fetchDomains();
  }, []);

  /** نقش‌های دامنهٔ فلو (از config.roles دامنه). اگر خالی بود برای سازگاری با قبل از کلیدهای ثابت استفاده می‌شود. */
  const domainRoles = useMemo(
    () => getDomainRoles(domainsList, flowData?.domain),
    [domainsList, flowData?.domain]
  );
  const roleOptions: DomainRole[] =
    domainRoles.length > 0
      ? domainRoles
      : FALLBACK_ROLE_KEYS.map((key) => ({ key, nameFa: key }));

  // Fetch versions when formKey changes in node form
  useEffect(() => {
    const formKey = nodeForm.config?.formKey;
    if (formKey && nodeDialogOpen) {
      setLoadingFormVersions(true);
      formSpecsApi.getVersionsByKey(formKey, 'PUBLISHED')
        .then((response) => {
          setFormVersions(response.data);
        })
        .catch((err) => {
          console.error('Error fetching form versions:', err);
          setFormVersions([]);
        })
        .finally(() => {
          setLoadingFormVersions(false);
        });
    } else {
      setFormVersions([]);
    }
  }, [nodeForm.config?.formKey, nodeDialogOpen]);

  useEffect(() => {
    if (id) {
      fetchFlow();
    } else {
      setFlowData({
        key: '',
        name: '',
        description: '',
        domain: '',
        version: 1,
        nodes: {},
        initialNode: '',
        terminalNodes: [],
      });
    }
  }, [id]);

  const fetchFlow = async () => {
    try {
      setLoading(true);
      const response = await flowSpecsApi.get(id!);
      setFlow(response.data);
      const rawSpec = response.data.spec as Record<string, unknown>;
      setFlowData(normalizeFlowSpec(rawSpec || {}));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت فلو');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!flowData) return;
    const normalizedFlowData = canonicalizeFlowSpec(flowData);

    if (!normalizedFlowData.key || !normalizedFlowData.name) {
      setError('نام و کلید فلو الزامی است');
      return;
    }

    try {
      setSaving(true);
      if (isNew) {
        const response = await flowSpecsApi.create({
          key: normalizedFlowData.key,
          domain: normalizedFlowData.domain,
          spec: normalizedFlowData as unknown as Record<string, unknown>,
        });
        setSuccess('فلو با موفقیت ایجاد شد');
        setTimeout(() => navigate(workflowHref(`specs/flows/${response.data.id}/edit`)), 1000);
      } else {
        await flowSpecsApi.update(id!, {
          spec: normalizedFlowData as unknown as Record<string, unknown>,
          domain: normalizedFlowData.domain || undefined,
        });
        setSuccess('فلو با موفقیت ذخیره شد');
        setIsDirty(false);
        setFlowData(normalizedFlowData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره فلو');
    } finally {
      setSaving(false);
    }
  };

  const openNodeDialog = (node?: FlowNode) => {
    if (node) {
      setEditingNode(node);
      setNodeForm({ ...node, config: { ...node.config } });
    } else {
      setEditingNode(null);
      const newId = `node_${Date.now()}`;
      setNodeForm({
        id: newId,
        type: 'task.form',
        name: '',
        description: '',
        next: '',
        config: {},
      });
    }
    setNodeDialogOpen(true);
  };

  const handleSaveNode = () => {
    if (!flowData || !nodeForm.id || !nodeForm.name) {
      setError('شناسه و نام نود الزامی است');
      return;
    }

    const newNodes = { ...flowData.nodes };
    newNodes[nodeForm.id] = { ...nodeForm };

    let newInitialNode = flowData.initialNode;
    let newTerminalNodes = [...(flowData.terminalNodes ?? [])];

    if (nodeForm.type === 'task.start' && !newInitialNode) {
      newInitialNode = nodeForm.id;
    }

    if (nodeForm.type === 'task.end') {
      if (!newTerminalNodes.includes(nodeForm.id)) {
        newTerminalNodes.push(nodeForm.id);
      }
    } else {
      newTerminalNodes = newTerminalNodes.filter((n) => n !== nodeForm.id);
    }

    setFlowData({
      ...flowData,
      nodes: newNodes,
      initialNode: newInitialNode,
      terminalNodes: newTerminalNodes,
    });
    setIsDirty(true);
    setNodeDialogOpen(false);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!flowData || !confirm('آیا از حذف این نود مطمئن هستید؟')) return;

    const newNodes = { ...flowData.nodes };
    delete newNodes[nodeId];

    Object.values(newNodes).forEach((node) => {
      if (node.next === nodeId) node.next = '';
      if (node.config?.conditions) {
        node.config.conditions = node.config.conditions.filter((c) => c.next !== nodeId);
      }
      if (node.config?.branches) {
        node.config.branches = node.config.branches.filter((b) => b.nodeKey !== nodeId);
      }
    });

    setFlowData({
      ...flowData,
      nodes: newNodes,
      initialNode: flowData.initialNode === nodeId ? '' : flowData.initialNode,
      terminalNodes: (flowData.terminalNodes ?? []).filter((n) => n !== nodeId),
    });
    setIsDirty(true);
  };

  const handleCloneNode = (node: FlowNode) => {
    const newId = `${node.id}_copy_${Date.now()}`;
    const clonedNode: FlowNode = {
      ...node,
      id: newId,
      name: node.name + ' (کپی)',
      next: '',
      config: { ...node.config },
    };
    setNodeForm(clonedNode);
    setEditingNode(null);
    setNodeDialogOpen(true);
  };

  const getNodeTypeLabel = (type: string) => {
    const found = NODE_TYPES.find((t) => t.value === type);
    return found?.label || type;
  };

  const getNodeTypeIcon = (type: string) => {
    const found = NODE_TYPES.find((t) => t.value === type);
    return found?.icon || <FormIcon fontSize="small" />;
  };

  const handleCopyFlowJson = () => {
    if (!flowData) return;
    navigator.clipboard.writeText(JSON.stringify(canonicalizeFlowSpec(flowData), null, 2));
    setSuccess('کپی شد');
    setTimeout(() => setSuccess(null), 1500);
  };

  const handleOpenJsonDialog = () => {
    setJsonEditValue(flowData ? JSON.stringify(canonicalizeFlowSpec(flowData), null, 2) : '{}');
    setJsonError(null);
    setJsonDialogOpen(true);
  };

  const handleApplyFlowJson = () => {
    try {
      const parsed = JSON.parse(jsonEditValue) as Record<string, unknown>;
      const raw = parseFlowJsonEnvelope(parsed);

      if (!raw.key || typeof raw.key !== 'string') {
        setJsonError('JSON باید فیلد key (رشته) داشته باشد');
        return;
      }
      if (!raw.name || typeof raw.name !== 'string') {
        setJsonError('JSON باید فیلد name (رشته) داشته باشد');
        return;
      }
      if (!raw.nodes || typeof raw.nodes !== 'object' || Array.isArray(raw.nodes)) {
        setJsonError('JSON باید فیلد nodes (شیء) داشته باشد');
        return;
      }
      if (raw.initialNode == null && raw.startNode == null) {
        setJsonError('JSON باید فیلد initialNode یا startNode داشته باشد');
        return;
      }
      setFlowData(normalizeFlowSpec(raw));
      setJsonError(null);
      setJsonDialogOpen(false);
      setIsDirty(true);
      setSuccess('JSON اعمال شد؛ برای ثبت نهایی دکمه ذخیره را بزنید');
      setTimeout(() => setSuccess(null), 1500);
    } catch (e) {
      setJsonError(`خطای پارس JSON: ${e instanceof Error ? e.message : 'نامعلوم'}`);
    }
  };

  const nodesList = flowData ? sortNodeEntries(flowData.nodes).map(([, n]) => n) : [];
  const nodeOptions = nodesList.map((n) => ({ id: n.id, label: n.name }));
  const isLargeGraph = nodesList.length > 120;
  const previewEdges = useMemo(() => {
    if (!flowData) return [];
    const highlighted = computeMainPathEdges(flowData.nodes as any, flowData.initialNode);
    return buildGraphEdges(flowData.nodes as any, {
      edgeStyle: previewEdgeStyle,
      highlightedPathEdges: highlighted,
      lowFidelity: isLargeGraph,
    });
  }, [flowData, previewEdgeStyle, isLargeGraph]);

  useEffect(() => {
    if (!flowData) return;
    const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData.key || 'unknown'}:${previewDirection}`;
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, previewDirection);
    const saved = readNodePositions(layoutKey);
    setPreviewNodes(auto.map((n) => (saved[n.id] ? { ...n, position: saved[n.id] } : n)));
  }, [flowData, id, previewDirection]);

  const onPreviewNodesChange = (changes: NodeChange<Node>[]) => {
    const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData?.key || 'unknown'}:${previewDirection}`;
    setPreviewNodes((prev) => {
      const next = applyNodeChanges(changes, prev);
      writeNodePositions(layoutKey, next);
      return next;
    });
  };

  const resetPreviewLayout = () => {
    if (!flowData) return;
    const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData.key || 'unknown'}:${previewDirection}`;
    localStorage.removeItem(layoutKey);
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, previewDirection);
    setPreviewNodes(auto);
  };

  const applyPreviewAutoLayout = () => {
    if (!flowData) return;
    const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData.key || 'unknown'}:${previewDirection}`;
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, previewDirection);
    setPreviewNodes(auto);
    writeNodePositions(layoutKey, auto);
  };

  const trackPreviewAction = (event: string, extra?: Record<string, unknown>) => {
    const key = `workflow-studio:ux-telemetry:${id || 'new'}:${flowData?.key || 'unknown'}`;
    const prev = (() => {
      try {
        return JSON.parse(localStorage.getItem(key) || '[]') as any[];
      } catch {
        return [] as any[];
      }
    })();
    prev.push({ event, ts: Date.now(), ...extra });
    localStorage.setItem(key, JSON.stringify(prev.slice(-300)));
  };

  const onPreviewConnect = (conn: Connection) => {
    if (!conn.source || !conn.target || conn.source === conn.target || !flowData) return;
    const sourceNode = flowData.nodes[conn.source];
    if (!sourceNode) return;
    if (sourceNode.type === 'task.router') setConnectionMode('condition');
    else if (sourceNode.type === 'task.parallel') setConnectionMode('parallel');
    else if (sourceNode.type === 'task.form') setConnectionMode('branch');
    else setConnectionMode('next');
    setPendingConnection(conn);
    setConditionText('');
    setDecisionText('APPROVE');
    setRoleText('');
    setConnectDialogOpen(true);
  };

  const applyConnectionToSpec = () => {
    if (!pendingConnection?.source || !pendingConnection?.target || !flowData) return;
    const source = pendingConnection.source;
    const target = pendingConnection.target;
    const sourceNode = flowData.nodes[source];
    if (!sourceNode) return;
    const nextNodes = { ...flowData.nodes };
    const cloned: FlowNode = { ...sourceNode, config: { ...(sourceNode.config || {}) } };
    if (connectionMode === 'next') {
      cloned.next = target;
    } else if (connectionMode === 'branch') {
      const branches = Array.isArray(cloned.branches) ? [...cloned.branches] : [];
      branches.push({ target, decision: decisionText || 'APPROVE' });
      cloned.branches = branches;
    } else if (connectionMode === 'condition') {
      const conditions = Array.isArray(cloned.config?.conditions) ? [...(cloned.config?.conditions || [])] : [];
      conditions.push({ condition: conditionText || 'true', next: target });
      cloned.config = { ...(cloned.config || {}), conditions };
    } else {
      const branches = Array.isArray(cloned.config?.branches) ? [...(cloned.config?.branches || [])] : [];
      branches.push({ id: `branch_${Date.now()}`, nodeKey: target, assignedRole: roleText || 'UNASSIGNED' });
      cloned.config = { ...(cloned.config || {}), branches };
    }
    nextNodes[source] = cloned;
    setFlowData({ ...flowData, nodes: nextNodes });
    setIsDirty(true);
    setConnectDialogOpen(false);
    setPendingConnection(null);
    trackPreviewAction('edge.add', { mode: connectionMode });
  };

  const onEdgeContextMenu: EdgeMouseHandler = (e, edge) => {
    e.preventDefault();
    setSelectedEdge(edge);
    setEdgeMenuAnchor({ mouseX: e.clientX + 2, mouseY: e.clientY - 6 });
  };

  const removeEdgeFromSpec = () => {
    if (!selectedEdge || !flowData) return;
    const source = selectedEdge.source;
    const target = selectedEdge.target;
    const sourceNode = flowData.nodes[source];
    if (!sourceNode) return;
    const nextNodes = { ...flowData.nodes };
    const cloned: FlowNode = { ...sourceNode, config: { ...(sourceNode.config || {}) } };
    if (cloned.next === target) cloned.next = '';
    if (Array.isArray(cloned.branches)) cloned.branches = cloned.branches.filter((b) => b.target !== target);
    if (Array.isArray(cloned.config?.conditions))
      cloned.config.conditions = cloned.config.conditions.filter((c) => c.next !== target);
    if (Array.isArray(cloned.config?.branches))
      cloned.config.branches = cloned.config.branches.filter((b) => b.nodeKey !== target);
    nextNodes[source] = cloned;
    setFlowData({ ...flowData, nodes: nextNodes });
    setIsDirty(true);
    setEdgeMenuAnchor(null);
    setSelectedEdge(null);
    trackPreviewAction('edge.remove');
  };

  const exportLayoutJson = () => {
    const obj: Record<string, { x: number; y: number }> = {};
    previewNodes.forEach((n) => {
      obj[n.id] = { x: n.position.x, y: n.position.y };
    });
    setLayoutIoValue(JSON.stringify(obj, null, 2));
    setLayoutIoDialogOpen(true);
  };

  const importLayoutJson = () => {
    try {
      const parsed = JSON.parse(layoutIoValue) as Record<string, { x: number; y: number }>;
      const next = previewNodes.map((n) => (parsed[n.id] ? { ...n, position: parsed[n.id] } : n));
      setPreviewNodes(next);
      const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData?.key || 'unknown'}:${previewDirection}`;
      writeNodePositions(layoutKey, next);
      setLayoutIoDialogOpen(false);
      trackPreviewAction('layout.import');
    } catch {
      setError('JSON لایوت معتبر نیست');
    }
  };

  const saveLayoutPreset = () => {
    if (!layoutPresetName.trim() || !flowData) return;
    const presetsKey = `workflow-studio:layout-presets:${id || 'new'}:${flowData.key || 'unknown'}`;
    const prev = (() => {
      try {
        return JSON.parse(localStorage.getItem(presetsKey) || '{}') as Record<string, Record<string, { x: number; y: number }>>;
      } catch {
        return {};
      }
    })();
    const payload: Record<string, { x: number; y: number }> = {};
    previewNodes.forEach((n) => {
      payload[n.id] = { x: n.position.x, y: n.position.y };
    });
    prev[layoutPresetName.trim()] = payload;
    localStorage.setItem(presetsKey, JSON.stringify(prev));
    setSuccess('Preset ذخیره شد');
    trackPreviewAction('layout.preset.save', { name: layoutPresetName.trim() });
  };

  const applyLayoutPreset = (name: string) => {
    if (!flowData) return;
    const presetsKey = `workflow-studio:layout-presets:${id || 'new'}:${flowData.key || 'unknown'}`;
    const all = (() => {
      try {
        return JSON.parse(localStorage.getItem(presetsKey) || '{}') as Record<string, Record<string, { x: number; y: number }>>;
      } catch {
        return {};
      }
    })();
    const preset = all[name];
    if (!preset) return;
    const next = previewNodes.map((n) => (preset[n.id] ? { ...n, position: preset[n.id] } : n));
    setPreviewNodes(next);
    const layoutKey = `workflow-studio:flow-editor-layout:${id || 'new'}:${flowData.key || 'unknown'}:${previewDirection}`;
    writeNodePositions(layoutKey, next);
    trackPreviewAction('layout.preset.apply', { name });
  };

  const presetNames = useMemo(() => {
    if (!flowData) return [] as string[];
    const presetsKey = `workflow-studio:layout-presets:${id || 'new'}:${flowData.key || 'unknown'}`;
    try {
      return Object.keys(JSON.parse(localStorage.getItem(presetsKey) || '{}'));
    } catch {
      return [] as string[];
    }
  }, [flowData, id, previewNodes.length]);

  const telemetrySummary = useMemo(() => {
    if (!flowData) return { total: 0, top: [] as Array<{ event: string; count: number }> };
    const key = `workflow-studio:ux-telemetry:${id || 'new'}:${flowData.key || 'unknown'}`;
    const logs = (() => {
      try {
        return JSON.parse(localStorage.getItem(key) || '[]') as Array<{ event?: string }>;
      } catch {
        return [] as Array<{ event?: string }>;
      }
    })();
    const counts = new Map<string, number>();
    logs.forEach((e) => {
      const k = String(e.event || 'unknown');
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([event, count]) => ({ event, count }));
    return { total: logs.length, top };
  }, [flowData, id, previewNodes.length]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (!isNew && !flow) {
    return <Alert severity="error">فلو یافت نشد</Alert>;
  }

  const isReadOnly = flow?.status === 'PUBLISHED' || flow?.status === 'ARCHIVED';

  return (
    <Box sx={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper elevation={0} sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <IconButton onClick={() => navigate(workflowHref('specs/flows'))}>
          <BackIcon />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="h5" fontWeight={700}>
              {isNew ? 'ایجاد فلوی جدید' : flowData?.name || 'ویرایش فلو'}
            </Typography>
            {isDirty && <Chip label="تغییرات ذخیره نشده" color="warning" size="small" />}
          </Box>
          {!isNew && (
            <Typography variant="body2" color="text.secondary">
              {flowData?.key} - نسخه {flowData?.version} | {nodesList.length} نود
            </Typography>
          )}
        </Box>

        {isReadOnly && (
          <>
            <Tooltip title="مشاهده اسپک فلو به صورت JSON">
              <Button variant="outlined" startIcon={<CodeIcon />} onClick={handleOpenJsonDialog}>
                کد
              </Button>
            </Tooltip>
            <Alert severity="info" sx={{ py: 0 }}>
              فلوی منتشر شده قابل ویرایش نیست. یک نسخه جدید بسازید.
            </Alert>
          </>
        )}

        {!isReadOnly && (
          <>
            <Tooltip title="مشاهده و ویرایش اسپک فلو به صورت JSON">
              <Button variant="outlined" startIcon={<CodeIcon />} onClick={handleOpenJsonDialog}>
                کد
              </Button>
            </Tooltip>
            <Button variant="outlined" onClick={() => setFlowInfoDialogOpen(true)}>
              تنظیمات فلو
            </Button>
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saving || !isDirty}
            >
              {saving ? 'در حال ذخیره...' : 'ذخیره'}
            </Button>
          </>
        )}
      </Paper>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      {/* Main Content */}
      <Grid container spacing={2} sx={{ flex: 1, minHeight: 0 }}>
        {/* Nodes List */}
        <Grid item xs={12} md={4}>
          <Paper elevation={0} sx={{ height: '100%', border: 1, borderColor: 'divider', borderRadius: 3, display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6">نودها ({nodesList.length})</Typography>
              {!isReadOnly && (
                <Button startIcon={<AddIcon />} size="small" onClick={() => openNodeDialog()}>
                  افزودن نود
                </Button>
              )}
            </Box>
            <List sx={{ flex: 1, overflow: 'auto' }}>
              {nodesList.length === 0 ? (
                <ListItem>
                  <ListItemText primary="هنوز نودی اضافه نشده" secondary="برای شروع یک نود شروع اضافه کنید" />
                </ListItem>
              ) : (
                nodesList.map((node) => (
                  <ListItem
                    key={node.id}
                    sx={{
                      borderBottom: 1,
                      borderColor: 'divider',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      py: 1.5,
                      bgcolor: flowData?.initialNode === node.id 
                        ? (theme) => theme.palette.mode === 'dark' ? 'rgba(46, 125, 50, 0.15)' : 'success.lighter'
                        : (flowData?.terminalNodes ?? []).includes(node.id) 
                          ? (theme) => theme.palette.mode === 'dark' ? 'rgba(211, 47, 47, 0.15)' : 'error.lighter'
                          : 'inherit',
                    }}
                  >
                    <Box sx={{ flexShrink: 0, color: 'text.secondary' }}>{getNodeTypeIcon(node.type)}</Box>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', minWidth: 0 }}>
                          <Typography fontWeight={500} noWrap sx={{ minWidth: 0 }}>{node.name}</Typography>
                          {flowData?.initialNode === node.id && <Chip label="شروع" size="small" color="success" />}
                          {(flowData?.terminalNodes ?? []).includes(node.id) && <Chip label="پایان" size="small" color="error" />}
                        </Box>
                      }
                      secondary={
                        <Typography variant="body2" color="text.secondary" noWrap sx={{ display: 'block', minWidth: 0 }} title={`${getNodeTypeLabel(node.type)} | ${node.id}${node.next ? ` → ${node.next}` : ''}`}>
                          {getNodeTypeLabel(node.type)} | {node.id}
                          {node.next && ` → ${node.next}`}
                        </Typography>
                      }
                      sx={{ flex: 1, minWidth: 0, mr: !isReadOnly ? 1 : 0 }}
                    />
                    {!isReadOnly && (
                      <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.25 }}>
                        <Tooltip title="ویرایش">
                          <IconButton size="small" onClick={() => openNodeDialog(node)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="کپی">
                          <IconButton size="small" onClick={() => handleCloneNode(node)}>
                            <CloneIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="حذف">
                          <IconButton size="small" color="error" onClick={() => handleDeleteNode(node.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    )}
                  </ListItem>
                ))
              )}
            </List>
          </Paper>
        </Grid>

        {/* Flow Preview */}
        <Grid item xs={12} md={8}>
          <Paper elevation={0} sx={{ height: '100%', border: 1, borderColor: 'divider', borderRadius: 3, p: 2, overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Box>
                <Typography variant="h6">
                  پیش‌نمایش گراف (قابل جابه‌جایی)
                </Typography>
                {isLargeGraph ? (
                  <Chip size="small" color="warning" label="حالت بهینه رندر برای فلو بزرگ فعال است" />
                ) : null}
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                <Button size="small" variant="outlined" startIcon={<DirectionIcon />} onClick={() => setPreviewDirection((d) => (d === 'TB' ? 'LR' : 'TB'))}>
                  {previewDirection === 'TB' ? 'عمودی' : 'افقی'}
                </Button>
                <Button size="small" onClick={applyPreviewAutoLayout} startIcon={<AutoLayoutIcon />}>Auto</Button>
                <Button size="small" onClick={resetPreviewLayout} startIcon={<ResetLayoutIcon />}>Reset</Button>
                <Button size="small" onClick={exportLayoutJson}>Export</Button>
                <Button size="small" onClick={() => setLayoutIoDialogOpen(true)}>Import</Button>
                <Button size="small" variant={previewEdgeStyle === 'smoothstep' ? 'contained' : 'text'} onClick={() => setPreviewEdgeStyle('smoothstep')}>Smooth</Button>
                <Button size="small" variant={previewEdgeStyle === 'straight' ? 'contained' : 'text'} onClick={() => setPreviewEdgeStyle('straight')}>Straight</Button>
                <Button size="small" variant={previewEdgeStyle === 'bezier' ? 'contained' : 'text'} onClick={() => setPreviewEdgeStyle('bezier')}>Bezier</Button>
                <TextField
                  size="small"
                  placeholder="preset"
                  value={layoutPresetName}
                  onChange={(e) => setLayoutPresetName(e.target.value)}
                  sx={{ width: 100 }}
                />
                <Button size="small" onClick={saveLayoutPreset}>Save preset</Button>
                <Chip size="small" label={`Telemetry: ${telemetrySummary.total}`} />
                <Select
                  size="small"
                  value=""
                  displayEmpty
                  onChange={(e) => applyLayoutPreset(String(e.target.value))}
                  sx={{ minWidth: 90 }}
                >
                  <MenuItem value="" disabled>Load preset</MenuItem>
                  {presetNames.map((p) => (
                    <MenuItem key={p} value={p}>{p}</MenuItem>
                  ))}
                </Select>
              </Box>
            </Box>
            {nodesList.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
                <Typography>هنوز نودی اضافه نشده است</Typography>
                <Typography variant="body2">ابتدا یک نود "شروع" اضافه کنید</Typography>
              </Box>
            ) : (
              <Box
                sx={{
                  width: '100%',
                  height: 'calc(100% - 40px)',
                  '& .react-flow__controls': {
                    boxShadow: 2,
                    borderRadius: 1.5,
                    overflow: 'hidden',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                  },
                  '& .react-flow__controls-button': {
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                  },
                  '& .react-flow__controls-button:hover': {
                    bgcolor: 'action.hover',
                  },
                  '& .react-flow__minimap': {
                    borderRadius: 1.5,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    boxShadow: 2,
                  },
                }}
              >
                <ReactFlow
                  nodes={previewNodes}
                  edges={previewEdges}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                  minZoom={0.05}
                  maxZoom={2.5}
                  nodeTypes={flowNodeTypes as any}
                  onNodesChange={onPreviewNodesChange}
                  onConnect={onPreviewConnect}
                  onEdgeContextMenu={onEdgeContextMenu}
                  onNodeClick={(_, node) => {
                    const mapped = flowData?.nodes?.[node.id];
                    if (mapped) {
                      setSelectedPreviewNode(mapped);
                      setPreviewNodeDialogOpen(true);
                    }
                  }}
                >
                  <Background />
                  <Controls />
                  {!isLargeGraph ? <MiniMap style={{ width: 90, height: 60 }} /> : null}
                </ReactFlow>
              </Box>
            )}
            {telemetrySummary.top.length > 0 ? (
              <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {telemetrySummary.top.map((t) => (
                  <Chip key={t.event} size="small" variant="outlined" label={`${t.event}: ${t.count}`} />
                ))}
              </Box>
            ) : null}
          </Paper>
        </Grid>
      </Grid>

      {/* Flow Info Dialog */}
      <Dialog open={flowInfoDialogOpen} onClose={() => !isNew && setFlowInfoDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{isNew ? 'ایجاد فلوی جدید' : 'تنظیمات فلو'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="کلید فلو (یکتا)"
            value={flowData?.key || ''}
            onChange={(e) => {
              setFlowData((prev) => prev ? { ...prev, key: e.target.value } : null);
              setIsDirty(true);
            }}
            sx={{ mt: 2, mb: 2 }}
            placeholder="مثال: exam_centers.approval"
            disabled={!isNew}
          />
          <TextField
            fullWidth
            label="نام فلو"
            value={flowData?.name || ''}
            onChange={(e) => {
              setFlowData((prev) => prev ? { ...prev, name: e.target.value } : null);
              setIsDirty(true);
            }}
            sx={{ mb: 2 }}
            placeholder="مثال: فرایند تأیید مرکز آزمون"
          />
          <Autocomplete
            freeSolo
            options={availableDomains}
            value={flowData?.domain || ''}
            onChange={(_, newVal) => {
              setFlowData((prev) => prev ? { ...prev, domain: newVal || '' } : null);
              setIsDirty(true);
            }}
            onInputChange={(_, newVal) => {
              setFlowData((prev) => prev ? { ...prev, domain: newVal || '' } : null);
              setIsDirty(true);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                fullWidth
                label="دامین (بیزینس)"
                sx={{ mb: 2 }}
                placeholder="مثال: exam-centers"
                helperText="نام دامین یا بیزینسی که این فلو برایش استفاده می‌شود"
              />
            )}
          />
          <TextField
            fullWidth
            label="توضیحات"
            value={flowData?.description || ''}
            onChange={(e) => {
              setFlowData((prev) => prev ? { ...prev, description: e.target.value } : null);
              setIsDirty(true);
            }}
            multiline
            rows={3}
          />
        </DialogContent>
        <DialogActions>
          {!isNew && <Button onClick={() => setFlowInfoDialogOpen(false)}>بستن</Button>}
          {isNew && (
            <>
              <Button onClick={() => navigate(workflowHref('specs/flows'))}>انصراف</Button>
              <Button
                variant="contained"
                onClick={() => {
                  if (!flowData?.key || !flowData?.name) {
                    setError('نام و کلید الزامی است');
                    return;
                  }
                  setFlowInfoDialogOpen(false);
                }}
                disabled={!flowData?.key || !flowData?.name}
              >
                شروع ساخت
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* Node Edit Dialog */}
      <Dialog open={nodeDialogOpen} onClose={() => setNodeDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editingNode ? `ویرایش نود: ${editingNode.name}` : 'افزودن نود جدید'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={6}>
              <TextField
                fullWidth
                label="شناسه نود (یکتا)"
                value={nodeForm.id}
                onChange={(e) => setNodeForm({ ...nodeForm, id: e.target.value.replace(/\s/g, '_') })}
                placeholder="مثال: check_form"
                disabled={!!editingNode}
              />
            </Grid>
            <Grid item xs={6}>
              <FormControl fullWidth>
                <InputLabel>نوع نود</InputLabel>
                <Select
                  value={nodeForm.type}
                  label="نوع نود"
                  onChange={(e) => setNodeForm({ ...nodeForm, type: e.target.value })}
                >
                  {NODE_TYPES.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {type.icon}
                        {type.label}
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="نام نود"
                value={nodeForm.name}
                onChange={(e) => setNodeForm({ ...nodeForm, name: e.target.value })}
                placeholder="مثال: بررسی فرم"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="توضیحات"
                value={nodeForm.description || ''}
                onChange={(e) => setNodeForm({ ...nodeForm, description: e.target.value })}
                multiline
                rows={2}
              />
            </Grid>

            {nodeForm.type !== 'task.end' && nodeForm.type !== 'task.router' && nodeForm.type !== 'task.parallel' && (
              <Grid item xs={12}>
                <Autocomplete
                  options={nodeOptions.filter((n) => n.id !== nodeForm.id)}
                  getOptionLabel={(opt) => `${opt.label} (${opt.id})`}
                  value={nodeOptions.find((n) => n.id === nodeForm.next) || null}
                  onChange={(_, newVal) => setNodeForm({ ...nodeForm, next: newVal?.id || '' })}
                  renderInput={(params) => <TextField {...params} label="نود بعدی" />}
                />
              </Grid>
            )}

            {(nodeForm.type === 'task.form' || nodeForm.type === 'task.query') && (
              <Grid item xs={6}>
                <Autocomplete<DomainRole>
                  options={roleOptions}
                  getOptionLabel={(r) => `${r.nameFa} (${r.key})`}
                  value={roleOptions.find((r) => r.key === nodeForm.config?.assignedRole) ?? null}
                  onChange={(_, newVal) =>
                    setNodeForm({ ...nodeForm, config: { ...nodeForm.config, assignedRole: newVal?.key ?? '' } })
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="نقش مسئول"
                      helperText={
                        flowData?.domain && domainRoles.length === 0
                          ? 'نقش‌ها در تنظیمات دامنه (config.roles) تعریف می‌شوند'
                          : undefined
                      }
                    />
                  )}
                />
              </Grid>
            )}

            {nodeForm.type === 'task.form' && (
              <Grid item xs={6}>
                <Autocomplete
                  freeSolo
                  options={availableForms.map((f) => f.key)}
                  value={nodeForm.config?.formKey || ''}
                  onChange={(_, newVal) => {
                    setNodeForm({ 
                      ...nodeForm, 
                      config: { 
                        ...nodeForm.config, 
                        formKey: newVal || '',
                        formVersion: undefined // Reset version when key changes
                      } 
                    });
                  }}
                  onInputChange={(_, newVal) => {
                    setNodeForm({ 
                      ...nodeForm, 
                      config: { 
                        ...nodeForm.config, 
                        formKey: newVal || '',
                        formVersion: undefined
                      } 
                    });
                  }}
                  renderInput={(params) => (
                    <TextField 
                      {...params} 
                      label="کلید فرم" 
                      placeholder="exam_centers.hardware_form"
                      helperText={availableForms.find(f => f.key === nodeForm.config?.formKey)?.name}
                    />
                  )}
                  renderOption={(props, option) => {
                    const form = availableForms.find(f => f.key === option);
                    return (
                      <li {...props}>
                        <Box>
                          <Typography variant="body2">{option}</Typography>
                          {form && (
                            <Typography variant="caption" color="text.secondary">
                              {form.name} (v{form.version})
                            </Typography>
                          )}
                        </Box>
                      </li>
                    );
                  }}
                />
              </Grid>
            )}

            {nodeForm.type === 'task.form' && nodeForm.config?.formKey && (
              <Grid item xs={6}>
                <FormControl fullWidth>
                  <InputLabel>ورژن فرم</InputLabel>
                  <Select
                    value={nodeForm.config?.formVersion ?? ''}
                    label="ورژن فرم"
                    onChange={(e) => {
                      const value = e.target.value;
                      setNodeForm({
                        ...nodeForm,
                        config: {
                          ...nodeForm.config,
                          formVersion: value === '' ? undefined : Number(value),
                        },
                      });
                    }}
                    disabled={loadingFormVersions}
                  >
                    <MenuItem value="">
                      <em>آخرین نسخه منتشر شده (پیش‌فرض)</em>
                    </MenuItem>
                    {formVersions.map((fv) => (
                      <MenuItem key={fv.id} value={fv.version}>
                        نسخه {fv.version} - {fv.name}
                        {fv.version === Math.max(...formVersions.map(v => v.version)) && ' (جدیدترین)'}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            )}

            {nodeForm.type === 'task.form' && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="تصمیمات مجاز (با کاما جدا کنید)"
                  value={nodeForm.config?.decisions?.join(', ') || ''}
                  onChange={(e) =>
                    setNodeForm({
                      ...nodeForm,
                      config: {
                        ...nodeForm.config,
                        decisions: e.target.value.split(',').map((d) => d.trim()).filter(Boolean),
                      },
                    })
                  }
                  placeholder="APPROVE, REJECT, RETURN_FOR_CORRECTION"
                />
              </Grid>
            )}

            {nodeForm.type === 'task.form' && (
              <Grid item xs={12}>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(nodeForm.config?.wizard_item)}
                          onChange={(e) =>
                            setNodeForm({
                              ...nodeForm,
                              config: {
                                ...nodeForm.config,
                                wizard_item: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="آیتم ویزارد (wizard_item)"
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      type="number"
                      label="ترتیب ویزارد (sort_order)"
                      value={
                        typeof nodeForm.config?.sort_order === 'number'
                          ? nodeForm.config.sort_order
                          : ''
                      }
                      onChange={(e) =>
                        setNodeForm({
                          ...nodeForm,
                          config: {
                            ...nodeForm.config,
                            sort_order: e.target.value === '' ? undefined : Number(e.target.value),
                          },
                        })
                      }
                      placeholder="مثال: 1"
                    />
                  </Grid>
                </Grid>
              </Grid>
            )}

            {nodeForm.type === 'task.rules' && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="کلیدهای قوانین (با کاما جدا کنید)"
                  value={nodeForm.config?.ruleKeys?.join(', ') || ''}
                  onChange={(e) =>
                    setNodeForm({
                      ...nodeForm,
                      config: {
                        ...nodeForm.config,
                        ruleKeys: e.target.value.split(',').map((r) => r.trim()).filter(Boolean),
                      },
                    })
                  }
                  placeholder="exam_centers.validate_equipment"
                />
              </Grid>
            )}

            {nodeForm.type === 'task.router' && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>
                  شرایط مسیریابی
                </Typography>
                {(nodeForm.config?.conditions || []).map((cond, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 1, mb: 1 }}>
                    <TextField
                      size="small"
                      label="شرط"
                      value={cond.condition}
                      onChange={(e) => {
                        const newConditions = [...(nodeForm.config?.conditions || [])];
                        newConditions[idx] = { ...newConditions[idx], condition: e.target.value };
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, conditions: newConditions } });
                      }}
                      sx={{ flex: 2 }}
                    />
                    <Autocomplete
                      size="small"
                      options={nodeOptions.filter((n) => n.id !== nodeForm.id)}
                      getOptionLabel={(opt) => opt.label}
                      value={nodeOptions.find((n) => n.id === cond.next) || null}
                      onChange={(_, newVal) => {
                        const newConditions = [...(nodeForm.config?.conditions || [])];
                        newConditions[idx] = { ...newConditions[idx], next: newVal?.id || '' };
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, conditions: newConditions } });
                      }}
                      renderInput={(params) => <TextField {...params} label="نود مقصد" />}
                      sx={{ flex: 1 }}
                    />
                    <IconButton
                      color="error"
                      onClick={() => {
                        const newConditions = (nodeForm.config?.conditions || []).filter((_, i) => i !== idx);
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, conditions: newConditions } });
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                ))}
                <Button
                  startIcon={<AddIcon />}
                  size="small"
                  onClick={() => {
                    const newConditions = [...(nodeForm.config?.conditions || []), { condition: '', next: '' }];
                    setNodeForm({ ...nodeForm, config: { ...nodeForm.config, conditions: newConditions } });
                  }}
                >
                  افزودن شرط
                </Button>
              </Grid>
            )}

            {nodeForm.type === 'task.parallel' && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>
                  شاخه‌های موازی
                </Typography>
                {(nodeForm.config?.branches || []).map((branch, idx) => (
                  <Box key={idx} sx={{ display: 'flex', gap: 1, mb: 1 }}>
                    <TextField
                      size="small"
                      label="شناسه"
                      value={branch.id}
                      onChange={(e) => {
                        const newBranches = [...(nodeForm.config?.branches || [])];
                        newBranches[idx] = { ...newBranches[idx], id: e.target.value };
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, branches: newBranches } });
                      }}
                      sx={{ flex: 1 }}
                    />
                    <Autocomplete
                      size="small"
                      options={nodeOptions.filter((n) => n.id !== nodeForm.id)}
                      getOptionLabel={(opt) => opt.label}
                      value={nodeOptions.find((n) => n.id === branch.nodeKey) || null}
                      onChange={(_, newVal) => {
                        const newBranches = [...(nodeForm.config?.branches || [])];
                        newBranches[idx] = { ...newBranches[idx], nodeKey: newVal?.id || '' };
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, branches: newBranches } });
                      }}
                      renderInput={(params) => <TextField {...params} label="نود مقصد" />}
                      sx={{ flex: 1 }}
                    />
                    <Autocomplete<DomainRole>
                      size="small"
                      options={roleOptions}
                      getOptionLabel={(r) => `${r.nameFa} (${r.key})`}
                      value={roleOptions.find((r) => r.key === branch.assignedRole) ?? null}
                      onChange={(_, newVal) => {
                        const newBranches = [...(nodeForm.config?.branches || [])];
                        newBranches[idx] = { ...newBranches[idx], assignedRole: newVal?.key ?? '' };
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, branches: newBranches } });
                      }}
                      renderInput={(params) => <TextField {...params} label="نقش" />}
                      sx={{ flex: 1 }}
                    />
                    <IconButton
                      color="error"
                      onClick={() => {
                        const newBranches = (nodeForm.config?.branches || []).filter((_, i) => i !== idx);
                        setNodeForm({ ...nodeForm, config: { ...nodeForm.config, branches: newBranches } });
                      }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                ))}
                <Button
                  startIcon={<AddIcon />}
                  size="small"
                  onClick={() => {
                    const newBranches = [
                      ...(nodeForm.config?.branches || []),
                      { id: `branch_${Date.now()}`, nodeKey: '', assignedRole: '' },
                    ];
                    setNodeForm({ ...nodeForm, config: { ...nodeForm.config, branches: newBranches } });
                  }}
                >
                  افزودن شاخه
                </Button>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNodeDialogOpen(false)}>انصراف</Button>
          <Button variant="contained" onClick={handleSaveNode} disabled={!nodeForm.id || !nodeForm.name}>
            ذخیره نود
          </Button>
        </DialogActions>
      </Dialog>

      {/* JSON فلو - مشاهده و ویرایش اسپک */}
      <Dialog open={jsonDialogOpen} onClose={() => setJsonDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CodeIcon color="primary" />
            <span>JSON فلو</span>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button size="small" startIcon={<CopyIcon />} onClick={handleCopyFlowJson}>
              کپی
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                setJsonEditValue(
                  flowData ? JSON.stringify(canonicalizeFlowSpec(flowData), null, 2) : '{}'
                )
              }
            >
              بازنشانی
            </Button>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            می‌توانید اسپک فلو را به صورت JSON ببینید، ویرایش کنید یا از بیرون کپی و جایگذاری کنید. با «اعمال تغییرات» همان فلو با اسپک جدید به‌روز می‌شود.
          </Alert>
          {jsonError && <Alert severity="error" sx={{ mb: 2 }}>{jsonError}</Alert>}
          <TextField
            fullWidth
            multiline
            rows={20}
            value={jsonEditValue}
            onChange={(e) => setJsonEditValue(e.target.value)}
            inputProps={{
              dir: 'ltr',
              style: {
                textAlign: 'left',
                direction: 'ltr',
                fontFamily: 'monospace',
                fontSize: 12,
              },
            }}
            sx={{
              '& .MuiInputBase-root': {
                fontFamily: 'monospace',
                fontSize: 12,
                bgcolor: 'grey.900',
                color: 'grey.100',
              },
              '& textarea, & .MuiInputBase-input, & .MuiOutlinedInput-input': {
                textAlign: 'left !important',
                direction: 'ltr !important',
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setJsonDialogOpen(false)}>بستن</Button>
          {!isReadOnly && (
            <Button variant="contained" onClick={handleApplyFlowJson}>
              اعمال تغییرات
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Dialog open={connectDialogOpen} onClose={() => setConnectDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>افزودن ارتباط</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 2, mb: 2 }}>
            <InputLabel>نوع ارتباط</InputLabel>
            <Select value={connectionMode} label="نوع ارتباط" onChange={(e) => setConnectionMode(e.target.value as any)}>
              <MenuItem value="next">next</MenuItem>
              <MenuItem value="branch">branch (decision)</MenuItem>
              <MenuItem value="condition">condition (router)</MenuItem>
              <MenuItem value="parallel">parallel branch</MenuItem>
            </Select>
          </FormControl>
          {connectionMode === 'condition' && (
            <TextField fullWidth label="شرط" value={conditionText} onChange={(e) => setConditionText(e.target.value)} placeholder="schoolCategory == 'NORMAL'" />
          )}
          {connectionMode === 'branch' && (
            <TextField fullWidth label="Decision" value={decisionText} onChange={(e) => setDecisionText(e.target.value)} placeholder="APPROVE / REJECT / RETURN_FOR_CORRECTION" />
          )}
          {connectionMode === 'parallel' && (
            <TextField fullWidth label="Assigned Role" value={roleText} onChange={(e) => setRoleText(e.target.value)} placeholder="SANJESH_REGION" />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConnectDialogOpen(false)}>انصراف</Button>
          <Button variant="contained" onClick={applyConnectionToSpec}>ثبت ارتباط</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={layoutIoDialogOpen} onClose={() => setLayoutIoDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Import / Export Layout JSON</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={16}
            value={layoutIoValue}
            onChange={(e) => setLayoutIoValue(e.target.value)}
            inputProps={{ style: { fontFamily: 'monospace', fontSize: 12, direction: 'ltr', textAlign: 'left' } }}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLayoutIoDialogOpen(false)}>بستن</Button>
          <Button variant="contained" onClick={importLayoutJson}>اعمال Import</Button>
        </DialogActions>
      </Dialog>

      <Menu
        open={edgeMenuAnchor !== null}
        onClose={() => {
          setEdgeMenuAnchor(null);
          setSelectedEdge(null);
        }}
        anchorReference="anchorPosition"
        anchorPosition={edgeMenuAnchor ? { top: edgeMenuAnchor.mouseY, left: edgeMenuAnchor.mouseX } : undefined}
      >
        <MenuItem onClick={removeEdgeFromSpec}>حذف ارتباط</MenuItem>
      </Menu>

      <Dialog open={previewNodeDialogOpen} onClose={() => setPreviewNodeDialogOpen(false)} maxWidth="sm" fullWidth>
        {selectedPreviewNode ? (
          <>
            <DialogTitle>جزئیات نود</DialogTitle>
            <DialogContent dividers>
              <List dense>
                <ListItem>
                  <ListItemText primary="شناسه نود" secondary={selectedPreviewNode.id} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="نام نود" secondary={selectedPreviewNode.name} />
                </ListItem>
                <ListItem>
                  <ListItemText primary="نوع نود" secondary={selectedPreviewNode.type} />
                </ListItem>
                {selectedPreviewNode.description ? (
                  <ListItem>
                    <ListItemText primary="توضیحات" secondary={selectedPreviewNode.description} />
                  </ListItem>
                ) : null}
                {selectedPreviewNode.next ? (
                  <ListItem>
                    <ListItemText primary="نود بعدی" secondary={selectedPreviewNode.next} />
                  </ListItem>
                ) : null}
                {selectedPreviewNode.config?.assignedRole ? (
                  <ListItem>
                    <ListItemText primary="نقش مسئول" secondary={selectedPreviewNode.config.assignedRole} />
                  </ListItem>
                ) : null}
              </List>

              {selectedPreviewNode.config?.formKey ? (
                <Button
                  variant="outlined"
                  startIcon={<LinkIcon />}
                  onClick={() => navigate(workflowHref(`specs/forms?search=${encodeURIComponent(selectedPreviewNode.config!.formKey!)}`))}
                  fullWidth
                  sx={{ mt: 1 }}
                >
                  فرم مرتبط: {selectedPreviewNode.config.formKey}
                </Button>
              ) : null}

              {getNodeRuleKeys(selectedPreviewNode).length > 0 ? (
                <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {getNodeRuleKeys(selectedPreviewNode).map((k) => (
                    <Chip key={k} label={k} size="small" />
                  ))}
                </Box>
              ) : null}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setPreviewNodeDialogOpen(false)}>بستن</Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <Snackbar open={!!success} autoHideDuration={3000} onClose={() => setSuccess(null)} message={success} />
    </Box>
  );
}
