import React, { useState, useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Button,
  TextField,
  InputAdornment,
  CircularProgress,
  Alert,
  TablePagination,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
  Divider,
  List,
  ListItem,
  Snackbar,
} from '@mui/material'
import {
  Search as SearchIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
  Publish as PublishIcon,
  Rule as RuleIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  Archive as ArchiveIcon,
  ContentCopy as CloneIcon,
  Undo as RevertIcon,
  AccountTree as FlowIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Code as JsonIcon,
} from '@mui/icons-material'
import { ruleSpecsApi, flowSpecsApi, RuleSpec, FlowSpec } from '../api'
import { ReadOnlyJsonPreviewModal } from '../components/ReadOnlyJsonPreviewModal'

interface RuleCondition {
  id: string;
  expression: string;
  errorMessage: string;
}

interface RuleSpecData {
  type?: string;
  conditions?: RuleCondition[];
}

interface FlowNode {
  id?: string;
  name?: string;
  type?: string;
  ruleKeys?: string[];
  config?: {
    ruleKeys?: string[];
    rules?: Array<{ key?: string }>;
  };
}

interface FlowSpecData {
  nodes?: Record<string, FlowNode>;
  /** ارجاع صریح به rule specs (مثلاً seed پیش‌ثبت‌نام بدون نود task.rules) */
  meta?: {
    ruleSpecKeys?: string[];
  };
}

function getNodeRuleKeys(node: FlowNode): string[] {
  const a = node.config?.ruleKeys ?? [];
  const b = node.ruleKeys ?? [];
  const c = (node.config?.rules ?? [])
    .map((r) => String(r?.key ?? '').trim())
    .filter(Boolean);
  return [...new Set([...a, ...b, ...c].map((k) => String(k).trim()).filter(Boolean))];
}

interface RuleUsage {
  flowId: string;
  flowKey: string;
  flowName: string;
  /** یکتا برای ادغام: فلوهای با همین key یا name فقط یک بار نمایش داده می‌شوند */
  _groupKey: string;
  versions: number[];
  nodes: Array<{ id: string; name: string }>;
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'پیش‌نویس',
  PUBLISHED: 'منتشر شده',
  ARCHIVED: 'آرشیو شده',
};

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'default',
};

