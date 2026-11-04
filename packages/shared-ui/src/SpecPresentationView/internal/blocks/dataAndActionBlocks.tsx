import { useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import type { SxProps, Theme } from '@mui/material/styles';
import { Box, Chip, List, ListItem, ListItemText, Typography } from '@mui/material';
import MuiLink from '@mui/material/Link';
import { DataGrid } from '../../../DataGrid';
import {
  Table,
  TableHeaderCell,
  TableRow,
  TableCell,
  TableCellBold,
} from '../../../Table';
import { Button } from '../../../Button';
import { Chart, type ChartKind, type ChartSeriesSpec } from '../../../Chart';
import { normalizeServiceRefs } from '../../../specRuntime/normalizeServiceRefs';
import { usePresentationButtonFormSubmit } from '../../context/PresentationButtonFormSubmitContext';
import { usePresentationLinkBase } from '../../context/PresentationLinkBaseContext';
import { usePresentationValues } from '../../context/PresentationValuesContext';
import { resolvePresentationHref, resolvePresentationRouterTo } from '../../resolvePresentationHref';
import { getNodeValue, getOrderedPresentationChildren } from './valueHelpers';
import type { PresentationNodeRenderProps } from './types';
import type { PresentationNode, PresentationSubmitServiceRef } from '../../presentationTypes';

function parseSubmitServices(raw: unknown): PresentationSubmitServiceRef[] {
  const arr = normalizeServiceRefs(raw as Record<string, unknown> | null | undefined);
  const out: PresentationSubmitServiceRef[] = [];
  for (const o of arr) {
    const name = typeof o.name === 'string' ? o.name.trim() : '';
    const controller = typeof o.controller === 'string' ? o.controller.trim() : '';
    const action = typeof o.action === 'string' ? o.action.trim() : '';
    if (!name || !controller || !action) continue;
    out.push({ name, controller, action });
  }
  return out;
}

function isRecordArray(data: unknown): data is Record<string, unknown>[] {
  return Array.isArray(data) && data.length > 0 && data.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x));
}

export function DataGridBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);

  if (isRecordArray(raw)) {
    const keys = Object.keys(raw[0]!);
    const columns = keys.map((k) => ({
      key: k,
      label: k,
      bold: k === keys[0],
    }));
    return (
      <DataGrid
        columns={columns}
        data={raw}
        keyExtractor={(row: Record<string, unknown>) => {
          const id = row['id'];
          if (id !== undefined && id !== null) return String(id);
          try {
            return JSON.stringify(row);
          } catch {
            return node.id;
          }
        }}
      />
    );
  }

  return (
    <Typography variant="caption" color="text.secondary">
      datagrid: آرایهٔ آبجکت برای <code>{node.id}</code> نیست
    </Typography>
  );
}

export function TableBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);

  if (isRecordArray(raw)) {
    const keys = Object.keys(raw[0]!);
    return (
      <Table
        wrapperClassName=""
        header={
          <>
            {keys.map((k) => (
              <TableHeaderCell key={k}>{k}</TableHeaderCell>
            ))}
          </>
        }
      >
        {raw.map((row, ri) => (
          <TableRow key={`${node.id}-r-${ri}`}>
            {keys.map((k) => {
              const Cell = k === keys[0] ? TableCellBold : TableCell;
              const v = row[k];
              return (
                <Cell key={k}>{v !== undefined && v !== null ? String(v) : '—'}</Cell>
              );
            })}
          </TableRow>
        ))}
      </Table>
    );
  }

  return (
    <Typography variant="caption" color="text.secondary">
      table: داده‌ای برای <code>{node.id}</code> نیست
    </Typography>
  );
}

