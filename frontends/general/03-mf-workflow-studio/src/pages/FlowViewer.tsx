import { useState, useEffect, useMemo, useCallback } from 'react';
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
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  PlayArrow as StartIcon,
  Stop as EndIcon,
  Description as FormIcon,
  Rule as RuleIcon,
  Router as RouterIcon,
  Calculate as ComputeIcon,
  Send as SendIcon,
  CallSplit as ParallelIcon,
  Search as QueryIcon,
  Link as LinkIcon,
  SwapHoriz as DirectionIcon,
  AutoFixHigh as AutoLayoutIcon,
  RestartAlt as ResetLayoutIcon,
} from '@mui/icons-material';
import { flowSpecsApi, FlowSpec } from '../api';
import '@xyflow/react/dist/style.css';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  applyNodeChanges,
  type Node,
  type NodeChange,
} from '@xyflow/react';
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

interface FlowNode {
  id: string;
  type: string;
  name: string;
  description?: string;
  next?: string;
  /** شاخه‌های تصمیم (فرم‌ها): تأیید/رد/برگشت → نود بعدی */
  branches?: Array<{ target: string; decision: string }>;
  config?: {
    formKey?: string;
    ruleKeys?: string[];
    rules?: Array<{ key?: string }>;
    assignedRole?: string;
    decisions?: string[];
    conditions?: Array<{ condition: string; next: string }>;
    branches?: Array<{ id: string; nodeKey: string; assignedRole: string }>;
    aggregation?: { onAllApprove?: string; onAnyReject?: string; onAnyReturn?: string };
    [key: string]: unknown;
  };
}

function getNodeRuleKeys(node: FlowNode): string[] {
  const a = node.config?.ruleKeys ?? [];
  const b = (node.config?.rules ?? [])
    .map((r) => String(r?.key ?? '').trim())
    .filter(Boolean);
  return [...new Set([...a, ...b].map((k) => String(k).trim()).filter(Boolean))];
}

interface FlowSpecData {
  nodes: Record<string, FlowNode>;
  initialNode: string;
  terminalNodes: string[];
}

function normalizeFlowSpec(raw: unknown): FlowSpecData | null {
  if (!raw || typeof raw !== 'object') return null;
  const spec = raw as any;
  const nodesRaw = spec.nodes;
  if (!nodesRaw || typeof nodesRaw !== 'object' || Array.isArray(nodesRaw)) return null;

  const nodes: Record<string, FlowNode> = {};
  for (const [nodeId, n] of Object.entries(nodesRaw as Record<string, any>)) {
    const node = (n && typeof n === 'object') ? (n as any) : {};
    nodes[nodeId] = {
      id: String(node.id ?? nodeId),
      type: String(node.type ?? ''),
      name: String(node.name ?? nodeId),
      description: typeof node.description === 'string' ? node.description : undefined,
      next: typeof node.next === 'string' ? node.next : undefined,
      branches: Array.isArray(node.branches) ? node.branches : undefined,
      config: (node.config && typeof node.config === 'object') ? node.config : undefined,
    };
    // Keep passthrough fields used by viewer (formKey, assignedRole, etc.)
    for (const k of ['formKey', 'assignedRole', 'end', 'startNode', 'endNodes']) {
      if (typeof node[k] !== 'undefined') (nodes[nodeId] as any)[k] = node[k];
    }
  }

  const initialNode = String(spec.initialNode ?? spec.startNode ?? '').trim();
  let terminalNodes = spec.terminalNodes;
  if (!Array.isArray(terminalNodes)) {
    const endNodes = Array.isArray(spec.endNodes) ? spec.endNodes : [];
    terminalNodes = endNodes.length > 0
      ? endNodes
      : Object.entries(nodes)
          .filter(([, n]) => n.type === 'task.end' || (n as any).end === true)
          .map(([id]) => id);
  }

  return {
    nodes,
    initialNode,
    terminalNodes: (terminalNodes as any[]).map((x) => String(x)).filter(Boolean),
  };
}

const NODE_TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'task.start': { bg: '#DCFCE7', border: '#22C55E', text: '#166534' },
  'task.end': { bg: '#FEE2E2', border: '#EF4444', text: '#991B1B' },
  'task.form': { bg: '#DBEAFE', border: '#3B82F6', text: '#1E40AF' },
  'task.rules': { bg: '#F3E8FF', border: '#A855F7', text: '#6B21A8' },
  'task.router': { bg: '#FEF3C7', border: '#F59E0B', text: '#92400E' },
  'task.compute': { bg: '#FCE7F3', border: '#EC4899', text: '#9D174D' },
  'task.send': { bg: '#CFFAFE', border: '#06B6D4', text: '#155E75' },
  'task.parallel': { bg: '#E0E7FF', border: '#6366F1', text: '#3730A3' },
  'task.query': { bg: '#CCFBF1', border: '#14B8A6', text: '#115E59' },
};

