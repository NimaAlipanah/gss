import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
  Snackbar,
} from '@mui/material'
import {
  Search as SearchIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Publish as PublishIcon,
  Archive as ArchiveIcon,
  ContentCopy as CloneIcon,
  Replay as RevertIcon,
  PlayArrow as StartIcon,
  Send as SendIcon,
  Rule as RuleIcon,
  DynamicForm as FormIcon,
  AccountTree as FlowIcon,
  Calculate as ComputeIcon,
  AltRoute as RouterIcon,
  CallSplit as ParallelIcon,
  Storage as QueryIcon,
  Stop as EndIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Code as JsonIcon,
} from '@mui/icons-material'
import { taskSpecsApi, TaskSpec, flowSpecsApi } from '../api'
import { ReadOnlyJsonPreviewModal } from '../components/ReadOnlyJsonPreviewModal'

const TASK_TYPES = [
  { value: 'task.start', label: 'شروع', icon: StartIcon, color: '#4caf50' },
  { value: 'task.end', label: 'پایان', icon: EndIcon, color: '#f44336' },
  { value: 'task.form', label: 'فرم', icon: FormIcon, color: '#2196f3' },
  { value: 'task.rules', label: 'قوانین', icon: RuleIcon, color: '#9c27b0' },
  { value: 'task.router', label: 'مسیریاب', icon: RouterIcon, color: '#ff9800' },
  { value: 'task.parallel', label: 'موازی', icon: ParallelIcon, color: '#3f51b5' },
  { value: 'task.compute', label: 'محاسبه', icon: ComputeIcon, color: '#e91e63' },
  { value: 'task.send', label: 'ارسال', icon: SendIcon, color: '#00bcd4' },
  { value: 'task.query', label: 'استعلام', icon: QueryIcon, color: '#009688' },
];

const getTaskTypeInfo = (type: string) => {
  return TASK_TYPES.find(t => t.value === type) || { label: type, color: '#757575' };
};

const getTaskTypeIcon = (type: string) => {
  const info = TASK_TYPES.find(t => t.value === type);
  if (!info || !info.icon) return <FlowIcon />;
  const Icon = info.icon;
  return <Icon sx={{ color: info.color }} />;
};

interface FlowUsage {
  flowId: string;
  flowName: string;
  flowKey: string;
}