export function ListBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);

  if (Array.isArray(raw)) {
    return (
      <List dense>
        {raw.map((item, i) => (
          <ListItem key={`${node.id}-li-${i}`} disableGutters>
            {(() => {
              if (typeof item === 'object' && item !== null) {
                const o = item as Record<string, unknown>;
                const primary =
                  o.title ?? o.label ?? o.displayName ?? o.name ?? o.roleTitle ?? o.role_title ?? o.notation;
                const secondary = o.notation ?? o.roleNotation ?? o.role_notation;
                const primaryText = primary !== undefined && primary !== null ? String(primary) : JSON.stringify(o);
                const secondaryText =
                  secondary !== undefined && secondary !== null && String(secondary) !== primaryText
                    ? String(secondary)
                    : undefined;
                return <ListItemText primary={primaryText} secondary={secondaryText} />;
              }
              return <ListItemText primary={String(item ?? '')} />;
            })()}
          </ListItem>
        ))}
      </List>
    );
  }

  return (
    <Typography variant="caption" color="text.secondary">
      list: آرایه برای <code>{node.id}</code> نیست
    </Typography>
  );
}

function inferPresentationChartKind(node: PresentationNode): ChartKind {
  const t = node.settings?.chart?.type;
  if (t === 'bar' || t === 'line' || t === 'area' || t === 'pie') return t;
  const id = node.id.toLowerCase();
  if (id.includes('capacity') || id.includes('trend') || id.includes('line')) return 'line';
  return 'bar';
}

function numericSeriesKeysFromSampleRow(
  sample: Record<string, unknown>,
  exclude: Set<string>,
): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(sample)) {
    if (exclude.has(k)) continue;
    if (typeof v === 'number' && !Number.isNaN(v)) {
      keys.push(k);
      continue;
    }
    if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) {
      keys.push(k);
    }
  }
  return keys;
}

export function ChartBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const chartCfg = node.settings?.chart;

  if (!isRecordArray(raw)) {
    return (
      <Typography variant="caption" color="text.secondary">
        chart: آرایهٔ آبجکت برای <code>{node.id}</code> نیست (کلید در اولین ردیف component-data)
      </Typography>
    );
  }

  if (raw.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary">
        chart: داده‌ای برای <code>{node.id}</code> نیست
      </Typography>
    );
  }

  const chartType = inferPresentationChartKind(node);
  const xKey = chartCfg?.xKey?.trim() || 'label';
  const labelKey = chartCfg?.labelKey?.trim() || xKey;
  const height = typeof chartCfg?.height === 'number' && chartCfg.height > 0 ? chartCfg.height : 260;
  const showLegend = chartCfg?.legend ?? true;
  const displayTitle =
    (chartCfg?.title?.trim() ? chartCfg.title.trim() : '') ||
    (typeof node.content === 'string' && node.content.trim() ? node.content.trim() : '') ||
    node.id;

  const xAxisLabels = raw.map((row, idx) => String(row[xKey] ?? row.name ?? `item-${idx + 1}`));
  const pieLabels = raw.map((row, idx) => String(row[labelKey] ?? row.name ?? `item-${idx + 1}`));

  const seriesConfig = chartCfg?.series ?? [];
  const exclude = new Set([xKey, labelKey, 'id'].filter(Boolean) as string[]);
  const autoKeys = numericSeriesKeysFromSampleRow(raw[0]!, exclude);

  let series: ChartSeriesSpec[];
  if (seriesConfig.length > 0) {
    series = seriesConfig.map((s) => ({
      id: s.id,
      label: s.label,
      color: s.color,
      stack: s.stack,
      data: raw.map((row) => Number(row[s.dataKey] ?? 0)),
    }));
  } else if (autoKeys.length > 0) {
    series = autoKeys.map((k) => ({
      label: k,
      data: raw.map((row) => Number(row[k] ?? 0)),
    }));
  } else {
    series = [
      {
        label: displayTitle,
        data: raw.map((row) => Number(row.value ?? 0)),
      },
    ];
  }

  const hasPoints = series.some((s) => s.data.length > 0);
  if (!hasPoints) {
    return (
      <Typography variant="caption" color="text.secondary">
        chart: هیچ سری عددی برای <code>{node.id}</code> یافت نشد
      </Typography>
    );
  }

  return (
    <Box sx={{ width: '100%' }}>
      <Chart
        type={chartType}
        title={displayTitle}
        height={height}
        xAxisLabels={xAxisLabels}
        pieLabels={pieLabels}
        showLegend={showLegend}
        series={series}
      />
    </Box>
  );
}

