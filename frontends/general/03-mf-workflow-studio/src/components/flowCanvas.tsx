import { Box, Typography } from '@mui/material';
import dagre from 'dagre';
import {
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';

export type StudioFlowNode = {
  id: string;
  type: string;
  name: string;
  next?: string;
  branches?: Array<{ target: string; decision: string }>;
  config?: {
    conditions?: Array<{ condition: string; next: string }>;
    branches?: Array<{ id: string; nodeKey: string; assignedRole: string }>;
    [key: string]: unknown;
  };
};

export type LayoutDirection = 'TB' | 'LR';
export type EdgeStyleMode = 'smoothstep' | 'bezier' | 'straight';

export function nodePalette(type: string): { bg: string; border: string; text: string } {
  switch (type) {
    case 'task.start':
      return { bg: '#1b5e20', border: '#4caf50', text: '#e8f5e9' };
    case 'task.end':
      return { bg: '#b71c1c', border: '#ef5350', text: '#ffebee' };
    case 'task.form':
      return { bg: '#0d47a1', border: '#42a5f5', text: '#e3f2fd' };
    case 'task.rules':
      return { bg: '#4a148c', border: '#ba68c8', text: '#f3e5f5' };
    case 'task.router':
      return { bg: '#6d4c41', border: '#ffb74d', text: '#fff3e0' };
    case 'task.compute':
      return { bg: '#283593', border: '#7986cb', text: '#e8eaf6' };
    case 'task.send':
      return { bg: '#006064', border: '#4dd0e1', text: '#e0f7fa' };
    case 'task.parallel':
      return { bg: '#263238', border: '#90a4ae', text: '#eceff1' };
    case 'task.query':
      return { bg: '#1b1b1b', border: '#90a4ae', text: '#eceff1' };
    default:
      return { bg: '#37474f', border: '#90a4ae', text: '#eceff1' };
  }
}

export const flowNodeTypes = {
  studioFlowNode: function StudioFlowNodeRenderer({ data, selected }: NodeProps<any>) {
    const d = data as {
      label: string;
      subLabel?: string;
      palette: { bg: string; border: string; text: string };
      direction?: LayoutDirection;
    };
    const sourcePosition = d.direction === 'LR' ? Position.Right : Position.Bottom;
    const targetPosition = d.direction === 'LR' ? Position.Left : Position.Top;
    return (
      <Box
        sx={{
          width: 220,
          px: 1,
          py: 0.8,
          borderRadius: 1.5,
          bgcolor: d.palette.bg,
          border: `2px solid ${selected ? '#ffc107' : d.palette.border}`,
          boxShadow: selected ? '0 0 0 3px rgba(255,193,7,0.45)' : 1,
          textAlign: 'center',
        }}
      >
        <Handle type="target" position={targetPosition} />
        <Typography variant="body2" sx={{ color: d.palette.text, fontWeight: 700, lineHeight: 1.25 }}>
          {d.label}
        </Typography>
        {d.subLabel ? (
          <Typography variant="caption" sx={{ color: d.palette.text, opacity: 0.9 }}>
            {d.subLabel}
          </Typography>
        ) : null}
        <Handle type="source" position={sourcePosition} />
      </Box>
    );
  },
};

export function buildGraphEdges(
  nodes: Record<string, StudioFlowNode>,
  options?: {
    edgeStyle?: EdgeStyleMode;
    highlightedPathEdges?: Set<string>;
    lowFidelity?: boolean;
  },
): Edge[] {
  const edges: Edge[] = [];
  const edgeStyle = options?.edgeStyle || 'smoothstep';
  const highlighted = options?.highlightedPathEdges || new Set<string>();
  const lowFidelity = Boolean(options?.lowFidelity);
  const push = (source: string, target: string, label?: string, color?: string, dashed?: boolean) => {
    if (!source || !target) return;
    const edgeKey = `${source}__${target}`;
    const isMainPath = highlighted.has(edgeKey);
    edges.push({
      id: `${source}__${target}__${label ?? ''}`,
      source,
      target,
      label,
      animated: !lowFidelity,
      type: edgeStyle,
      style: {
        stroke: isMainPath ? '#0ea5e9' : color || '#7a7a7a',
        strokeWidth: isMainPath ? 3 : 2,
        strokeDasharray: dashed ? '5 5' : undefined,
      },
    });
  };

  Object.values(nodes).forEach((n) => {
    if (n.next) push(n.id, n.next);
    (n.branches || []).forEach((b) => {
      const c = b.decision === 'APPROVE' ? '#059669' : b.decision === 'REJECT' ? '#dc2626' : '#d97706';
      push(n.id, b.target, b.decision, c);
    });
    (n.config?.conditions || []).forEach((c) => push(n.id, c.next, c.condition, '#f59e0b'));
    (n.config?.branches || []).forEach((b) => push(n.id, b.nodeKey, b.assignedRole, '#6366f1', true));
  });
  return edges;
}

export function computeMainPathEdges(nodes: Record<string, StudioFlowNode>, initialNode: string): Set<string> {
  const out = new Set<string>();
  if (!initialNode || !nodes[initialNode]) return out;
  const seen = new Set<string>();
  let cur = initialNode;
  while (cur && nodes[cur] && !seen.has(cur)) {
    seen.add(cur);
    const next = nodes[cur].next;
    if (!next || !nodes[next]) break;
    out.add(`${cur}__${next}`);
    cur = next;
  }
  return out;
}

export function autoLayoutNodes(
  nodes: Record<string, StudioFlowNode>,
  initialNode: string,
  direction: LayoutDirection = 'TB',
): Node[] {
  const ids = Object.keys(nodes);
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: direction,
    ranksep: direction === 'LR' ? 100 : 95,
    nodesep: direction === 'LR' ? 60 : 50,
    marginx: 20,
    marginy: 20,
  });
  g.setDefaultEdgeLabel(() => ({}));

  ids.forEach((id) => {
    g.setNode(id, { width: 230, height: 70 });
  });

  const connect = (from: string, to: string) => {
    if (!nodes[from] || !nodes[to]) return;
    g.setEdge(from, to);
  };
  ids.forEach((id) => {
    const n = nodes[id];
    if (n.next) connect(id, n.next);
    (n.branches || []).forEach((b) => connect(id, b.target));
    (n.config?.conditions || []).forEach((c) => connect(id, c.next));
    (n.config?.branches || []).forEach((b) => connect(id, b.nodeKey));
  });

  dagre.layout(g);

  const out: Node[] = ids.map((id) => {
    const n = nodes[id];
    const p = g.node(id) as { x?: number; y?: number } | undefined;
    return {
      id,
      type: 'studioFlowNode',
      position: { x: (p?.x || 0) - 115, y: (p?.y || 0) - 35 },
      data: {
        label: n.name || id,
        subLabel: n.type,
        palette: nodePalette(n.type),
        direction,
      },
    };
  });

  // Keep initial node near origin for stable mental model.
  if (initialNode) {
    const first = out.find((n) => n.id === initialNode);
    if (first) {
      const dx = first.position.x - 40;
      const dy = first.position.y - 30;
      out.forEach((n) => {
        n.position = { x: n.position.x - dx, y: n.position.y - dy };
      });
    }
  }
  return out;
}

export function readNodePositions(storageKey: string): Record<string, { x: number; y: number }> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { x: number; y: number }>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeNodePositions(storageKey: string, nodes: Node[]) {
  const obj: Record<string, { x: number; y: number }> = {};
  nodes.forEach((n) => {
    obj[n.id] = { x: n.position.x, y: n.position.y };
  });
  localStorage.setItem(storageKey, JSON.stringify(obj));
}
