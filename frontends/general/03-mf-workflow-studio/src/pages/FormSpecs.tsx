import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { workflowHref } from '../utils/workflowBase';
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  Tooltip,
  Collapse,
  List,
  ListItem,
  ListItemText,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Search as SearchIcon,
  Add as AddIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
  Publish as PublishIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  DynamicForm as FormBuilderIcon,
  ContentCopy as CloneIcon,
  Archive as ArchiveIcon,
  Edit as EditIcon,
  AccountTree as FlowIcon,
  Preview as PreviewIcon,
  Description as DescriptionIcon,
  Download as ExportIcon,
  Upload as ImportIcon,
  Code as JsonIcon,
  ContentPaste as PasteIcon,
  Help as HelpIcon,
} from '@mui/icons-material';
import { formSpecsApi, flowSpecsApi, type FormSpec, type FlowSpec, PaginatedResponse } from '../api';
import { DynamicFormRenderer } from '@medu/shared-ui';
import { ReadOnlyJsonPreviewModal } from '../components/ReadOnlyJsonPreviewModal';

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

/** نود گراف فلو — هم شکل seed/runtime (formKey روی ریشه) و هم ذخیرهٔ قدیمی/ویرایشگر (config.formKey) */
interface FlowNode {
  id?: string;
  type?: string;
  name?: string;
  formKey?: string;
  config?: {
    formKey?: string;
    ruleKeys?: string[];
  };
}

function getNodeFormKey(node: FlowNode): string | undefined {
  const k = node.formKey ?? node.config?.formKey;
  return typeof k === 'string' && k.trim() ? k.trim() : undefined;
}

interface FlowSpecData {
  nodes: Record<string, FlowNode>;
}

interface FormUsage {
  flowId: string;
  flowKey: string;
  flowName: string;
  /** یکتا برای ادغام: فلوهای با همین key یا name فقط یک بار نمایش داده می‌شوند */
  _groupKey: string;
  versions: number[];
  nodes: Array<{ id: string; name: string }>;
}