function resolveButtonLabelHref(
  node: PresentationNode,
  raw: unknown,
): { label: string; href?: string; navigateTo?: string } {
  const staticLabel = typeof node.content === 'string' ? node.content.trim() : '';
  const staticHref = typeof node.href === 'string' ? node.href.trim() : '';
  const staticNavigateTo = typeof node.navigateTo === 'string' ? node.navigateTo.trim() : '';
  let label = staticLabel || node.id;
  let href = staticHref !== '' && staticHref !== '#' ? staticHref : undefined;
  let navigateTo = staticNavigateTo !== '' && staticNavigateTo !== '#' ? staticNavigateTo : undefined;

  if (raw !== undefined && raw !== null) {
    if (typeof raw === 'string') {
      label = raw;
    } else if (typeof raw === 'object') {
      const o = raw as { label?: unknown; href?: unknown; navigateTo?: unknown };
      if (o.label != null) label = String(o.label);
      if (o.href != null) {
        const h = String(o.href).trim();
        href = h !== '' && h !== '#' ? h : undefined;
      }
      if (o.navigateTo != null) {
        const n = String(o.navigateTo).trim();
        navigateTo = n !== '' && n !== '#' ? n : undefined;
      }
    }
  }
  return { label, href, navigateTo };
}

function resolveButtonIcon(node: PresentationNode, raw: unknown): string | undefined {
  const staticIcon =
    typeof node.settings?.icon === 'string' ? node.settings.icon.trim() : '';
  if (raw !== undefined && raw !== null && typeof raw === 'object') {
    const o = raw as { icon?: unknown };
    if (o.icon != null) {
      const v = String(o.icon).trim();
      if (v) return v;
    }
  }
  return staticIcon || undefined;
}

function buttonNodeStyleSx(nodeStyle: Record<string, unknown> | undefined): SxProps<Theme> | undefined {
  if (!nodeStyle || typeof nodeStyle !== 'object') return undefined;
  return nodeStyle as SxProps<Theme>;
}

export function ButtonFormBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const { label } = resolveButtonLabelHref(node, raw);
  const icon = resolveButtonIcon(node, raw);
  const styleSx = buttonNodeStyleSx(node.style);
  const method = node.formMethod === 'post' ? 'post' : 'get';
  const action = typeof node.formAction === 'string' ? node.formAction : '';
  const fields = Array.isArray(node.fields) ? node.fields : [];
  const submitSvcs = parseSubmitServices(node.submitService);
  const xhrSubmit = usePresentationButtonFormSubmit();
  const [pending, setPending] = useState(false);
  const [xhrError, setXhrError] = useState<string | null>(null);

  const collectFieldValues = (): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const f of fields) {
      if (f.type !== 'hidden') continue;
      const paramName = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
      out[paramName] = f.value != null ? String(f.value) : '';
    }
    return out;
  };

  if (submitSvcs.length > 0) {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          maxWidth: '100%',
        }}
      >
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              if (!xhrSubmit) {
                setXhrError('ارسال پرزنتیشن پیکربندی نشده است (onButtonFormSubmit).');
                return;
              }
              setXhrError(null);
              setPending(true);
              try {
                const result = await xhrSubmit({
                  nodeId: node.id,
                  values: collectFieldValues(),
                  submitServices: submitSvcs,
                  formMethod: method,
                });
                if (!result.ok) {
                  setXhrError(result.message);
                }
              } finally {
                setPending(false);
              }
            })();
          }}
          sx={{ display: 'inline-flex', maxWidth: '100%', alignItems: 'center' }}
        >
          {fields.map((f) => {
            if (f.type !== 'hidden') return null;
            const name = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
            const value = f.value != null ? String(f.value) : '';
            return <input key={f.id} type="hidden" name={name} value={value} />;
          })}
          <Button type="submit" variant="secondary" icon={icon} sx={styleSx} disabled={pending}>
            {label}
          </Button>
        </Box>
        {xhrError ? (
          <Typography variant="caption" color="error" component="div" sx={{ mt: 0.25 }}>
            {xhrError}
          </Typography>
        ) : null}
      </Box>
    );
  }

  return (
    <Box
      component="form"
      method={method}
      action={action}
      sx={{ display: 'inline-flex', maxWidth: '100%', alignItems: 'center' }}
    >
      {fields.map((f) => {
        if (f.type !== 'hidden') return null;
        const name = typeof f.name === 'string' && f.name.trim() !== '' ? f.name.trim() : f.id;
        const value = f.value != null ? String(f.value) : '';
        return <input key={f.id} type="hidden" name={name} value={value} />;
      })}
      <Button type="submit" variant="secondary" icon={icon} sx={styleSx}>
        {label}
      </Button>
    </Box>
  );
}