const NODE_TYPE_ICONS: Record<string, React.ReactElement> = {
  'task.start': <StartIcon fontSize="small" />,
  'task.end': <EndIcon fontSize="small" />,
  'task.form': <FormIcon fontSize="small" />,
  'task.rules': <RuleIcon fontSize="small" />,
  'task.router': <RouterIcon fontSize="small" />,
  'task.compute': <ComputeIcon fontSize="small" />,
  'task.send': <SendIcon fontSize="small" />,
  'task.parallel': <ParallelIcon fontSize="small" />,
  'task.query': <QueryIcon fontSize="small" />,
};

const NODE_TYPE_LABELS: Record<string, string> = {
  'task.start': 'شروع',
  'task.end': 'پایان',
  'task.form': 'فرم',
  'task.rules': 'قوانین',
  'task.router': 'مسیریاب',
  'task.compute': 'محاسبه',
  'task.send': 'ارسال',
  'task.parallel': 'موازی',
  'task.query': 'استعلام',
};

/** برچسب فارسی برای تصمیمات فرم */
const DECISION_LABELS: Record<string, string> = {
  APPROVE: 'تأیید',
  REJECT: 'رد',
  RETURN_FOR_CORRECTION: 'برگشت برای اصلاح',
  ACTIVATE: 'فعال‌سازی',
  ALL_APPROVED: 'همه تأیید',
  ANY_REJECTED: 'رد یکی',
  ANY_RETURNED: 'برگشت یکی',
};
function getDecisionLabel(decision: string): string {
  return DECISION_LABELS[decision] || decision;
}

/** برچسب کوتاه برای شرط مسیریاب */
function getConditionLabel(condition: string): string {
  if (condition.includes('ALL_APPROVED')) return 'همه تأیید';
  if (condition.includes('ANY_REJECTED')) return 'رد یکی';
  if (condition.includes('ANY_RETURNED')) return 'برگشت یکی';
  if (condition.includes('decision == APPROVE')) return 'تأیید';
  if (condition.includes('decision == REJECT')) return 'رد';
  if (condition.includes('decision == RETURN')) return 'برگشت';
  if (condition.length > 18) return condition.substring(0, 18) + '…';
  return condition;
}

interface FlowViewerProps {
  id: string;
}