export default function FormSpecs() {
  const navigate = useNavigate();
  const location = useLocation();
  const [forms, setForms] = useState<FormSpec[]>([]);
  const [flows, setFlows] = useState<FlowSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedForm, setSelectedForm] = useState<FormSpec | null>(null);
  const [newFormKey, setNewFormKey] = useState('');
  const [newFormName, setNewFormName] = useState('');
  const [expandedSections, setExpandedSections] = useState<string[]>([]);
  const [viewTab, setViewTab] = useState(0);
  
  // Import/Export state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [jsonHelpDialogOpen, setJsonHelpDialogOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<FormSpec['spec'] | null>(null);

  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false);
  const [jsonPreviewTitle, setJsonPreviewTitle] = useState('');
  const [jsonPreviewText, setJsonPreviewText] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const search = params.get('search');
    if (search) setSearchQuery(search);
  }, [location.search]);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [formsResponse, flowsResponse] = await Promise.all([
        formSpecsApi.list({ limit: 100 }),
        flowSpecsApi.list({ limit: 100 }),
      ]);
      setForms((formsResponse.data as PaginatedResponse<FormSpec>).items || []);
      setFlows(flowsResponse.data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت داده‌ها');
    } finally {
      setLoading(false);
    }
  };

  const fetchForms = fetchData;

  useEffect(() => {
    fetchData();
  }, []);

  const formUsageMap = useMemo(() => {
    const map: Record<string, FormUsage[]> = {};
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
      if (!spec?.nodes) return;

      const gk = flowGroupKey(flowKey, flowName, flowId);
      const flowKeyNorm = normalize(flowKey);
      const flowNameNorm = normalize(flowName);

      Object.entries(spec.nodes).forEach(([nodeId, raw]) => {
        const node = raw as FlowNode;
        const formKey = getNodeFormKey(node);
        if (!formKey) return;
        if (!map[formKey]) map[formKey] = [];
        const nodeLabel = node.name || nodeId;
        const existing = map[formKey].find(
          (u) =>
            u._groupKey === gk ||
            (flowKeyNorm && normalize(u.flowKey) === flowKeyNorm) ||
            (flowNameNorm && normalize(u.flowName) === flowNameNorm)
        );
        if (existing) {
          if (!existing.versions.includes(flowVersion)) {
            existing.versions.push(flowVersion);
          }
          existing.nodes.push({ id: node.id ?? nodeId, name: nodeLabel });
          if (flowVersion >= Math.max(...existing.versions)) {
            existing.flowId = flowId;
            existing.flowKey = flowKey;
            existing.flowName = flowName;
          }
        } else {
          map[formKey].push({
            flowId,
            flowKey,
            flowName,
            _groupKey: gk,
            versions: [flowVersion],
            nodes: [{ id: node.id ?? nodeId, name: nodeLabel }],
          });
        }
      });
    });

    Object.values(map).forEach((entries) => {
      entries.forEach((e) => e.versions.sort((a, b) => a - b));
    });

    // ادغام نهایی: یک فرایند = یک flowKey (همه نسخه‌ها key یکسان دارند). پس با key ادغام کن تا فقط یک چیپ بماند.
    Object.keys(map).forEach((formKey) => {
      const byFlowKey = new Map<string, FormUsage>();
      for (const u of map[formKey]) {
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
      map[formKey] = Array.from(byFlowKey.values());
    });
    return map;
  }, [flows]);

  const handleCreate = async () => {
    try {
      await formSpecsApi.create({
        key: newFormKey,
        spec: {
          name: newFormName,
          sections: [
            {
              id: 'default',
              title: 'بخش پیش‌فرض',
              fields: [],
            },
          ],
        },
      });
      setCreateDialogOpen(false);
      setNewFormKey('');
      setNewFormName('');
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ایجاد فرم');
    }
  };

  const handlePublish = async (id: string) => {
    try {
      await formSpecsApi.publish(id);
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در انتشار فرم');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('آیا از حذف این فرم مطمئن هستید؟')) return;
    try {
      await formSpecsApi.delete(id);
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در حذف فرم');
    }
  };

  const handleClone = async (id: string) => {
    try {
      await formSpecsApi.clone(id);
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در کپی فرم');
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm('آیا از آرشیو این فرم مطمئن هستید؟')) return;
    try {
      await formSpecsApi.archive(id);
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در آرشیو فرم');
    }
  };

  const handleRevertToDraft = async (id: string) => {
    if (!confirm('آیا می‌خواهید این فرم را به پیش‌نویس برگردانید؟')) return;
    try {
      await formSpecsApi.revertToDraft(id);
      fetchForms();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در برگرداندن فرم به پیش‌نویس');
    }
  };

  const handleView = (form: FormSpec) => {
    setSelectedForm(form);
    setExpandedSections([]);
    setViewTab(0);
    setViewDialogOpen(true);
  };

  // Export form as JSON
  const handleExportJson = (form: FormSpec) => {
    const exportData = {
      key: form.key,
      name: form.name,
      description: form.description,
      spec: form.spec,
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `form-${form.key}-v${form.version}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const openFormJsonPreview = (form: FormSpec) => {
    const exportData = {
      key: form.key,
      name: form.name,
      description: form.description,
      spec: form.spec,
    };
    setJsonPreviewTitle(`JSON فرم — ${form.name || form.key} (v${form.version})`);
    setJsonPreviewText(JSON.stringify(exportData, null, 2));
    setJsonPreviewOpen(true);
  };

  // Parse and validate import JSON
  const handleImportJsonChange = (json: string) => {
    setImportJson(json);
    setImportError(null);
    setImportPreview(null);
    
    if (!json.trim()) return;
    
    try {
      const parsed = JSON.parse(json);
      
      // Validate required fields
      if (!parsed.key || typeof parsed.key !== 'string') {
        setImportError('فیلد key الزامی است و باید رشته باشد');
        return;
      }
      
      if (!parsed.spec || !parsed.spec.sections || !Array.isArray(parsed.spec.sections)) {
        setImportError('ساختار spec نامعتبر است. باید شامل آرایه sections باشد');
        return;
      }
      
      // Validate sections
      for (const section of parsed.spec.sections) {
        if (!section.id || !section.title) {
          setImportError('هر بخش باید id و title داشته باشد');
          return;
        }
        if (!section.fields || !Array.isArray(section.fields)) {
          setImportError(`بخش ${section.id} باید آرایه fields داشته باشد`);
          return;
        }
        
        // Validate fields
        for (const field of section.fields) {
          if (!field.id || !field.type || !field.label) {
            setImportError(`فیلد در بخش ${section.id} باید id، type و label داشته باشد`);
            return;
          }
        }
      }
      
      setImportPreview(parsed.spec);
      setNewFormKey(parsed.key);
      setNewFormName(parsed.name || parsed.key);
      
    } catch (e) {
      setImportError('JSON نامعتبر است: ' + (e instanceof Error ? e.message : 'خطای ناشناخته'));
    }
  };

  // Create form from imported JSON
  const handleImportSubmit = async () => {
    if (!importPreview || !newFormKey) return;
    
    try {
      await formSpecsApi.create({
        key: newFormKey,
        spec: importPreview as Record<string, unknown>,
      });
      setImportDialogOpen(false);
      setImportJson('');
      setImportPreview(null);
      setNewFormKey('');
      setNewFormName('');
      fetchForms();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'خطا در ایجاد فرم');
    }
  };

  const renderFormPreview = (form: FormSpec) => {
    if (!form.spec?.sections) return null;

    // Use type assertion to convert API types to renderer types
    const formSpec = {
      key: form.spec.key || form.key,
      name: form.spec.name || form.name,
      description: form.spec.description,
      sections: form.spec.sections.map((section) => ({
        ...section,
        fields: section.fields || [],
      })),
      decisions: form.spec.decisions,
      settings: form.spec.settings,
      extensions:
        form.spec.extensions && typeof form.spec.extensions === 'object' && !Array.isArray(form.spec.extensions)
          ? (form.spec.extensions as Record<string, unknown>)
          : undefined,
    } as import('@medu/shared-ui').FormSpec;

    return (
      <Box sx={{ p: 2 }}>
        {/* Header */}
        <Paper 
          elevation={0} 
          sx={{ 
            mb: 3, 
            overflow: 'hidden',
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
          }}
        >
          <Box sx={{ px: 3, py: 2.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="h5" fontWeight={700}>
              {formSpec.name}
            </Typography>
            {formSpec.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {formSpec.description}
              </Typography>
            )}
          </Box>
          <Box sx={{ height: 4, bgcolor: 'primary.main' }} />
          <Box sx={{ p: 3 }}>
            <DynamicFormRenderer 
              spec={formSpec} 
              readonly={false}
            />
          </Box>
        </Paper>

        {/* Decisions */}
        {form.spec.decisions && form.spec.decisions.length > 0 && (
          <Paper elevation={0} sx={{ p: 3, border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Typography variant="h6" gutterBottom>
              تصمیم شما
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              {form.spec.decisions.map((decision) => (
                <Button 
                  key={decision} 
                  variant="outlined"
                  color={decision === 'approve' || decision === 'تأیید' || decision === 'APPROVE' ? 'success' : 
                         decision === 'reject' || decision === 'رد' || decision === 'REJECT' ? 'error' : 'primary'}
                  disabled
                >
                  {decision === 'approve' || decision === 'APPROVE' ? 'تأیید' : 
                   decision === 'reject' || decision === 'REJECT' ? 'رد' : 
                   decision === 'revision' || decision === 'RETURN_FOR_CORRECTION' ? 'بازگشت برای اصلاح' : decision}
                </Button>
              ))}
            </Box>
          </Paper>
        )}
      </Box>
    );
  };

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    );
  };

  const filteredForms = forms.filter(
    (f) =>
      f.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.key?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group forms by key for version management
  const groupedForms = useMemo(() => {
    const grouped: Record<string, FormSpec[]> = {};
    filteredForms.forEach((form) => {
      if (!grouped[form.key]) {
        grouped[form.key] = [];
      }
      grouped[form.key].push(form);
    });
    // Sort versions descending (newest first) within each group
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => b.version - a.version);
    });
    return grouped;
  }, [filteredForms]);

  // State for expanded form groups (by key)
  const [expandedFormKeys, setExpandedFormKeys] = useState<Set<string>>(new Set());

  const toggleFormKey = (key: string) => {
    setExpandedFormKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const getFieldTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      text: 'متن',
      number: 'عدد',
      boolean: 'بله/خیر',
      select: 'انتخابی',
      textarea: 'متن بلند',
      date: 'تاریخ',
      file: 'فایل',
    };
    return labels[type] || type;
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            تعاریف فرم‌ها
          </Typography>
          <Typography variant="body1" color="text.secondary">
            مدیریت فرم‌ها و فیلدهای ورودی
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <IconButton onClick={fetchForms} disabled={loading}>
            <RefreshIcon />
          </IconButton>
          <Tooltip title="راهنمای ساختار JSON">
            <IconButton onClick={() => setJsonHelpDialogOpen(true)}>
              <HelpIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<ImportIcon />}
            onClick={() => setImportDialogOpen(true)}
            sx={{ borderRadius: 2 }}
          >
            Import JSON
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
            sx={{ borderRadius: 2 }}
          >
            فرم جدید
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <TextField
            size="small"
            placeholder="جستجوی فرم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer>
            <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 40 }}></TableCell>
                  <TableCell align="right">نام فرم</TableCell>
                  <TableCell align="right" sx={{ maxWidth: 100 }}>کلید</TableCell>
                  <TableCell align="right">استفاده در فلو</TableCell>
                  <TableCell align="right" sx={{ width: 70 }}>نسخه</TableCell>
                  <TableCell align="right" sx={{ width: 80 }}>تعداد بخش</TableCell>
                  <TableCell align="right" sx={{ width: 90 }}>وضعیت</TableCell>
                  <TableCell align="right">عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {Object.keys(groupedForms).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center">
                      فرمی یافت نشد
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(groupedForms).map(([formKey, versions]) => {
                    const latestForm = versions[0]; // Newest version
                    const hasMultipleVersions = versions.length > 1;
                    const isExpanded = expandedFormKeys.has(formKey);
                    const usages = formUsageMap[formKey] || [];

                    const renderFormRow = (form: FormSpec, isSubRow: boolean = false) => (
                      <TableRow 
                        key={form.id} 
                        hover
                        sx={{
                          bgcolor: isSubRow ? (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' : undefined,
                        }}
                      >
                        <TableCell sx={{ width: 40, p: 0.5 }}>
                          {!isSubRow && hasMultipleVersions && (
                            <IconButton 
                              size="small" 
                              onClick={() => toggleFormKey(formKey)}
                              sx={{ ml: 0.5 }}
                            >
                              {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                            </IconButton>
                          )}
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: isSubRow ? 3 : 0 }}>
                            <Typography fontWeight={isSubRow ? 400 : 500}>
                              {isSubRow ? `↳ نسخه ${form.version}` : (form.name || form.key)}
                            </Typography>
                            {!isSubRow && hasMultipleVersions && (
                              <Chip 
                                label={`${versions.length} نسخه`} 
                                size="small" 
                                variant="outlined"
                                color="info"
                                onClick={() => toggleFormKey(formKey)}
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
                            <Tooltip title={form.key} arrow placement="top">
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
                                {form.key.length > 12 ? `${form.key.substring(0, 12)}...` : form.key}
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
                          <Chip 
                            label={`v${form.version}`} 
                            size="small" 
                            variant={form.id === latestForm.id && !isSubRow ? 'filled' : 'outlined'}
                            color={form.id === latestForm.id ? 'primary' : 'default'}
                          />
                        </TableCell>
                        <TableCell>{form.spec?.sections?.length || 0}</TableCell>
                        <TableCell>
                          <Chip
                            label={STATUS_LABELS[form.status] || form.status}
                            size="small"
                            color={STATUS_COLORS[form.status] || 'default'}
                          />
                        </TableCell>
                        <TableCell align="left">
                          <Tooltip title="مشاهده خلاصه">
                            <IconButton size="small" color="primary" onClick={() => handleView(form)}>
                              <ViewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Export JSON">
                            <IconButton size="small" onClick={() => handleExportJson(form)}>
                              <ExportIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="مشاهده و کپی JSON">
                            <IconButton size="small" onClick={() => openFormJsonPreview(form)}>
                              <JsonIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={form.status === 'DRAFT' ? 'فرم‌ساز (ویرایش)' : 'فرم‌ساز (فقط خواندنی)'}>
                            <IconButton 
                              size="small" 
                              color="secondary"
                              onClick={() => navigate(workflowHref(`specs/forms/${form.id}/edit`))}
                            >
                              <FormBuilderIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="ایجاد نسخه جدید (کپی)">
                            <IconButton size="small" color="info" onClick={() => handleClone(form.id)}>
                              <CloneIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {form.status === 'DRAFT' && (
                            <>
                              <Tooltip title="انتشار">
                                <IconButton size="small" color="success" onClick={() => handlePublish(form.id)}>
                                  <PublishIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="حذف">
                                <IconButton size="small" color="error" onClick={() => handleDelete(form.id)}>
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                          {form.status === 'PUBLISHED' && (
                            <>
                              <Tooltip title="برگرداندن به پیش‌نویس">
                                <IconButton size="small" color="warning" onClick={() => handleRevertToDraft(form.id)}>
                                  <EditIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="آرشیو">
                                <IconButton size="small" onClick={() => handleArchive(form.id)}>
                                  <ArchiveIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    );

                    return (
                      <React.Fragment key={formKey}>
                        {/* Main row (latest version) */}
                        {renderFormRow(latestForm, false)}
                        
                        {/* Sub rows (older versions) - shown when expanded */}
                        {hasMultipleVersions && isExpanded && 
                          versions.slice(1).map((oldVersion) => renderFormRow(oldVersion, true))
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

      {/* Create Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>ایجاد فرم جدید</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="کلید فرم (یکتا)"
            value={newFormKey}
            onChange={(e) => setNewFormKey(e.target.value)}
            sx={{ mt: 2, mb: 2 }}
            placeholder="مثال: exam_centers.hardware_form"
          />
          <TextField
            fullWidth
            label="نام فرم"
            value={newFormName}
            onChange={(e) => setNewFormName(e.target.value)}
            placeholder="مثال: فرم تجهیزات مرکز آزمون"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>انصراف</Button>
          <Button variant="contained" onClick={handleCreate} disabled={!newFormKey || !newFormName}>
            ایجاد
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={viewDialogOpen} onClose={() => setViewDialogOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ pb: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
            <FormBuilderIcon color="primary" />
            <Box>
              <Typography variant="h6">{selectedForm?.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                کلید: <code>{selectedForm?.key}</code> | نسخه: {selectedForm?.version} | وضعیت: {selectedForm ? STATUS_LABELS[selectedForm.status] : ''}
              </Typography>
            </Box>
          </Box>
          <Tabs 
            value={viewTab} 
            onChange={(_, newValue) => setViewTab(newValue)}
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab 
              icon={<DescriptionIcon />} 
              iconPosition="start" 
              label="ساختار فرم" 
            />
            <Tab 
              icon={<PreviewIcon />} 
              iconPosition="start" 
              label="پیش‌نمایش کاربر" 
            />
          </Tabs>
        </DialogTitle>
        <DialogContent sx={{ p: 0, minHeight: 500 }}>
          {selectedForm && viewTab === 0 && (
            <Box sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                بخش‌های فرم
              </Typography>

              {selectedForm.spec?.sections?.map((section) => (
                <Paper key={section.id} variant="outlined" sx={{ mb: 2 }}>
                  <Box
                    sx={{
                      p: 2,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                    onClick={() => toggleSection(section.id)}
                  >
                    <Box>
                      <Typography fontWeight={500}>{section.title}</Typography>
                      {section.description && (
                        <Typography variant="body2" color="text.secondary">
                          {section.description}
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {section.type === 'table' && (
                        <Chip label="جدولی" size="small" color="info" variant="outlined" />
                      )}
                      <Chip label={`${section.fields?.length || 0} فیلد`} size="small" />
                      {expandedSections.includes(section.id) ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                    </Box>
                  </Box>
                  <Collapse in={expandedSections.includes(section.id)}>
                    <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                      <List dense>
                        {section.fields?.map((field) => (
                          <ListItem key={field.id} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                            <ListItemText
                              primary={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Typography>{field.label}</Typography>
                                  {field.required && (
                                    <Chip label="الزامی" size="small" color="error" variant="outlined" />
                                  )}
                                  {field.readonly && (
                                    <Chip label="فقط خواندنی" size="small" variant="outlined" />
                                  )}
                                </Box>
                              }
                              secondary={
                                <Box component="span">
                                  <Typography component="span" variant="body2" color="text.secondary">
                                    نوع: {getFieldTypeLabel(field.type)} | شناسه: <code>{field.id}</code>
                                  </Typography>
                                  {field.options && (
                                    <Typography component="span" variant="body2" color="text.secondary">
                                      {' '}
                                      | گزینه‌ها: {field.options.join('، ')}
                                    </Typography>
                                  )}
                                </Box>
                              }
                            />
                          </ListItem>
                        ))}
                        {(!section.fields || section.fields.length === 0) && (
                          <ListItem>
                            <ListItemText primary="بدون فیلد" secondary="این بخش هنوز فیلدی ندارد" />
                          </ListItem>
                        )}
                      </List>
                    </Box>
                  </Collapse>
                </Paper>
              ))}

              {selectedForm.spec?.decisions && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    تصمیمات مجاز
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {selectedForm.spec.decisions.map((decision) => (
                      <Chip key={decision} label={decision} />
                    ))}
                  </Box>
                </Box>
              )}
            </Box>
          )}
          
          {selectedForm && viewTab === 1 && (
            <Box sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'grey.900' : 'grey.50', minHeight: '100%' }}>
              {renderFormPreview(selectedForm)}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button onClick={() => setViewDialogOpen(false)}>بستن</Button>
          <Button 
            variant="contained" 
            startIcon={<FormBuilderIcon />}
            onClick={() => {
              setViewDialogOpen(false);
              navigate(workflowHref(`specs/forms/${selectedForm?.id}/edit`));
            }}
          >
            {selectedForm?.status === 'DRAFT' ? 'ویرایش در فرم‌ساز' : 'مشاهده در فرم‌ساز'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import JSON Dialog */}
      <Dialog 
        open={importDialogOpen} 
        onClose={() => setImportDialogOpen(false)} 
        maxWidth="lg" 
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ImportIcon />
          Import فرم از JSON
        </DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: 'flex', gap: 2, height: '60vh' }}>
            {/* Left: JSON Input */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Typography variant="subtitle2" gutterBottom>
                JSON فرم را وارد کنید:
              </Typography>
              <TextField
                multiline
                fullWidth
                value={importJson}
                onChange={(e) => handleImportJsonChange(e.target.value)}
                placeholder={`{
  "key": "my_form_key",
  "name": "نام فرم",
  "description": "توضیحات فرم",
  "spec": {
    "sections": [
      {
        "id": "section1",
        "title": "بخش اول",
        "fields": [
          {
            "id": "field1",
            "type": "text",
            "label": "فیلد متنی",
            "required": true
          }
        ]
      }
    ]
  }
}`}
                sx={{ 
                  flex: 1,
                  direction: 'ltr',
                  textAlign: 'left',
                  '& .MuiInputBase-root': { 
                    fontFamily: 'monospace', 
                    fontSize: '0.85rem',
                    alignItems: 'flex-start',
                    height: '100%',
                    direction: 'ltr',
                    textAlign: 'left',
                  },
                  '& .MuiInputBase-input': {
                    height: '100% !important',
                    direction: 'ltr',
                    textAlign: 'left',
                  },
                }}
                error={!!importError}
                helperText={importError}
              />
              <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
                <Button 
                  size="small" 
                  startIcon={<PasteIcon />}
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText();
                      handleImportJsonChange(text);
                    } catch {
                      setImportError('دسترسی به کلیپ‌بورد امکان‌پذیر نیست');
                    }
                  }}
                >
                  Paste از کلیپ‌بورد
                </Button>
                <Button
                  size="small"
                  component="label"
                  startIcon={<ImportIcon />}
                >
                  انتخاب فایل
                  <input 
                    type="file" 
                    hidden 
                    accept=".json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          handleImportJsonChange(ev.target?.result as string || '');
                        };
                        reader.readAsText(file);
                      }
                    }}
                  />
                </Button>
              </Box>
            </Box>

            {/* Right: Preview */}
            <Box sx={{ flex: 1, borderLeft: 1, borderColor: 'divider', pl: 2, overflow: 'auto' }}>
              <Typography variant="subtitle2" gutterBottom>
                پیش‌نمایش:
              </Typography>
              {importPreview ? (
                <Box>
                  <Alert severity="success" sx={{ mb: 2 }}>
                    JSON معتبر است. فرم آماده ایجاد است.
                  </Alert>
                  <TextField
                    label="کلید فرم"
                    value={newFormKey}
                    onChange={(e) => setNewFormKey(e.target.value)}
                    fullWidth
                    size="small"
                    sx={{ mb: 2 }}
                    helperText="می‌توانید کلید را تغییر دهید"
                  />
                  <TextField
                    label="نام فرم"
                    value={newFormName}
                    onChange={(e) => setNewFormName(e.target.value)}
                    fullWidth
                    size="small"
                    sx={{ mb: 2 }}
                  />
                  
                  <Typography variant="body2" fontWeight={600} gutterBottom>
                    بخش‌های فرم:
                  </Typography>
                  {importPreview.sections?.map((section) => (
                    <Paper key={section.id} variant="outlined" sx={{ p: 1.5, mb: 1 }}>
                      <Typography variant="subtitle2">{section.title}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {section.fields?.length || 0} فیلد | شناسه: {section.id}
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              ) : importError ? (
                <Alert severity="error">{importError}</Alert>
              ) : (
                <Typography color="text.secondary">
                  JSON معتبر وارد کنید تا پیش‌نمایش نمایش داده شود.
                </Typography>
              )}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportDialogOpen(false)}>انصراف</Button>
          <Button 
            variant="contained" 
            onClick={handleImportSubmit}
            disabled={!importPreview || !newFormKey}
          >
            ایجاد فرم
          </Button>
        </DialogActions>
      </Dialog>

      {/* JSON Help Dialog */}
      <Dialog 
        open={jsonHelpDialogOpen} 
        onClose={() => setJsonHelpDialogOpen(false)} 
        maxWidth="lg" 
        fullWidth
      >
        <DialogTitle>راهنمای ساختار JSON فرم</DialogTitle>
        <DialogContent dividers>
          <Box sx={{ fontFamily: 'inherit', fontSize: '0.85rem' }}>
            {/* Basic Structure */}
            <Typography variant="h6" gutterBottom color="primary">۱. ساختار کلی فرم</Typography>
            <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "key": "form_unique_key",
  "name": "نام فرم",
  "description": "توضیحات",
  "spec": {
    "sections": [...],
    "decisions": ["approve", "reject"],
    "settings": {
      "validateOnBlur": true,
      "showRequiredIndicator": true,
      "dir": "rtl",
      "size": "medium"
    }
  }
}`}</pre>
            </Paper>

            {/* Section Structure */}
            <Typography variant="h6" gutterBottom color="primary">۲. ساختار بخش (Section)</Typography>
            <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "section_id",
  "title": "عنوان بخش",
  "subtitle": "زیرعنوان",
  "description": "توضیحات",
  "type": "default",
  "columns": 3,
  "collapsible": true,
  "fields": [...],
  "showWhen": {
    "field": "form_type",
    "operator": "eq",
    "value": "advanced"
  }
}`}</pre>
            </Paper>

            {/* Field Types */}
            <Typography variant="h6" gutterBottom color="primary">۳. انواع فیلدها</Typography>
            <Alert severity="info" sx={{ mb: 2 }}>
              <Typography variant="body2">
                انواع فیلد: <code>text</code>, <code>email</code>, <code>tel</code>, <code>url</code>, <code>password</code>, <code>search</code>, 
                <code>number</code>, <code>textarea</code>, <code>select</code>, <code>radio</code>, <code>checkbox</code>, <code>switch</code>, 
                <code>checkbox-group</code>, <code>chips</code>, <code>slider</code>, <code>rating</code>, <code>display</code>, <code>alert</code>
              </Typography>
            </Alert>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mb: 3 }}>
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد متنی</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "firstName",
  "type": "text",
  "label": "نام",
  "required": true,
  "placeholder": "نام خود را وارد کنید",
  "maxLength": 50,
  "minLength": 2,
  "inputMode": "text",
  "dir": "rtl",
  "width": "half",
  "helperText": "فقط حروف فارسی",
  "description": "توضیح فیلد"
}`}</pre>
              </Paper>
              
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد عددی</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "age",
  "type": "number",
  "label": "سن",
  "min": 18,
  "max": 100,
  "step": 1,
  "required": true,
  "prefix": "سال",
  "suffix": "ساله"
}`}</pre>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد انتخابی</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "province",
  "type": "select",
  "label": "استان",
  "searchable": true,
  "clearable": true,
  "multiple": false,
  "options": [
    { "value": "tehran", "label": "تهران" },
    { "value": "isfahan", "label": "اصفهان" },
    { "value": "fars", "label": "فارس", "disabled": true }
  ]
}`}</pre>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد رادیو</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "gender",
  "type": "radio",
  "label": "جنسیت",
  "layout": "horizontal",
  "options": [
    { "value": "male", "label": "مرد" },
    { "value": "female", "label": "زن" }
  ],
  "required": true
}`}</pre>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد چندگانه (chips)</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "skills",
  "type": "chips",
  "label": "مهارت‌ها",
  "options": [
    { "value": "js", "label": "JavaScript" },
    { "value": "py", "label": "Python" },
    { "value": "java", "label": "Java" }
  ],
  "required": true
}`}</pre>
              </Paper>

              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
                <Typography variant="subtitle2" color="info.light" gutterBottom>فیلد سوئیچ و اسلایدر</Typography>
                <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.75rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "isActive",
  "type": "switch",
  "label": "فعال است"
}