export default function RuleSpecs() {
  const location = useLocation()
  const navigate = useNavigate()
  const [rules, setRules] = useState<RuleSpec[]>([])
  const [flows, setFlows] = useState<FlowSpec[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [total, setTotal] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [selectedRule, setSelectedRule] = useState<RuleSpec | null>(null)
  
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  })

  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false)
  const [jsonPreviewTitle, setJsonPreviewTitle] = useState('')
  const [jsonPreviewText, setJsonPreviewText] = useState('')

  const openRuleJsonPreview = (rule: RuleSpec) => {
    const exportData = {
      key: rule.key,
      name: rule.name,
      description: rule.description,
      domain: rule.domain,
      version: rule.version,
      status: rule.status,
      spec: rule.spec,
    }
    setJsonPreviewTitle(`JSON قانون — ${rule.name || rule.key} (v${rule.version})`)
    setJsonPreviewText(JSON.stringify(exportData, null, 2))
    setJsonPreviewOpen(true)
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const search = params.get('search')
    if (search) setSearchTerm(search)
  }, [location.search])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [rulesResponse, flowsResponse] = await Promise.all([
        ruleSpecsApi.list({ page: page + 1, limit: rowsPerPage }),
        flowSpecsApi.list({ limit: 100 }),
      ])
      setRules(rulesResponse.data.items)
      setTotal(rulesResponse.data.pagination.total)
      setFlows(flowsResponse.data.items)
      setError(null)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError('خطا در دریافت اطلاعات')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [page, rowsPerPage])

  const ruleUsageMap = useMemo(() => {
    const map: Record<string, RuleUsage[]> = {};
    const normalize = (s: string) => (s || '').trim().toLowerCase();
    const getFlowMeta = (f: FlowSpec) => {
      const key = (f as FlowSpec & { flow_key?: string }).key ?? (f as FlowSpec & { flow_key?: string }).flow_key ?? '';
      const name = (f as FlowSpec & { flow_name?: string }).name ?? (f as FlowSpec & { flow_name?: string }).flow_name ?? '';
      const id = (f as FlowSpec & { flow_id?: string }).id ?? (f as FlowSpec & { flow_id?: string }).flow_id ?? '';
      const version = Number((f as FlowSpec & { flow_version?: number }).version ?? (f as FlowSpec & { flow_version?: number }).flow_version ?? 0);
      return { key, name, id, version };
    };
    /** یک کلید یکتا برای «همان فرایند»: اول name تا نسخه‌های مختلف یک فرایند (با نام یکسان) فقط یک بار نمایش داده شوند، بعد key، در نهایت id */
    const flowGroupKey = (key: string, name: string, id: string) =>
      normalize(name) || normalize(key) || id;

    flows.forEach((flow) => {
      const { key: flowKey, name: flowName, id: flowId, version: flowVersion } = getFlowMeta(flow);
      const spec = flow.spec as unknown as FlowSpecData;
      const metaRuleKeys = spec.meta?.ruleSpecKeys;
      const hasNodes = spec.nodes && Object.keys(spec.nodes).length > 0;
      if (!hasNodes && !(Array.isArray(metaRuleKeys) && metaRuleKeys.length > 0)) return;

      const gk = flowGroupKey(flowKey, flowName, flowId);
      const flowKeyNorm = normalize(flowKey);
      const flowNameNorm = normalize(flowName);

      const addRuleUsage = (ruleKey: string, nodeId: string, nodeLabel: string) => {
        if (!map[ruleKey]) map[ruleKey] = [];
        const existing = map[ruleKey].find(
          (u) =>
            u._groupKey === gk ||
            (flowKeyNorm && normalize(u.flowKey) === flowKeyNorm) ||
            (flowNameNorm && normalize(u.flowName) === flowNameNorm)
        );
        if (existing) {
          if (!existing.versions.includes(flowVersion)) {
            existing.versions.push(flowVersion);
          }
          existing.nodes.push({ id: nodeId, name: nodeLabel });
          if (flowVersion >= Math.max(...existing.versions)) {
            existing.flowId = flowId;
            existing.flowKey = flowKey;
            existing.flowName = flowName;
          }
        } else {
          map[ruleKey].push({
            flowId,
            flowKey,
            flowName,
            _groupKey: gk,
            versions: [flowVersion],
            nodes: [{ id: nodeId, name: nodeLabel }],
          });
        }
      };

      if (spec.nodes) {
        Object.entries(spec.nodes).forEach(([nodeId, raw]) => {
          const node = raw as FlowNode;
          getNodeRuleKeys(node).forEach((ruleKey) => {
            addRuleUsage(ruleKey, node.id ?? nodeId, node.name || nodeId);
          });
        });
      }

      if (Array.isArray(metaRuleKeys)) {
        metaRuleKeys.forEach((rk) => {
          const ruleKey = String(rk).trim();
          if (ruleKey) addRuleUsage(ruleKey, '(meta)', 'ارجاع در meta فلو');
        });
      }
    });
    Object.values(map).forEach((entries) => {
      entries.forEach((e) => e.versions.sort((a, b) => a - b));
    });

    // ادغام نهایی: یک فرایند = یک flowKey (همه نسخه‌ها key یکسان دارند). پس با key ادغام کن تا فقط یک چیپ بماند.
    Object.keys(map).forEach((ruleKey) => {
      const byFlowKey = new Map<string, RuleUsage>();
      for (const u of map[ruleKey]) {
        const mergeKey = normalize(u.flowKey) || normalize(u.flowName) || u._groupKey;
        const existing = byFlowKey.get(mergeKey);
        if (existing) {
          existing.versions = [...new Set([...existing.versions, ...u.versions])].sort((a, b) => a - b);
          existing.nodes.push(...u.nodes);
          if (u.versions.length > 0 && Math.max(...u.versions) >= Math.max(...existing.versions)) {
            existing.flowId = u.flowId;
            existing.flowKey = u.flowKey;
            existing.flowName = u.flowName;
          }
        } else {
          byFlowKey.set(mergeKey, { ...u, versions: [...u.versions], nodes: [...u.nodes] });
        }
      }
      map[ruleKey] = Array.from(byFlowKey.values());
    });
    return map;
  }, [flows]);

  const handlePublish = async (id: string) => {
    try {
      await ruleSpecsApi.publish(id)
      setSnackbar({ open: true, message: 'قانون با موفقیت منتشر شد', severity: 'success' })
      fetchData()
    } catch (err) {
      console.error('Error publishing rule:', err)
      setSnackbar({ open: true, message: 'خطا در انتشار قانون', severity: 'error' })
    }
  }

  const handleArchive = async (id: string) => {
    try {
      await ruleSpecsApi.archive(id)
      setSnackbar({ open: true, message: 'قانون آرشیو شد', severity: 'success' })
      fetchData()
    } catch (err) {
      console.error('Error archiving rule:', err)
      setSnackbar({ open: true, message: 'خطا در آرشیو قانون', severity: 'error' })
    }
  }

  const handleClone = async (id: string) => {
    try {
      await ruleSpecsApi.clone(id)
      setSnackbar({ open: true, message: 'نسخه جدید قانون ایجاد شد', severity: 'success' })
      fetchData()
    } catch (err) {
      console.error('Error cloning rule:', err)
      setSnackbar({ open: true, message: 'خطا در کپی قانون', severity: 'error' })
    }
  }

  const handleRevertToDraft = async (id: string) => {
    if (!confirm('آیا از برگرداندن این قانون به پیش‌نویس اطمینان دارید؟')) return
    try {
      await ruleSpecsApi.revertToDraft(id)
      setSnackbar({ open: true, message: 'قانون به پیش‌نویس برگردانده شد', severity: 'success' })
      fetchData()
    } catch (err) {
      console.error('Error reverting rule to draft:', err)
      setSnackbar({ open: true, message: 'خطا در برگرداندن قانون', severity: 'error' })
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('آیا از حذف این قانون اطمینان دارید؟')) return
    try {
      await ruleSpecsApi.delete(id)
      setSnackbar({ open: true, message: 'قانون حذف شد', severity: 'success' })
      fetchData()
    } catch (err) {
      console.error('Error deleting rule:', err)
      setSnackbar({ open: true, message: 'خطا در حذف قانون', severity: 'error' })
    }
  }

  const handleViewRule = async (rule: RuleSpec) => {
    try {
      const response = await ruleSpecsApi.get(rule.id)
      setSelectedRule(response.data)
      setViewDialogOpen(true)
    } catch (err) {
      console.error('Error fetching rule details:', err)
    }
  }

  const filteredRules = searchTerm
    ? rules.filter(
        (r) =>
          r.name.includes(searchTerm) ||
          r.key.includes(searchTerm) ||
          r.description?.includes(searchTerm)
      )
    : rules

  // Group rules by key for version management
  const groupedRules = useMemo(() => {
    const grouped: Record<string, RuleSpec[]> = {};
    filteredRules.forEach((rule) => {
      if (!grouped[rule.key]) {
        grouped[rule.key] = [];
      }
      grouped[rule.key].push(rule);
    });
    // Sort versions descending (newest first) within each group
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => b.version - a.version);
    });
    return grouped;
  }, [filteredRules]);

  // State for expanded rule groups (by key)
  const [expandedRuleKeys, setExpandedRuleKeys] = useState<Set<string>>(new Set());

  const toggleRuleKey = (key: string) => {
    setExpandedRuleKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const getRuleSpec = (rule: RuleSpec): RuleSpecData | null => {
    if (!rule.spec) return null
    return rule.spec as unknown as RuleSpecData
  }

  const getConditionCount = (rule: RuleSpec): number => {
    const spec = getRuleSpec(rule)
    return spec?.conditions?.length || 0
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            تعاریف قوانین
          </Typography>
          <Typography variant="body1" color="text.secondary">
            مدیریت و تعریف قوانین اعتبارسنجی و کسب‌وکار
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <IconButton onClick={fetchData} disabled={loading}>
            <RefreshIcon />
          </IconButton>
          <Button 
            variant="contained" 
            startIcon={<AddIcon />} 
            sx={{ borderRadius: 2 }}
            onClick={() => navigate(workflowHref('specs/rules/new'))}
          >
            قانون جدید
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <TextField
            size="small"
            placeholder="جستجوی قانون..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
            sx={{ width: 300 }}
          />
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: 40 }}></TableCell>
                    <TableCell align="right">نام قانون</TableCell>
                    <TableCell align="right" sx={{ maxWidth: 100 }}>کلید</TableCell>
                    <TableCell align="right">استفاده در فلو</TableCell>
                    <TableCell align="right" sx={{ width: 70 }}>نسخه</TableCell>
                    <TableCell align="right" sx={{ width: 80 }}>تعداد شرط</TableCell>
                    <TableCell align="right" sx={{ width: 90 }}>وضعیت</TableCell>
                    <TableCell align="right">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {Object.keys(groupedRules).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">قانونی یافت نشد</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    Object.entries(groupedRules).map(([ruleKey, versions]) => {
                      const latestRule = versions[0];
                      const hasMultipleVersions = versions.length > 1;
                      const isExpanded = expandedRuleKeys.has(ruleKey);

                      const renderRuleRow = (rule: RuleSpec, isSubRow: boolean = false) => {
                        const usages = ruleUsageMap[rule.key] || [];
                        const conditionCount = getConditionCount(rule);
                        
                        return (
                          <TableRow 
                            key={rule.id} 
                            hover
                            sx={{
                              bgcolor: isSubRow ? (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' : undefined,
                            }}
                          >
                            <TableCell sx={{ width: 40, p: 0.5 }}>
                              {!isSubRow && hasMultipleVersions && (
                                <IconButton 
                                  size="small" 
                                  onClick={() => toggleRuleKey(ruleKey)}
                                  sx={{ ml: 0.5 }}
                                >
                                  {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                                </IconButton>
                              )}
                            </TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: isSubRow ? 3 : 0 }}>
                                <Typography fontWeight={isSubRow ? 400 : 500}>
                                  {isSubRow ? `↳ نسخه ${rule.version}` : rule.name}
                                </Typography>
                                {!isSubRow && hasMultipleVersions && (
                                  <Chip 
                                    label={`${versions.length} نسخه`} 
                                    size="small" 
                                    variant="outlined"
                                    color="info"
                                    onClick={() => toggleRuleKey(ruleKey)}
                                    sx={{ 
                                      cursor: 'pointer',
                                      '& .MuiChip-label': { fontSize: '0.7rem' },
                                    }}
                                  />
                                )}
                              </Box>
                            </TableCell>
                            <TableCell sx={{ maxWidth: 100 }}>
                              {!isSubRow && (
                                <Tooltip title={rule.key} arrow placement="top">
                                  <Typography 
                                    variant="body2" 
                                    color="text.secondary" 
                                    sx={{ 
                                      fontFamily: 'monospace',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      maxWidth: 100,
                                      cursor: 'help',
                                    }}
                                  >
                                    {rule.key.length > 12 ? `${rule.key.substring(0, 12)}...` : rule.key}
                                  </Typography>
                                </Tooltip>
                              )}
                            </TableCell>
                            <TableCell>
                              {!isSubRow ? (
                                usages.length === 0 ? (
                                  <Typography variant="body2" color="text.secondary">
                                    استفاده نشده
                                  </Typography>
                                ) : (
                                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                                    {usages.map((usage) => (
                                      <Tooltip
                                        key={usage._groupKey}
                                        title={
                                          <Box>
                                            <Typography variant="caption" fontWeight={600} display="block" gutterBottom>
                                              نسخه‌های فلو: v{usage.versions.join(', v')}
                                            </Typography>
                                            <Typography variant="caption" fontWeight={600}>نودهای استفاده‌کننده:</Typography>
                                            {usage.nodes.map((node) => (
                                              <Typography key={node.id} variant="caption" display="block">
                                                • {node.name} ({node.id})
                                              </Typography>
                                            ))}
                                          </Box>
                                        }
                                        arrow
                                        placement="top"
                                      >
                                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                                          <Chip
                                            icon={<FlowIcon sx={{ fontSize: 14 }} />}
                                            label={usage.flowName}
                                            size="small"
                                            variant="outlined"
                                            color="primary"
                                            onClick={() => navigate(workflowHref(`specs/flows/${usage.flowId}`))}
                                            sx={{
                                              cursor: 'pointer',
                                              '& .MuiChip-label': { fontSize: '0.75rem' },
                                            }}
                                          />
                                          {usage.versions.length > 0 && (
                                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                                              (v{usage.versions.join(', v')})
                                            </Typography>
                                          )}
                                        </Box>
                                      </Tooltip>
                                    ))}
                                  </Box>
                                )
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Chip label={`v${rule.version}`} size="small" variant="outlined" />
                            </TableCell>
                            <TableCell>{conditionCount}</TableCell>
                            <TableCell>
                              <Chip
                                label={STATUS_LABELS[rule.status] || rule.status}
                                size="small"
                                color={STATUS_COLORS[rule.status] || 'default'}
                              />
                            </TableCell>
                            <TableCell>
                              <Tooltip title="مشاهده جزئیات">
                                <IconButton size="small" color="primary" onClick={() => handleViewRule(rule)}>
                                  <ViewIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="مشاهده و کپی JSON">
                                <IconButton size="small" onClick={() => openRuleJsonPreview(rule)}>
                                  <JsonIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title={rule.status === 'DRAFT' ? 'ویرایش قانون' : 'مشاهده (فقط خواندنی)'}>
                                <IconButton 
                                  size="small" 
                                  color="secondary"
                                  onClick={() => navigate(workflowHref(`specs/rules/${rule.id}/edit`))}
                                >
                                  <EditIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="ایجاد نسخه جدید (کپی)">
                                <IconButton size="small" color="info" onClick={() => handleClone(rule.id)}>
                                  <CloneIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              {rule.status === 'DRAFT' && (
                                <>
                                  <Tooltip title="انتشار">
                                    <IconButton size="small" color="success" onClick={() => handlePublish(rule.id)}>
                                      <PublishIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="حذف">
                                    <IconButton size="small" color="error" onClick={() => handleDelete(rule.id)}>
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              {rule.status === 'PUBLISHED' && (
                                <>
                                  <Tooltip title="برگرداندن به پیش‌نویس">
                                    <IconButton size="small" color="warning" onClick={() => handleRevertToDraft(rule.id)}>
                                      <RevertIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="آرشیو">
                                    <IconButton size="small" onClick={() => handleArchive(rule.id)}>
                                      <ArchiveIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              {rule.status === 'ARCHIVED' && (
                                <Tooltip title="برگرداندن به پیش‌نویس">
                                  <IconButton size="small" color="warning" onClick={() => handleRevertToDraft(rule.id)}>
                                    <RevertIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      };

                      return (
                        <React.Fragment key={ruleKey}>
                          {renderRuleRow(latestRule, false)}
                          {hasMultipleVersions && isExpanded && 
                            versions.slice(1).map((version) => renderRuleRow(version, true))
                          }
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={total}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10))
                setPage(0)
              }}
              labelRowsPerPage="تعداد در صفحه:"
              labelDisplayedRows={({ from, to, count }) =>
                `${from}-${to} از ${count !== -1 ? count : `بیش از ${to}`}`
              }
            />
          </>
        )}
      </Paper>

      {/* View Rule Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="md" fullWidth>
        {selectedRule && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RuleIcon color="primary" />
                <Typography variant="h6">{selectedRule.name}</Typography>
                <Chip 
                  label={STATUS_LABELS[selectedRule.status]} 
                  size="small" 
                  color={STATUS_COLORS[selectedRule.status] || 'default'}
                  sx={{ ml: 'auto' }}
                />
              </Box>
            </DialogTitle>
            <DialogContent dividers>
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  اطلاعات پایه
                </Typography>
                <Paper variant="outlined" sx={{ p: 2 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">کلید</Typography>
                      <Typography fontFamily="monospace">{selectedRule.key}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">نسخه</Typography>
                      <Typography>v{selectedRule.version}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">نوع قانون</Typography>
                      <Typography>{getRuleSpec(selectedRule)?.type || 'validation'}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">تعداد شرایط</Typography>
                      <Typography>{getRuleSpec(selectedRule)?.conditions?.length || 0}</Typography>
                    </Box>
                  </Box>
                  {selectedRule.description && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="caption" color="text.secondary">توضیحات</Typography>
                      <Typography>{selectedRule.description}</Typography>
                    </Box>
                  )}
                </Paper>
              </Box>

              {/* Flow Usage */}
              {ruleUsageMap[selectedRule.key] && ruleUsageMap[selectedRule.key].length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    استفاده در فلوها
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {ruleUsageMap[selectedRule.key].map((usage) => (
                      <Chip
                        key={usage.flowKey}
                        label={usage.versions.length > 0 ? `${usage.flowName} (v${usage.versions.join(', v')})` : usage.flowName}
                        icon={<FlowIcon />}
                        onClick={() => {
                          setViewDialogOpen(false)
                          navigate(workflowHref(`specs/flows/${usage.flowId}`))
                        }}
                        sx={{ cursor: 'pointer' }}
                      />
                    ))}
                  </Box>
                </Box>
              )}

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                شرایط قانون
              </Typography>
              
              {getRuleSpec(selectedRule)?.conditions && getRuleSpec(selectedRule)!.conditions!.length > 0 ? (
                <List sx={{ bgcolor: 'action.hover', borderRadius: 2, border: 1, borderColor: 'divider' }}>
                  {getRuleSpec(selectedRule)!.conditions!.map((condition, index) => (
                    <ListItem 
                      key={condition.id || index}
                      sx={{ 
                        flexDirection: 'column', 
                        alignItems: 'flex-start',
                        borderBottom: index < getRuleSpec(selectedRule)!.conditions!.length - 1 ? 1 : 0,
                        borderColor: 'divider',
                        py: 2,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, width: '100%' }}>
                        <CheckIcon color="success" fontSize="small" />
                        <Typography variant="subtitle2" fontWeight={600}>شرط {index + 1}</Typography>
                        {condition.id && (
                          <Chip label={condition.id} size="small" variant="outlined" color="primary" sx={{ ml: 'auto' }} />
                        )}
                      </Box>
                      <Paper 
                        variant="outlined" 
                        sx={{ 
                          p: 2, 
                          width: '100%', 
                          bgcolor: 'background.default',
                          fontFamily: 'monospace',
                          fontSize: '0.85rem',
                          mb: 1.5,
                          borderRadius: 2,
                          overflow: 'auto',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                        }}
                      >
                        <code>{condition.expression}</code>
                      </Paper>
                      <Box sx={{ 
                        display: 'flex', 
                        alignItems: 'flex-start', 
                        gap: 1, 
                        p: 1.5, 
                        bgcolor: 'error.main', 
                        borderRadius: 1.5,
                        width: '100%',
                        opacity: 0.9,
                      }}>
                        <ErrorIcon sx={{ color: 'error.contrastText', fontSize: 20, mt: 0.25 }} />
                        <Typography variant="body2" sx={{ color: 'error.contrastText' }}>
                          {condition.errorMessage}
                        </Typography>
                      </Box>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Alert severity="info">هیچ شرطی برای این قانون تعریف نشده است</Alert>
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
              <Button onClick={() => setViewDialogOpen(false)}>بستن</Button>
              {selectedRule.status === 'DRAFT' && (
                <Button 
                  variant="contained" 
                  startIcon={<EditIcon />}
                  onClick={() => {
                    setViewDialogOpen(false)
                    navigate(workflowHref(`specs/rules/${selectedRule.id}/edit`))
                  }}
                >
                  ویرایش قانون
                </Button>
              )}
              {selectedRule.status === 'PUBLISHED' && (
                <Button 
                  variant="outlined" 
                  startIcon={<CloneIcon />}
                  onClick={() => {
                    handleClone(selectedRule.id)
                    setViewDialogOpen(false)
                  }}
                >
                  ایجاد نسخه جدید
                </Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      <ReadOnlyJsonPreviewModal
        open={jsonPreviewOpen}
        onClose={() => setJsonPreviewOpen(false)}
        title={jsonPreviewTitle}
        subtitle="فقط مشاهده؛ در صورت نیاز با دکمه زیر کپی کنید."
        jsonText={jsonPreviewText}
      />

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setSnackbar({ ...snackbar, open: false })} 
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