export function ButtonBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const linkBase = usePresentationLinkBase();
  const raw = getNodeValue(node, values);
  const { label, href, navigateTo } = resolveButtonLabelHref(node, raw);
  const icon = resolveButtonIcon(node, raw);
  const styleSx = buttonNodeStyleSx(node.style);

  const resolvedNavigateTo =
    navigateTo && navigateTo.trim() !== '' && navigateTo !== '#'
      ? resolvePresentationRouterTo(navigateTo.trim(), linkBase)
      : '';
  if (resolvedNavigateTo) {
    return (
      <Button
        variant="secondary"
        component={RouterLink}
        to={resolvedNavigateTo}
        icon={icon}
        sx={[{ textDecoration: 'none' }, ...(styleSx != null ? [styleSx] : [])] as SxProps<Theme>}
      >
        {label}
      </Button>
    );
  }

  if (href) {
    return (
      <Button
        variant="secondary"
        component={MuiLink}
        href={resolvePresentationHref(href, linkBase)}
        icon={icon}
        sx={[{ textDecoration: 'none' }, ...(styleSx != null ? [styleSx] : [])] as SxProps<Theme>}
      >
        {label}
      </Button>
    );
  }
  return (
    <Button variant="secondary" type="button" icon={icon} sx={styleSx}>
      {label}
    </Button>
  );
}

export function ButtonGroupBlock(props: PresentationNodeRenderProps) {
  const { node, renderChild } = props;
  const children = getOrderedPresentationChildren(node);
  if (children.length === 0) {
    return null;
  }
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }} role="group">
      {children.map((c) => (
        <Box key={c.id} sx={{ display: 'inline-flex', maxWidth: '100%' }}>
          {renderChild(c)}
        </Box>
      ))}
    </Box>
  );
}

export function ChipBlock({ node }: { node: PresentationNode }) {
  const { values } = usePresentationValues();
  const raw = getNodeValue(node, values);
  const label = raw !== undefined && raw !== null ? String(raw) : node.id;
  return <Chip size="small" label={label} variant="outlined" />;
}

export function renderDataAndActionBlock(props: PresentationNodeRenderProps): ReactNode | null {
  const { node } = props;

  switch (node.type) {
    case 'datagrid':
      return <DataGridBlock node={node} />;
    case 'table':
      return <TableBlock node={node} />;
    case 'list':
      return <ListBlock node={node} />;
    case 'chart':
      return <ChartBlock node={node} />;
    case 'button':
      return <ButtonBlock node={node} />;
    case 'button-form':
      return <ButtonFormBlock node={node} />;
    case 'button-group':
      return <ButtonGroupBlock {...props} />;
    case 'chip':
      return <ChipBlock node={node} />;
    default:
      return null;
  }
}
