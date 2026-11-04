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
  TablePagination,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material'
import {
  Search as SearchIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Publish as PublishIcon,
  Archive as ArchiveIcon,
  AccountTree as FlowIcon,
  ContentCopy as CloneIcon,
  Undo as RevertIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Download as ExportIcon,
  Code as JsonIcon,
} from '@mui/icons-material'
import { flowSpecsApi, type FlowSpec } from '../api'
import { ReadOnlyJsonPreviewModal } from '../components/ReadOnlyJsonPreviewModal'

export default function FlowSpecs() {
  const navigate = useNavigate()
  const [flows, setFlows] = useState<FlowSpec[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [total, setTotal] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [domains, setDomains] = useState<string[]>([])
  const [selectedDomain, setSelectedDomain] = useState<string>('')
  const [archivedFlows, setArchivedFlows] = useState<FlowSpec[]>([])
  const [loadingArchived, setLoadingArchived] = useState(false)

  const [jsonPreviewOpen, setJsonPreviewOpen] = useState(false)
  const [jsonPreviewTitle, setJsonPreviewTitle] = useState('')
  const [jsonPreviewText, setJsonPreviewText] = useState('')
  const [jsonPreviewSubtitle, setJsonPreviewSubtitle] = useState('')

  const fetchDomains = async () => {
    try {
      const response = await flowSpecsApi.getDomains()
      setDomains(response.data.domains)
    } catch (err) {
      console.error('Error fetching domains:', err)
    }
  }

  useEffect(() => {
    fetchDomains()
  }, [])

  const fetchFlows = async () => {
    try {
      setLoading(true)
      const response = await flowSpecsApi.list({ 
        page: page + 1, 
        limit: rowsPerPage,
        domain: selectedDomain || undefined,
        status: 'DRAFT,PUBLISHED',
      })
      setFlows(response.data.items)
      setTotal(response.data.pagination.total)
      setError(null)
    } catch (err) {
      console.error('Error fetching flows:', err)
      setError('خطا در دریافت لیست فلوها')
    } finally {
      setLoading(false)
    }
  }

  const fetchArchivedFlows = async () => {
    try {
      setLoadingArchived(true)
      const response = await flowSpecsApi.list({ 
        status: 'ARCHIVED', 
        limit: 50,
        domain: selectedDomain || undefined,
      })
      setArchivedFlows(response.data.items || [])
    } catch (err) {
      console.error('Error fetching archived flows:', err)
    } finally {
      setLoadingArchived(false)
    }
  }

  useEffect(() => {
    fetchFlows()
  }, [page, rowsPerPage, selectedDomain])

  useEffect(() => {
    fetchArchivedFlows()
  }, [selectedDomain])

  const handlePublish = async (id: string) => {
    try {
      await flowSpecsApi.publish(id)
      fetchFlows()
    } catch (err) {
      console.error('Error publishing flow:', err)
    }
  }

  const handleArchive = async (id: string) => {
    try {
      await flowSpecsApi.archive(id)
      fetchFlows()
      fetchArchivedFlows()
    } catch (err) {
      console.error('Error archiving flow:', err)
    }
  }

  const handleClone = async (id: string) => {
    try {
      await flowSpecsApi.clone(id)
      fetchFlows()
    } catch (err) {
      console.error('Error cloning flow:', err)
    }
  }

  const handleRevertToDraft = async (id: string) => {
    if (!confirm('آیا از برگرداندن این فلو به پیش‌نویس اطمینان دارید؟ این عمل باعث می‌شود فلو از حالت انتشار خارج شود.')) return
    try {
      await flowSpecsApi.revertToDraft(id)
      fetchFlows()
      fetchArchivedFlows()
    } catch (err) {
      console.error('Error reverting flow to draft:', err)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('آیا از حذف این فلو اطمینان دارید؟')) return
    try {
      await flowSpecsApi.delete(id)
      fetchFlows()
      fetchArchivedFlows()
    } catch (err) {
      console.error('Error deleting flow:', err)
    }
  }

  const handleExportJson = (flow: FlowSpec) => {
    const exportData = {
      key: flow.key,
      name: flow.name,
      description: flow.description,
      domain: flow.domain,
      version: flow.version,
      spec: flow.spec,
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `flow-${flow.key}-v${flow.version}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const openFlowJsonPreview = (flow: FlowSpec) => {
    const exportData = {
      key: flow.key,
      name: flow.name,
      description: flow.description,
      domain: flow.domain,
      version: flow.version,
      spec: flow.spec,
    }
    setJsonPreviewTitle(`JSON فلو — ${flow.name || flow.key} (v${flow.version})`)
    setJsonPreviewSubtitle(
      flow.status === 'DRAFT'
        ? 'source: raw-draft | فقط مشاهده؛ در صورت نیاز با دکمه زیر کپی کنید.'
        : 'source: published-materialized | فقط مشاهده؛ در صورت نیاز با دکمه زیر کپی کنید.'
    )
    setJsonPreviewText(JSON.stringify(exportData, null, 2))
    setJsonPreviewOpen(true)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return 'success'
      case 'DRAFT':
        return 'default'
      case 'ARCHIVED':
        return 'error'
      default:
        return 'default'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return 'منتشر شده'
      case 'DRAFT':
        return 'پیش‌نویس'
      case 'ARCHIVED':
        return 'آرشیو'
      default:
        return status
    }
  }

  const filteredFlows = searchTerm
    ? flows.filter(
        (f) =>
          f.name.includes(searchTerm) ||
          f.key.includes(searchTerm) ||
          f.description?.includes(searchTerm)
      )
    : flows

  // Group flows by key for version management
  const groupedFlows = useMemo(() => {
    const grouped: Record<string, FlowSpec[]> = {};
    filteredFlows.forEach((flow) => {
      if (!grouped[flow.key]) {
        grouped[flow.key] = [];
      }
      grouped[flow.key].push(flow);
    });
    // Sort versions descending (newest first) within each group
    Object.keys(grouped).forEach((key) => {
      grouped[key].sort((a, b) => b.version - a.version);
    });
    return grouped;
  }, [filteredFlows]);

  // State for expanded flow groups (by key)
  const [expandedFlowKeys, setExpandedFlowKeys] = useState<Set<string>>(new Set());

  const toggleFlowKey = (key: string) => {
    setExpandedFlowKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            تعاریف فلو
          </Typography>
          <Typography variant="body1" color="text.secondary">
            مدیریت و تعریف فرایندهای گردش‌کار
          </Typography>
        </Box>
        <Button 
          variant="contained" 
          startIcon={<AddIcon />} 
          sx={{ borderRadius: 2 }}
          onClick={() => navigate(workflowHref('specs/flows/new'))}
        >
          فلو جدید
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="جستجوی فلو..."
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
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>دامین (بیزینس)</InputLabel>
            <Select
              value={selectedDomain}
              label="دامین (بیزینس)"
              onChange={(e) => {
                setSelectedDomain(e.target.value)
                setPage(0)
              }}
            >
              <MenuItem value="">همه دامین‌ها</MenuItem>
              {domains.map((domain) => (
                <MenuItem key={domain} value={domain}>{domain}</MenuItem>
              ))}
            </Select>
          </FormControl>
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
                    <TableCell align="right">نام فلو</TableCell>
                    <TableCell align="right" sx={{ maxWidth: 100 }}>کلید</TableCell>
                    <TableCell align="right" sx={{ width: 100 }}>دامین</TableCell>
                    <TableCell align="right" sx={{ width: 70 }}>نسخه</TableCell>
                    <TableCell align="right" sx={{ width: 90 }}>وضعیت</TableCell>
                    <TableCell align="right">تاریخ به‌روزرسانی</TableCell>
                    <TableCell align="right">عملیات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {Object.keys(groupedFlows).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">فلویی یافت نشد</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    Object.entries(groupedFlows).map(([flowKey, versions]) => {
                      const latestFlow = versions[0];
                      const hasMultipleVersions = versions.length > 1;
                      const isExpanded = expandedFlowKeys.has(flowKey);

                      const renderFlowRow = (flow: FlowSpec, isSubRow: boolean = false) => (
                        <TableRow 
                          key={flow.id} 
                          hover
                          sx={{
                            bgcolor: isSubRow ? (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' : undefined,
                          }}
                        >
                          <TableCell sx={{ width: 40, p: 0.5 }}>
                            {!isSubRow && hasMultipleVersions && (
                              <IconButton 
                                size="small" 
                                onClick={() => toggleFlowKey(flowKey)}
                                sx={{ ml: 0.5 }}
                              >
                                {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                              </IconButton>
                            )}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: isSubRow ? 3 : 0 }}>
                              <Box>
                                <Typography fontWeight={isSubRow ? 400 : 500}>
                                  {isSubRow ? `↳ نسخه ${flow.version}` : flow.name}
                                </Typography>
                                {!isSubRow && flow.description && (
                                  <Typography variant="caption" color="text.secondary">
                                    {flow.description}
                                  </Typography>
                                )}
                              </Box>
                              {!isSubRow && hasMultipleVersions && (
                                <Chip 
                                  label={`${versions.length} نسخه`} 
                                  size="small" 
                                  variant="outlined"
                                  color="info"
                                  onClick={() => toggleFlowKey(flowKey)}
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
                              <Tooltip title={flow.key} arrow placement="top">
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
                                  {flow.key.length > 12 ? `${flow.key.substring(0, 12)}...` : flow.key}
                                </Typography>
                              </Tooltip>
                            )}
                          </TableCell>
                          <TableCell>
                            {!isSubRow && (
                              <Chip 
                                label={flow.domain || 'default'} 
                                size="small" 
                                variant="outlined"
                                color="secondary"
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip label={`v${flow.version}`} size="small" variant="outlined" />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={getStatusLabel(flow.status)}
                              size="small"
                              color={getStatusColor(flow.status) as "success" | "default" | "error"}
                            />
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const raw = flow.updatedAt ?? flow.updated_at
                              const d = raw ? new Date(raw) : null
                              return d && !isNaN(d.getTime()) ? d.toLocaleDateString('fa-IR') : '—'
                            })()}
                          </TableCell>
                          <TableCell>
                            <Tooltip title="مشاهده شماتیک فلو">
                              <IconButton 
                                size="small" 
                                color="primary" 
                                onClick={() => navigate(workflowHref(`specs/flows/${flow.id}`))}
                              >
                                <FlowIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="خروجی JSON">
                              <IconButton size="small" onClick={() => handleExportJson(flow)}>
                                <ExportIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="مشاهده و کپی JSON">
                              <IconButton size="small" onClick={() => openFlowJsonPreview(flow)}>
                                <JsonIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title={flow.status === 'DRAFT' ? 'ویرایش فلو' : 'مشاهده ساختار (فقط خواندنی)'}>
                              <IconButton 
                                size="small" 
                                color="secondary" 
                                onClick={() => navigate(workflowHref(`specs/flows/${flow.id}/edit`))}
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="ایجاد نسخه جدید (کپی)">
                              <IconButton 
                                size="small" 
                                color="info"
                                onClick={() => handleClone(flow.id)}
                              >
                                <CloneIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {flow.status === 'DRAFT' && (
                              <>
                                <Tooltip title="انتشار">
                                  <IconButton
                                    size="small"
                                    color="success"
                                    onClick={() => handlePublish(flow.id)}
                                  >
                                    <PublishIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="حذف">
                                  <IconButton
                                    size="small"
                                    color="error"
                                    onClick={() => handleDelete(flow.id)}
                                  >
                                    <DeleteIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                            {flow.status === 'PUBLISHED' && (
                              <>
                                <Tooltip title="برگرداندن به پیش‌نویس">
                                  <IconButton
                                    size="small"
                                    color="secondary"
                                    onClick={() => handleRevertToDraft(flow.id)}
                                  >
                                    <RevertIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="آرشیو">
                                  <IconButton
                                    size="small"
                                    color="warning"
                                    onClick={() => handleArchive(flow.id)}
                                  >
                                    <ArchiveIcon fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      );

                      return (
                        <React.Fragment key={flowKey}>
                          {renderFlowRow(latestFlow, false)}
                          {hasMultipleVersions && isExpanded && 
                            versions.slice(1).map((version) => renderFlowRow(version, true))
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

      {/* جدول آرشیو شده */}
      <Paper
        elevation={0}
        sx={{
          mt: 4,
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" fontWeight={600}>
            موارد آرشیو شده
          </Typography>
          <Typography variant="body2" color="text.secondary">
            فلوهای آرشیو شده را می‌توانید به پیش‌نویس بازگردانید یا حذف کنید.
          </Typography>
        </Box>
        {loadingArchived ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : archivedFlows.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">مورد آرشیو شده‌ای وجود ندارد</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table sx={{ '& .MuiTableCell-root': { textAlign: 'right' } }}>
              <TableHead>
                <TableRow>
                  <TableCell align="right">نام فلو</TableCell>
                  <TableCell align="right" sx={{ maxWidth: 100 }}>کلید</TableCell>
                  <TableCell align="right" sx={{ width: 100 }}>دامین</TableCell>
                  <TableCell align="right" sx={{ width: 70 }}>نسخه</TableCell>
                  <TableCell align="right">تاریخ به‌روزرسانی</TableCell>
                  <TableCell align="right">عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {archivedFlows.map((flow) => (
                  <TableRow key={flow.id} hover>
                    <TableCell>
                      <Typography fontWeight={500}>{flow.name}</Typography>
                      {flow.description && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {flow.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 100 }}>
                      <Tooltip title={flow.key} arrow placement="top">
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
                          {flow.key.length > 12 ? `${flow.key.substring(0, 12)}...` : flow.key}
                        </Typography>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={flow.domain || 'default'}
                        size="small"
                        variant="outlined"
                        color="secondary"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip label={`v${flow.version}`} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const raw = flow.updatedAt ?? flow.updated_at
                        const d = raw ? new Date(raw) : null
                        return d && !isNaN(d.getTime()) ? d.toLocaleDateString('fa-IR') : '—'
                      })()}
                    </TableCell>
                    <TableCell>
                      <Tooltip title="خروجی JSON">
                        <IconButton size="small" onClick={() => handleExportJson(flow)}>
                          <ExportIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="مشاهده و کپی JSON">
                        <IconButton size="small" onClick={() => openFlowJsonPreview(flow)}>
                          <JsonIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="برگرداندن به پیش‌نویس">
                        <IconButton
                          size="small"
                          color="secondary"
                          onClick={() => handleRevertToDraft(flow.id)}
                        >
                          <RevertIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="حذف">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDelete(flow.id)}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <ReadOnlyJsonPreviewModal
        open={jsonPreviewOpen}
        onClose={() => setJsonPreviewOpen(false)}
        title={jsonPreviewTitle}
        subtitle={jsonPreviewSubtitle}
        jsonText={jsonPreviewText}
      />
    </Box>
  )
}