{
  "id": "experience",
  "type": "slider",
  "label": "سال تجربه",
  "min": 0,
  "max": 30,
  "step": 1,
  "marks": true
}`}</pre>
              </Paper>
            </Box>

            {/* Validation */}
            <Typography variant="h6" gutterBottom color="primary">۴. قوانین اعتبارسنجی (Validation)</Typography>
            <Alert severity="info" sx={{ mb: 2 }}>
              <Typography variant="body2">
                انواع validation: <code>required</code>, <code>minLength</code>, <code>maxLength</code>, <code>min</code>, <code>max</code>, <code>pattern</code>, 
                <code>email</code>, <code>phone</code>, <code>mobile</code>, <code>nationalCode</code>, <code>postalCode</code>, <code>bankCard</code>, <code>shebaNumber</code>, 
                <code>numeric</code>, <code>integer</code>, <code>decimal</code>, <code>persianOnly</code>, <code>englishOnly</code>, <code>alphaNumeric</code>, 
                <code>match</code>, <code>oneOf</code>, <code>strongPassword</code>, <code>url</code>, <code>date</code>, <code>uuid</code>
              </Typography>
            </Alert>
            <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "nationalCode",
  "type": "text",
  "label": "کد ملی",
  "inputMode": "numeric",
  "maxLength": 10,
  "dir": "ltr",
  "validation": {
    "rules": [
      { "type": "required", "message": "کد ملی الزامی است" },
      { "type": "nationalCode", "message": "کد ملی معتبر نیست" }
    ]
  }
}

// نمونه ولیدیشن‌های دیگر:
"validation": {
  "rules": [
    { "type": "email" },
    { "type": "mobile" },
    { "type": "phone" },
    { "type": "postalCode" },
    { "type": "bankCard" },
    { "type": "shebaNumber" },
    { "type": "persianOnly" },
    { "type": "englishOnly" },
    { "type": "numeric" },
    { "type": "integer" },
    { "type": "strongPassword" },
    { "type": "minLength", "value": 5 },
    { "type": "maxLength", "value": 100 },
    { "type": "min", "value": 0 },
    { "type": "max", "value": 100 },
    { "type": "pattern", "value": "^[0-9]{4}$", "message": "باید ۴ رقم باشد" },
    { "type": "match", "value": "password", "message": "تکرار رمز مطابقت ندارد" },
    { "type": "oneOf", "value": ["opt1", "opt2", "opt3"] }
  ]
}

// اعتبارسنجی شرطی:
{
  "type": "required",
  "applyWhen": {
    "field": "needsValidation",
    "operator": "eq",
    "value": true
  }
}`}</pre>
            </Paper>

            {/* Dependencies */}
            <Typography variant="h6" gutterBottom color="primary">۵. وابستگی بین فیلدها (Dependencies)</Typography>
            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2">
                با dependencies می‌توانید: نمایش/مخفی، فعال/غیرفعال، الزامی/اختیاری، تنظیم min/max پویا، تغییر گزینه‌ها، کپی/ست مقدار
              </Typography>
            </Alert>
            <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`// مثال ۱: max داینامیک با ارجاع به فیلد دیگر
{
  "id": "availableCount",
  "type": "number",
  "label": "تعداد موجود",
  "dependencies": [
    {
      "when": { "field": "neededCount", "operator": "gt", "value": 0 },
      "then": { "enabled": true, "max": "$neededCount" },
      "else": { "enabled": false, "setValue": 0 }
    }
  ]
}

// مثال ۲: نمایش شرطی با الزامی کردن
{
  "id": "spouseName",
  "type": "text",
  "label": "نام همسر",
  "dependencies": [
    {
      "when": { "field": "maritalStatus", "operator": "eq", "value": "married" },
      "then": { "visible": true, "required": true },
      "else": { "visible": false, "clearValue": true }
    }
  ]
}

// مثال ۳: فیلتر گزینه‌ها بر اساس فیلد دیگر
{
  "id": "city",
  "type": "select",
  "label": "شهر",
  "options": [...],
  "dependencies": [
    {
      "when": { "field": "province", "operator": "notEmpty" },
      "then": {
        "filterOptions": {
          "sourceField": "province",
          "mapping": {
            "tehran": ["tehran_city", "karaj"],
            "isfahan": ["isfahan_city", "kashan"]
          }
        }
      }
    }
  ]
}

// مثال ۴: محاسبه مقدار از چند فیلد
{
  "id": "totalPrice",
  "type": "display",
  "label": "قیمت کل",
  "format": "currency",
  "dependencies": [
    {
      "when": {
        "operator": "and",
        "conditions": [
          { "field": "quantity", "operator": "notEmpty" },
          { "field": "unitPrice", "operator": "notEmpty" }
        ]
      },
      "then": {
        "computeValue": {
          "formula": "custom",
          "fields": ["quantity", "unitPrice"],
          "customFunction": "(v) => v.quantity * v.unitPrice"
        }
      }
    }
  ]
}`}</pre>
            </Paper>

            {/* Operators */}
            <Typography variant="subtitle1" gutterBottom fontWeight={600}>اپراتورهای شرطی:</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3 }}>
              {[
                { op: 'eq', desc: 'مساوی' },
                { op: 'neq', desc: 'نامساوی' },
                { op: 'gt', desc: 'بزرگتر' },
                { op: 'gte', desc: 'بزرگتر یا مساوی' },
                { op: 'lt', desc: 'کوچکتر' },
                { op: 'lte', desc: 'کوچکتر یا مساوی' },
                { op: 'in', desc: 'در لیست' },
                { op: 'nin', desc: 'خارج از لیست' },
                { op: 'contains', desc: 'شامل' },
                { op: 'notContains', desc: 'شامل نباشد' },
                { op: 'startsWith', desc: 'شروع با' },
                { op: 'endsWith', desc: 'پایان با' },
                { op: 'matches', desc: 'تطابق regex' },
                { op: 'empty', desc: 'خالی' },
                { op: 'notEmpty', desc: 'غیرخالی' },
                { op: 'between', desc: 'بین دو مقدار' },
              ].map(({ op, desc }) => (
                <Chip key={op} label={`${op}: ${desc}`} size="small" variant="outlined" />
              ))}
            </Box>

            {/* Complex Conditions */}
            <Typography variant="h6" gutterBottom color="primary">۶. شرط‌های ترکیبی (AND/OR/NOT)</Typography>
            <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`// شرط AND: همه شرط‌ها باید برقرار باشند
{
  "when": {
    "operator": "and",
    "conditions": [
      { "field": "age", "operator": "gte", "value": 18 },
      { "field": "hasLicense", "operator": "eq", "value": true }
    ]
  },
  "then": { "visible": true }
}

// شرط OR: حداقل یکی از شرط‌ها برقرار باشد
{
  "when": {
    "operator": "or",
    "conditions": [
      { "field": "role", "operator": "eq", "value": "admin" },
      { "field": "role", "operator": "eq", "value": "manager" }
    ]
  },
  "then": { "enabled": true }
}

// شرط NOT: نقیض شرط‌ها
{
  "when": {
    "operator": "not",
    "conditions": [
      { "field": "status", "operator": "eq", "value": "blocked" }
    ]
  },
  "then": { "enabled": true }
}

// شرط‌های تودرتو
{
  "when": {
    "operator": "and",
    "conditions": [
      { "field": "country", "operator": "eq", "value": "iran" },
      {
        "operator": "or",
        "conditions": [
          { "field": "province", "operator": "eq", "value": "tehran" },
          { "field": "province", "operator": "eq", "value": "alborz" }
        ]
      }
    ]
  },
  "then": { "visible": true }
}`}</pre>
            </Paper>

            {/* Equipment Table */}
            <Typography variant="h6" gutterBottom color="primary">۷. جدول تجهیزات (Equipment Table)</Typography>
            <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`{
  "id": "equipment_section",
  "title": "تجهیزات مورد نیاز",
  "type": "equipment_table",
  "description": "تعداد نیاز و موجود را وارد کنید",
  "fields": [
    {
      "id": "desktopCount",
      "type": "equipment_row",
      "label": "رایانه رومیزی",
      "max": 200
    },
    {
      "id": "laptopCount",
      "type": "equipment_row",
      "label": "لپ‌تاپ",
      "max": 100
    }
  ]
}

// مقدار هر equipment_row:
// { "neededCount": 10, "count": 5 }
// count غیرفعال است تا neededCount > 0 شود
// max count = neededCount`}</pre>
            </Paper>

            {/* Effects */}
            <Typography variant="h6" gutterBottom color="primary">۸. اثرات قابل اعمال (Effects)</Typography>
            <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.900', color: 'grey.100', overflow: 'auto', direction: 'ltr', textAlign: 'left' }}>
              <pre style={{ margin: 0, fontFamily: 'monospace', fontSize: '0.8rem', direction: 'ltr', textAlign: 'left' }}>{`"then": {
  // نمایش و وضعیت
  "visible": true,
  "enabled": true,
  "required": true,

  // تنظیم مقدار
  "setValue": "مقدار ثابت",
  "copyValueFrom": "otherField",
  "clearValue": true,
  "resetToDefault": true,

  // محدودیت‌های عددی (با ارجاع به فیلد دیگر)
  "min": 0,
  "max": "$otherField",
  "step": 5,

  // گزینه‌ها
  "options": ["opt1", "opt2"],
  "filterOptions": {
    "sourceField": "category",
    "mapping": { "cat1": ["a", "b"], "cat2": ["c", "d"] }
  },

  // ولیدیشن
  "validation": [...],
  "addValidation": [...],
  "removeValidation": ["required"],

  // ظاهری
  "helperText": "راهنمای جدید",
  "placeholder": "متن جدید",
  "label": "برچسب جدید",
  "labelSuffix": " (اختیاری)",
  "className": "highlight",
  "style": { "backgroundColor": "#f5f5f5" },

  // محاسبه مقدار
  "computeValue": {
    "formula": "sum",        // sum, average, min, max, count, concat, custom
    "fields": ["f1", "f2"],
    "precision": 2
  }
}`}</pre>
            </Paper>

            {/* Width Options */}
            <Typography variant="h6" gutterBottom color="primary">۹. تنظیمات عرض فیلد (Width)</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              <Chip label='width: "full" - تمام عرض' size="small" variant="outlined" />
              <Chip label='width: "half" - نیمی از عرض' size="small" variant="outlined" />
              <Chip label='width: "third" - یک سوم' size="small" variant="outlined" />
              <Chip label='width: "quarter" - یک چهارم' size="small" variant="outlined" />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setJsonHelpDialogOpen(false)}>بستن</Button>
        </DialogActions>
      </Dialog>

      <ReadOnlyJsonPreviewModal
        open={jsonPreviewOpen}
        onClose={() => setJsonPreviewOpen(false)}
        title={jsonPreviewTitle}
        subtitle="فقط مشاهده؛ در صورت نیاز با دکمه زیر کپی کنید."
        jsonText={jsonPreviewText}
      />
    </Box>
  );
}