export default function Tasks() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<TaskSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskSpec | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({ 
    open: false, message: '', severity: 'success' 
  });
  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false);
  const [jsonPreviewTitle, setJsonPreviewTitle] = useState('');
  const [jsonPreviewText, setJsonPreviewText] = useState('');

  const openTaskJsonPreview = (task: TaskSpec) => {
    const exportData = {
      key: task.key,
      name: task.name,
      description: task.description,
      domain: task.domain,
      task_type: task.task_type,
      version: task.version,
      status: task.status,
      spec: task.spec,
    };
    setJsonPreviewTitle(`JSON تسک — ${task.name || task.key} (v${task.version})`);
    setJsonPreviewText(JSON.stringify(exportData, null, 2));
    setJsonPreviewOpen(true);
  };
  const [taskUsageMap, setTaskUsageMap] = useState<Record<string, FlowUsage[]>>({});

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const [tasksRes, flowsRes] = await Promise.all([
        taskSpecsApi.list({ limit: 100 }),
        flowSpecsApi.list({ limit: 100 })
      ]);
      setTasks(tasksRes.data.items);
      
      // Build usage map (پشتیبانی از camelCase و snake_case از API)
      const usageMap: Record<string, FlowUsage[]> = {};
      const getFlowName = (f: { name?: string; flow_name?: string }) => (f as any).name ?? (f as any).flow_name ?? '';
      const getFlowKey = (f: { key?: string; flow_key?: string }) => (f as any).key ?? (f as any).flow_key ?? '';
      flowsRes.data.items.forEach((flow) => {
        const spec = flow.spec as { nodes?: Record<string, { taskKey?: string }> };
        if (spec?.nodes) {
          const flowName = getFlowName(flow);
          const flowKey = getFlowKey(flow);
          Object.values(spec.nodes).forEach((node) => {
            if (node.taskKey) {
              if (!usageMap[node.taskKey]) {
                usageMap[node.taskKey] = [];
              }
              const flowId = (flow as any).id ?? (flow as any).flow_id ?? '';
              if (!usageMap[node.taskKey].find(f => f.flowId === flowId)) {
                usageMap[node.taskKey].push({
                  flowId,
                  flowName: flowName || flowKey || 'بدون نام',
                  flowKey
                });
              }
            }
          });
        }
      });
      setTaskUsageMap(usageMap);
      
      setError(null);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setError('خطا در دریافت تسک‌ها');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch = !searchTerm || 
        task.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.key?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = selectedType === 'all' || task.task_type === selectedType;
      
      return matchesSearch && matchesType;
    });
  }, [tasks, searchTerm, selectedType]);

  const taskStats = useMemo(() => {
    const stats: Record<string, number> = { all: tasks.length };
    TASK_TYPES.forEach(t => {
      stats[t.value] = tasks.filter(task => task.task_type === t.value).length;
    });
    return stats;
  }, [tasks]);

  const handleViewTask = (task: TaskSpec) => {
    setSelectedTask(task);
    setViewDialogOpen(true);
  };

  const handlePublish = async (id: string) => {
    try {
      await taskSpecsApi.publish(id);
      setSnackbar({ open: true, message: 'تسک با موفقیت منتشر شد', severity: 'success' });
      fetchTasks();
    } catch {
      setSnackbar({ open: true, message: 'خطا در انتشار تسک', severity: 'error' });
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await taskSpecsApi.archive(id);
      setSnackbar({ open: true, message: 'تسک با موفقیت آرشیو شد', severity: 'success' });
      fetchTasks();
    } catch {
      setSnackbar({ open: true, message: 'خطا در آرشیو تسک', severity: 'error' });
    }
  };

  const handleClone = async (id: string) => {
    try {
      await taskSpecsApi.clone(id);
      setSnackbar({ open: true, message: 'تسک با موفقیت کپی شد', severity: 'success' });
      fetchTasks();
    } catch {
      setSnackbar({ open: true, message: 'خطا در کپی تسک', severity: 'error' });
    }
  };

  const handleRevertToDraft = async (id: string) => {
    try {
      await taskSpecsApi.revertToDraft(id);
      setSnackbar({ open: true, message: 'تسک به پیش‌نویس برگردانده شد', severity: 'success' });
      fetchTasks();
    } catch {
      setSnackbar({ open: true, message: 'خطا در برگرداندن تسک', severity: 'error' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('آیا از حذف این تسک اطمینان دارید؟')) return;
    try {
      await taskSpecsApi.delete(id);
      setSnackbar({ open: true, message: 'تسک با موفقیت حذف شد', severity: 'success' });
      fetchTasks();
    } catch {
      setSnackbar({ open: true, message: 'خطا در حذف تسک', severity: 'error' });
    }
  };

  // Group tasks by key for version management
  const groupedTasks = useMemo(() => {
    const grouped: Record<string, TaskSpec[]> = {};
    filteredTasks.forEach((task) => {
      if (!grouped[task.key]) {
        grouped[task.key] = [];
      }
      grouped[task.key].push(task);
    });
    // Sort versions descending (newest first) within each group
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => b.version - a.version);
    });
    return grouped;
  }, [filteredTasks]);

  // State for expanded task groups (by key)
  const [expandedTaskKeys, setExpandedTaskKeys] = useState<Set<string>>(new Set());

  const toggleTaskKey = (key: string) => {
    setExpandedTaskKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PUBLISHED': return 'success';
      case 'DRAFT': return 'warning';
      case 'ARCHIVED': return 'default';
      default: return 'default';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PUBLISHED': return 'منتشر شده';
      case 'DRAFT': return 'پیش‌نویس';
      case 'ARCHIVED': return 'آرشیو';
      default: return status;
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            تعریف تسک‌ها
          </Typography>
          <Typography variant="body1" color="text.secondary">
            مدیریت قالب‌های تسک برای استفاده در نودهای فلو
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <IconButton onClick={fetchTasks} disabled={loading}>
            <RefreshIcon />
          </IconButton>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate(workflowHref('specs/tasks/new'))}
          >
            تسک جدید
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Type Filter */}
      <Box sx={{ display: 'flex', gap: 1, mb: 3, flexWrap: 'wrap' }}>
        <Chip
          label={`همه (${taskStats['all'] || 0})`}
          variant={selectedType === 'all' ? 'filled' : 'outlined'}
          color={selectedType === 'all' ? 'primary' : 'default'}
          onClick={() => setSelectedType('all')}
          sx={{ cursor: 'pointer' }}
        />
        {TASK_TYPES.map((type) => (
          <Chip
            key={type.value}
            icon={<type.icon sx={{ fontSize: 18 }} />}
            label={`${type.label} (${taskStats[type.value] || 0})`}
            variant={selectedType === type.value ? 'filled' : 'outlined'}
            color={selectedType === type.value ? 'primary' : 'default'}
            onClick={() => setSelectedType(type.value)}
            sx={{ cursor: 'pointer' }}
          />
        ))}
      </Box>

      <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="جستجو در تسک‌ها..."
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
        ) : filteredTasks.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              تسکی تعریف نشده
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              برای شروع، یک تسک جدید تعریف کنید
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate(workflowHref('specs/tasks/new'))}
            >
              ایجاد تسک جدید
            </Button>
          </Box>
        ) : (
          <TableContainer>
            <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 40 }}></TableCell>
                  <TableCell align="right">نوع</TableCell>
                  <TableCell align="right" sx={{ maxWidth: 100 }}>کلید</TableCell>
                  <TableCell align="right">نام</TableCell>
                  <TableCell align="right" sx={{ width: 70 }}>نسخه</TableCell>
                  <TableCell align="right" sx={{ width: 90 }}>وضعیت</TableCell>
                  <TableCell align="right">استفاده در فلو</TableCell>
                  <TableCell align="right">عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {Object.keys(groupedTasks).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">تسکی یافت نشد</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(groupedTasks).map(([taskKey, versions]) => {
                    const latestTask = versions[0];
                    const hasMultipleVersions = versions.length > 1;
                    const isExpanded = expandedTaskKeys.has(taskKey);

                    const renderTaskRow = (task: TaskSpec, isSubRow: boolean = false) => {
                      const typeInfo = getTaskTypeInfo(task.task_type);
                      const usages = taskUsageMap[task.key] || [];
                      return (
                        <TableRow 
                          key={task.id} 
                          hover
                          sx={{
                            bgcolor: isSubRow ? (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' : undefined,
                          }}
                        >
                          <TableCell sx={{ width: 40, p: 0.5 }}>
                            {!isSubRow && hasMultipleVersions && (
                              <IconButton 
                                size="small" 
                                onClick={() => toggleTaskKey(taskKey)}
                                sx={{ ml: 0.5 }}
                              >
                                {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                              </IconButton>
                            )}
                          </TableCell>
                          <TableCell>
                            {!isSubRow && (
                              <Chip
                                icon={getTaskTypeIcon(task.task_type)}
                                label={typeInfo.label}
                                size="small"
                                sx={{ 
                                  bgcolor: `${typeInfo.color}15`,
                                  borderColor: typeInfo.color,
                                }}
                                variant="outlined"
                              />
                            )}
                          </TableCell>
                          <TableCell sx={{ maxWidth: 100 }}>
                            {!isSubRow && (
                              <Tooltip title={task.key} arrow placement="top">
                                <Typography 
                                  fontFamily="monospace" 
                                  fontSize="0.85rem"
                                  color="text.secondary"
                                  sx={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: 100,
                                    cursor: 'help',
                                  }}
                                >
                                  {task.key.length > 12 ? `${task.key.substring(0, 12)}...` : task.key}
                                </Typography>
                              </Tooltip>
                            )}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: isSubRow ? 3 : 0 }}>
                              <Box>
                                <Typography fontWeight={isSubRow ? 400 : 500}>
                                  {isSubRow ? `↳ نسخه ${task.version}` : (task.name || '-')}
                                </Typography>
                                {!isSubRow && task.description && (
                                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                    {task.description.slice(0, 50)}{task.description.length > 50 ? '...' : ''}
                                  </Typography>
                                )}
                              </Box>
                              {!isSubRow && hasMultipleVersions && (
                                <Chip 
                                  label={`${versions.length} نسخه`} 
                                  size="small" 
                                  variant="outlined"
                                  color="info"
                                  onClick={() => toggleTaskKey(taskKey)}
                                  sx={{ 
                                    cursor: 'pointer',
                                    '& .MuiChip-label': { fontSize: '0.7rem' },
                                  }}
                                />
                              )}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip label={`v${task.version}`} size="small" variant="outlined" />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={getStatusLabel(task.status)}
                              size="small"
                              color={getStatusColor(task.status) as 'success' | 'warning' | 'default'}
                            />
                          </TableCell>
                          <TableCell>
                            {!isSubRow ? (
                              usages.length > 0 ? (
                                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                                  {usages.slice(0, 2).map((usage) => (
                                    <Tooltip key={usage.flowId} title={`${usage.flowName || usage.flowKey} (${usage.flowKey})`}>
                                      <Chip
                                        label={usage.flowName || usage.flowKey || 'فلو'}
                                        size="small"
                                        variant="outlined"
                                        onClick={() => navigate(workflowHref(`specs/flows/${usage.flowId}`))}
                                        sx={{ cursor: 'pointer', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}
                                      />
                                    </Tooltip>
                                  ))}
                                  {usages.length > 2 && (
                                    <Chip label={`+${usages.length - 2}`} size="small" variant="outlined" />
                                  )}
                                </Box>
                              ) : (
                                <Typography variant="caption" color="text.secondary">-</Typography>
                              )
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Tooltip title="مشاهده">
                              <IconButton size="small" color="primary" onClick={() => handleViewTask(task)}>
                                <ViewIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="مشاهده و کپی JSON">
                              <IconButton size="small" onClick={() => openTaskJsonPreview(task)}>
                                <JsonIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {task.status === 'DRAFT' && (
                              <>
                                <Tooltip title="ویرایش">
                                  <IconButton size="small" color="secondary" onClick={() => navigate(workflowHref(`specs/tasks/${task.id}/edit`))}>
                                    <EditIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="انتشار">
                                  <IconButton size="small" color="success" onClick={() => handlePublish(task.id)}>
                                    <PublishIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="حذف">
                                  <IconButton size="small" color="error" onClick={() => handleDelete(task.id)}>
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {task.status === 'PUBLISHED' && (
                              <>
                                <Tooltip title="کپی نسخه جدید">
                                  <IconButton size="small" onClick={() => handleClone(task.id)}>
                                    <CloneIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="برگرداندن به پیش‌نویس">
                                  <IconButton size="small" color="warning" onClick={() => handleRevertToDraft(task.id)}>
                                    <RevertIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="آرشیو">
                                  <IconButton size="small" onClick={() => handleArchive(task.id)}>
                                    <ArchiveIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {task.status === 'ARCHIVED' && (
                              <>
                                <Tooltip title="کپی نسخه جدید">
                                  <IconButton size="small" onClick={() => handleClone(task.id)}>
                                    <CloneIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="برگرداندن به پیش‌نویس">
                                  <IconButton size="small" color="warning" onClick={() => handleRevertToDraft(task.id)}>
                                    <RevertIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    };

                    return (
                      <React.Fragment key={taskKey}>
                        {renderTaskRow(latestTask, false)}
                        {hasMultipleVersions && isExpanded && 
                          versions.slice(1).map((version) => renderTaskRow(version, true))
                        }
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* View Task Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="md" fullWidth>
        {selectedTask && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                {getTaskTypeIcon(selectedTask.task_type)}
                <Box>
                  <Typography variant="h6">{selectedTask.name || selectedTask.key}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {getTaskTypeInfo(selectedTask.task_type).label} | نسخه {selectedTask.version}
                  </Typography>
                </Box>
              </Box>
            </DialogTitle>
            <DialogContent dividers>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
                <Box>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>اطلاعات پایه</Typography>
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" color="text.secondary">کلید</Typography>
                      <Typography fontFamily="monospace">{selectedTask.key}</Typography>
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" color="text.secondary">نوع</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getTaskTypeIcon(selectedTask.task_type)}
                        <Typography>{getTaskTypeInfo(selectedTask.task_type).label}</Typography>
                      </Box>
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="caption" color="text.secondary">وضعیت</Typography>
                      <Box>
                        <Chip 
                          label={getStatusLabel(selectedTask.status)} 
                          size="small" 
                          color={getStatusColor(selectedTask.status) as 'success' | 'warning' | 'default'}
                        />
                      </Box>
                    </Box>
                    {selectedTask.description && (
                      <Box>
                        <Typography variant="caption" color="text.secondary">توضیحات</Typography>
                        <Typography>{selectedTask.description}</Typography>
                      </Box>
                    )}
                  </Paper>
                </Box>

                <Box>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>تنظیمات</Typography>
                  <Paper variant="outlined" sx={{ p: 2, maxHeight: 300, overflow: 'auto' }}>
                    <pre style={{ margin: 0, fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                      {JSON.stringify(selectedTask.spec, null, 2)}
                    </pre>
                  </Paper>
                </Box>
              </Box>

              {taskUsageMap[selectedTask.key]?.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    استفاده در فلوها ({taskUsageMap[selectedTask.key].length})
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {taskUsageMap[selectedTask.key].map((usage) => (
                      <Chip
                        key={usage.flowId}
                        icon={<FlowIcon />}
                        label={usage.flowName || usage.flowKey || 'فلو'}
                        variant="outlined"
                        onClick={() => {
                          setViewDialogOpen(false);
                          navigate(workflowHref(`specs/flows/${usage.flowId}`));
                        }}
                        sx={{ cursor: 'pointer' }}
                      />
                    ))}
                  </Box>
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
              <Button onClick={() => setViewDialogOpen(false)}>بستن</Button>
              {selectedTask.status === 'DRAFT' && (
                <Button 
                  variant="contained"
                  startIcon={<EditIcon />}
                  onClick={() => {
                    setViewDialogOpen(false);
                    navigate(workflowHref(`specs/tasks/${selectedTask.id}/edit`));
                  }}
                >
                  ویرایش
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

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