export default function FlowViewer({ id }: FlowViewerProps) {
  const navigate = useNavigate();
  const [flow, setFlow] = useState<FlowSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<FlowNode | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [canvasNodes, setCanvasNodes] = useState<Node[]>([]);
  const [direction, setDirection] = useState<LayoutDirection>('TB');
  const [edgeStyle, setEdgeStyle] = useState<EdgeStyleMode>('smoothstep');

  useEffect(() => {
    const fetchFlow = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const response = await flowSpecsApi.get(id);
        setFlow(response.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در دریافت فلو');
      } finally {
        setLoading(false);
      }
    };
    fetchFlow();
  }, [id]);

  const flowData = useMemo(() => {
    if (!flow?.spec) return null;
    return normalizeFlowSpec(flow.spec);
  }, [flow]);
  const isLargeGraph = Object.keys(flowData?.nodes || {}).length > 120;

  const edges = useMemo(() => {
    if (!flowData?.nodes) return [];
    const highlighted = computeMainPathEdges(flowData.nodes as any, flowData.initialNode);
    return buildGraphEdges(flowData.nodes as any, {
      edgeStyle,
      highlightedPathEdges: highlighted,
      lowFidelity: isLargeGraph,
    });
  }, [flowData, edgeStyle, isLargeGraph]);

  useEffect(() => {
    if (!flowData?.nodes || !id) return;
    const key = `workflow-studio:flow-viewer-layout:${id}:${direction}`;
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, direction);
    const saved = readNodePositions(key);
    const merged = auto.map((n) => (saved[n.id] ? { ...n, position: saved[n.id] } : n));
    setCanvasNodes(merged);
  }, [flowData, id, direction]);

  const onNodesChange = useCallback(
    (changes: NodeChange<Node>[]) => {
      setCanvasNodes((prev) => {
        const next = applyNodeChanges(changes, prev);
        if (id) writeNodePositions(`workflow-studio:flow-viewer-layout:${id}:${direction}`, next);
        return next;
      });
    },
    [id, direction],
  );

  const applyAutoLayout = useCallback(() => {
    if (!flowData?.nodes || !id) return;
    const key = `workflow-studio:flow-viewer-layout:${id}:${direction}`;
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, direction);
    setCanvasNodes(auto);
    writeNodePositions(key, auto);
  }, [flowData, id, direction]);

  const resetLayout = useCallback(() => {
    if (!id || !flowData?.nodes) return;
    const key = `workflow-studio:flow-viewer-layout:${id}:${direction}`;
    localStorage.removeItem(key);
    const auto = autoLayoutNodes(flowData.nodes as any, flowData.initialNode, direction);
    setCanvasNodes(auto);
  }, [id, flowData, direction]);

  const handleNodeClick = (node: FlowNode) => {
    setSelectedNode(node);
    setDialogOpen(true);
  };

  const handleGoToForm = (formKey: string) => {
    setDialogOpen(false);
    navigate(workflowHref(`specs/forms?search=${encodeURIComponent(formKey)}`));
  };

  const handleGoToRule = (ruleKey: string) => {
    setDialogOpen(false);
    navigate(workflowHref(`specs/rules?search=${encodeURIComponent(ruleKey)}`));
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!flow || !flowData) return <Alert severity="warning">فلو یافت نشد</Alert>;

  return (
    <Box sx={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Paper elevation={0} sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <IconButton onClick={() => navigate(workflowHref('specs/flows'))}>
          <BackIcon />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" fontWeight={700}>{flow.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {flow.key} - نسخه {flow.version} | {Object.keys(flowData.nodes).length} نود
          </Typography>
        </Box>
        <Chip 
          label={flow.status === 'PUBLISHED' ? 'منتشر شده' : flow.status === 'DRAFT' ? 'پیش‌نویس' : 'آرشیو'} 
          color={flow.status === 'PUBLISHED' ? 'success' : flow.status === 'DRAFT' ? 'warning' : 'default'}
        />
      </Paper>

      {/* خلاصه مسیر اصلی (برای فلو مراکز آزمون) */}
      {flow.key === 'exam_centers.hardware_form' && (
        <Paper elevation={0} sx={{ p: 1.5, mb: 2, borderRadius: 2, border: 1, borderColor: 'primary.light', bgcolor: (t) => t.palette.mode === 'dark' ? 'rgba(25, 118, 210, 0.12)' : 'rgba(25, 118, 210, 0.06)' }}>
          <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" gutterBottom>مسیر اصلی فرایند</Typography>
          <Typography variant="body2" sx={{ direction: 'rtl', textAlign: 'right' }}>
            شروع → ثبت فرم → <strong>بررسی سنجش</strong> → <strong>تأیید فناوری</strong> → <strong>بررسی موازی</strong> (حراست، امین اموال، ارزیابی عملکرد) → جمع‌بندی → در صورت تأیید همه → <strong>رئیس منطقه</strong> → تأیید رئیس → فعال‌سازی مرکز → پایان
          </Typography>
        </Paper>
      )}

      {/* Canvas Container */}
      <Paper 
        elevation={0} 
        sx={{ flex: 1, borderRadius: 3, overflow: 'hidden', border: 1, borderColor: 'divider', position: 'relative' }}
      >
        <Paper sx={{ position: 'absolute', top: 16, left: 16, zIndex: 10, p: 1, borderRadius: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
          <Button size="small" startIcon={<DirectionIcon />} variant="outlined" onClick={() => setDirection((d) => (d === 'TB' ? 'LR' : 'TB'))}>
            {direction === 'TB' ? 'عمودی' : 'افقی'}
          </Button>
          <Button size="small" startIcon={<AutoLayoutIcon />} onClick={applyAutoLayout}>
            Auto
          </Button>
          <Button size="small" startIcon={<ResetLayoutIcon />} onClick={resetLayout}>
            Reset
          </Button>
          <Button
            size="small"
            variant={edgeStyle === 'smoothstep' ? 'contained' : 'text'}
            onClick={() => setEdgeStyle('smoothstep')}
          >
            Smooth
          </Button>
          <Button
            size="small"
            variant={edgeStyle === 'straight' ? 'contained' : 'text'}
            onClick={() => setEdgeStyle('straight')}
          >
            Straight
          </Button>
          <Button
            size="small"
            variant={edgeStyle === 'bezier' ? 'contained' : 'text'}
            onClick={() => setEdgeStyle('bezier')}
          >
            Bezier
          </Button>
        </Paper>

        {/* Legend */}
        <Paper sx={{ position: 'absolute', top: 16, right: 16, zIndex: 10, p: 1.5, borderRadius: 2, maxWidth: 200 }}>
          <Typography variant="caption" fontWeight={600} gutterBottom display="block">راهنما</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
            {Object.entries(NODE_TYPE_LABELS).map(([type, label]) => {
              const colors = NODE_TYPE_COLORS[type];
              return (
                <Chip
                  key={type}
                  label={label}
                  size="small"
                  sx={{ fontSize: '9px', height: 18, bgcolor: colors?.bg, color: colors?.text, border: `1px solid ${colors?.border}` }}
                />
              );
            })}
          </Box>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ borderTop: 1, borderColor: 'divider', pt: 0.5, mt: 0.5 }}>
            لبه سبز: تأیید · لبه قرمز: رد · نارنجی: شرط/برگشت · بنفش: نقش موازی
          </Typography>
          {isLargeGraph ? (
            <Chip
              size="small"
              color="warning"
              label="حالت بهینه برای فلو بزرگ فعال است"
              sx={{ mt: 0.75, maxWidth: '100%' }}
            />
          ) : null}
        </Paper>

        <Box
          sx={{
            width: '100%',
            height: '100%',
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
            nodes={canvasNodes}
            edges={edges}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.05}
            maxZoom={2.5}
            nodeTypes={flowNodeTypes as any}
            onNodesChange={onNodesChange}
            onNodeClick={(_, node) => {
              const mapped = flowData.nodes[node.id];
              if (mapped) handleNodeClick(mapped);
            }}
          >
            <Background />
            <Controls />
            {!isLargeGraph ? <MiniMap style={{ width: 90, height: 60 }} /> : null}
          </ReactFlow>
        </Box>
      </Paper>

      {/* Node Detail Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        {selectedNode && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ p: 1, borderRadius: 1, bgcolor: NODE_TYPE_COLORS[selectedNode.type]?.bg, color: NODE_TYPE_COLORS[selectedNode.type]?.text }}>
                  {NODE_TYPE_ICONS[selectedNode.type] || <FormIcon />}
                </Box>
                <Box>
                  <Typography variant="h6">{selectedNode.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{NODE_TYPE_LABELS[selectedNode.type] || selectedNode.type}</Typography>
                </Box>
              </Box>
            </DialogTitle>
            <DialogContent dividers>
              <List dense>
                <ListItem><ListItemText primary="شناسه نود" secondary={selectedNode.id} /></ListItem>
                {selectedNode.description && <ListItem><ListItemText primary="توضیحات" secondary={selectedNode.description} /></ListItem>}
                {selectedNode.next && <ListItem><ListItemText primary="نود بعدی" secondary={selectedNode.next} /></ListItem>}
                {selectedNode.config?.assignedRole && <ListItem><ListItemText primary="نقش مسئول" secondary={selectedNode.config.assignedRole} /></ListItem>}
              </List>

              {selectedNode.config?.formKey && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>فرم مرتبط</Typography>
                  <Button variant="outlined" startIcon={<LinkIcon />} onClick={() => handleGoToForm(selectedNode.config!.formKey!)} fullWidth>
                    {selectedNode.config.formKey}
                  </Button>
                </>
              )}

              {getNodeRuleKeys(selectedNode).length > 0 && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>قوانین مرتبط</Typography>
                  {getNodeRuleKeys(selectedNode).map((ruleKey) => (
                    <Button key={ruleKey} variant="outlined" startIcon={<LinkIcon />} onClick={() => handleGoToRule(ruleKey)} fullWidth sx={{ mb: 1 }}>
                      {ruleKey}
                    </Button>
                  ))}
                </>
              )}

              {selectedNode.config?.decisions && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>تصمیمات مجاز</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {selectedNode.config.decisions.map((d) => <Chip key={d} label={d} size="small" />)}
                  </Box>
                </>
              )}

              {selectedNode.branches && selectedNode.branches.length > 0 && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>شاخه‌های تصمیم (خروج از این نود)</Typography>
                  <List dense sx={{ bgcolor: 'grey.50', borderRadius: 1 }}>
                    {selectedNode.branches.map((b, i) => (
                      <ListItem key={i}>
                        <ListItemText
                          primary={getDecisionLabel(b.decision)}
                          secondary={`→ ${flowData?.nodes[b.target]?.name || b.target}`}
                        />
                      </ListItem>
                    ))}
                  </List>
                </>
              )}

              {selectedNode.config?.conditions && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>شرایط مسیریابی</Typography>
                  <List dense sx={{ bgcolor: 'grey.50', borderRadius: 1 }}>
                    {selectedNode.config.conditions.map((c, i) => (
                      <ListItem key={i}><ListItemText primary={getConditionLabel(c.condition)} secondary={`→ ${flowData?.nodes[c.next]?.name || c.next}`} /></ListItem>
                    ))}
                  </List>
                </>
              )}

              {selectedNode.config?.branches && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle2" gutterBottom>شاخه‌های موازی</Typography>
                  <List dense sx={{ bgcolor: 'grey.50', borderRadius: 1 }}>
                    {selectedNode.config.branches.map((b) => (
                      <ListItem key={b.id}><ListItemText primary={b.nodeKey} secondary={`نقش: ${b.assignedRole}`} /></ListItem>
                    ))}
                  </List>
                </>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDialogOpen(false)}>بستن</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
}
