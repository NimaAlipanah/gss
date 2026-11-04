import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  IconButton,
  Alert,
  CircularProgress,
  Divider,
  Chip,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material'
import {
  Save as SaveIcon,
  ArrowBack as BackIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Publish as PublishIcon,
  Rule as RuleIcon,
  DragIndicator as DragIcon,
} from '@mui/icons-material'
import { ruleSpecsApi, RuleSpec } from '../api'

interface RuleCondition {
  id: string;
  expression: string;
  errorMessage: string;
}

interface RuleSpecData {
  name: string;
  description?: string;
  type: string;
  conditions: RuleCondition[];
}

interface RuleEditorProps {
  id?: string;
}

export default function RuleEditor({ id }: RuleEditorProps) {
  const navigate = useNavigate()
  const isNew = !id || id === 'new'

  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [ruleData, setRuleData] = useState<RuleSpec | null>(null)
  const [isReadOnly, setIsReadOnly] = useState(false)

  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [ruleType, setRuleType] = useState('validation')
  const [conditions, setConditions] = useState<RuleCondition[]>([])

  useEffect(() => {
    if (!isNew && id) {
      fetchRule(id)
    }
  }, [id, isNew])

  const fetchRule = async (ruleId: string) => {
    try {
      setLoading(true)
      const response = await ruleSpecsApi.get(ruleId)
      const rule = response.data
      setRuleData(rule)
      setIsReadOnly(rule.status !== 'DRAFT')
      
      setKey(rule.key)
      setName(rule.name)
      setDescription(rule.description || '')
      
      const spec = rule.spec as unknown as RuleSpecData
      setRuleType(spec?.type || 'validation')
      setConditions(spec?.conditions || [])
      
      setError(null)
    } catch (err) {
      console.error('Error fetching rule:', err)
      setError('خطا در دریافت اطلاعات قانون')
    } finally {
      setLoading(false)
    }
  }

  const handleAddCondition = () => {
    setConditions([
      ...conditions,
      {
        id: `condition_${Date.now()}`,
        expression: '',
        errorMessage: '',
      },
    ])
  }

  const handleUpdateCondition = (index: number, field: keyof RuleCondition, value: string) => {
    const updated = [...conditions]
    updated[index] = { ...updated[index], [field]: value }
    setConditions(updated)
  }

  const handleDeleteCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index))
  }

  const handleSave = async () => {
    if (!key.trim()) {
      setError('کلید قانون الزامی است')
      return
    }
    if (!name.trim()) {
      setError('نام قانون الزامی است')
      return
    }

    try {
      setSaving(true)
      setError(null)

      const spec = {
        name,
        description,
        type: ruleType,
        conditions,
      } as Record<string, unknown>

      if (isNew) {
        const response = await ruleSpecsApi.create({ key, spec })
        setSuccess('قانون با موفقیت ایجاد شد')
        setTimeout(() => {
          navigate(workflowHref(`specs/rules/${response.data.id}/edit`))
        }, 1000)
      } else {
        await ruleSpecsApi.update(id!, { spec })
        setSuccess('قانون با موفقیت ذخیره شد')
        setTimeout(() => setSuccess(null), 3000)
      }
    } catch (err) {
      console.error('Error saving rule:', err)
      setError('خطا در ذخیره قانون')
    } finally {
      setSaving(false)
    }
  }

  const handlePublish = async () => {
    if (!confirm('آیا از انتشار این قانون اطمینان دارید؟')) return
    
    try {
      setSaving(true)
      await ruleSpecsApi.publish(id!)
      setSuccess('قانون با موفقیت منتشر شد')
      setTimeout(() => {
        navigate(workflowHref('specs/rules'))
      }, 1000)
    } catch (err) {
      console.error('Error publishing rule:', err)
      setError('خطا در انتشار قانون')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton onClick={() => navigate(workflowHref('specs/rules'))}>
            <BackIcon />
          </IconButton>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              {isNew ? 'ایجاد قانون جدید' : name || 'ویرایش قانون'}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
              {ruleData && (
                <>
                  <Chip 
                    label={ruleData.status === 'DRAFT' ? 'پیش‌نویس' : ruleData.status === 'PUBLISHED' ? 'منتشر شده' : 'آرشیو'} 
                    size="small" 
                    color={ruleData.status === 'PUBLISHED' ? 'success' : ruleData.status === 'DRAFT' ? 'default' : 'error'}
                  />
                  <Typography variant="caption" color="text.secondary">نسخه {ruleData.version}</Typography>
                </>
              )}
              {isReadOnly && (
                <Alert severity="info" sx={{ py: 0, px: 1 }}>
                  این قانون در حالت فقط خواندنی است. برای ویرایش، ابتدا یک نسخه جدید بسازید.
                </Alert>
              )}
            </Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {!isReadOnly && (
            <>
              <Button
                variant="outlined"
                startIcon={<SaveIcon />}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </Button>
              {!isNew && ruleData?.status === 'DRAFT' && (
                <Button
                  variant="contained"
                  color="success"
                  startIcon={<PublishIcon />}
                  onClick={handlePublish}
                  disabled={saving}
                >
                  انتشار
                </Button>
              )}
            </>
          )}
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {/* Main Content */}
      <Box sx={{ flex: 1, display: 'flex', gap: 2, minHeight: 0 }}>
        {/* Left Panel - Basic Info */}
        <Paper elevation={0} sx={{ width: 350, border: 1, borderColor: 'divider', borderRadius: 3, p: 3, overflow: 'auto' }}>
          <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <RuleIcon color="primary" />
            اطلاعات پایه
          </Typography>
          <Divider sx={{ mb: 2 }} />
          
          <TextField
            fullWidth
            label="کلید قانون"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            disabled={!isNew || isReadOnly}
            placeholder="مثال: exam_centers.hardware_validation"
            sx={{ mb: 2 }}
            helperText="کلید یکتا برای شناسایی قانون"
          />
          
          <TextField
            fullWidth
            label="نام قانون"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isReadOnly}
            placeholder="مثال: اعتبارسنجی تجهیزات"
            sx={{ mb: 2 }}
          />
          
          <TextField
            fullWidth
            label="توضیحات"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isReadOnly}
            multiline
            rows={3}
            sx={{ mb: 2 }}
          />
          
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>نوع قانون</InputLabel>
            <Select
              value={ruleType}
              label="نوع قانون"
              onChange={(e) => setRuleType(e.target.value)}
              disabled={isReadOnly}
            >
              <MenuItem value="validation">اعتبارسنجی (Validation)</MenuItem>
              <MenuItem value="business">کسب‌وکار (Business)</MenuItem>
              <MenuItem value="authorization">مجوز (Authorization)</MenuItem>
              <MenuItem value="calculation">محاسباتی (Calculation)</MenuItem>
            </Select>
          </FormControl>

          <Box sx={{ mt: 3, p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
            <Typography variant="subtitle2" gutterBottom>راهنما</Typography>
            <Typography variant="caption" color="text.secondary">
              • هر شرط یک expression جاوااسکریپتی است که باید true برگرداند
              <br />
              • در صورت false شدن، پیام خطا نمایش داده می‌شود
              <br />
              • از context برای دسترسی به داده‌های فرم استفاده کنید
            </Typography>
          </Box>
        </Paper>

        {/* Right Panel - Conditions */}
        <Paper elevation={0} sx={{ flex: 1, border: 1, borderColor: 'divider', borderRadius: 3, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">
              شرایط قانون ({conditions.length})
            </Typography>
            {!isReadOnly && (
              <Button startIcon={<AddIcon />} onClick={handleAddCondition}>
                افزودن شرط
              </Button>
            )}
          </Box>
          
          <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
            {conditions.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
                <RuleIcon sx={{ fontSize: 48, mb: 2, opacity: 0.3 }} />
                <Typography>هنوز شرطی تعریف نشده است</Typography>
                <Typography variant="body2">برای شروع یک شرط اضافه کنید</Typography>
                {!isReadOnly && (
                  <Button startIcon={<AddIcon />} onClick={handleAddCondition} sx={{ mt: 2 }}>
                    افزودن اولین شرط
                  </Button>
                )}
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {conditions.map((condition, index) => (
                  <Paper
                    key={condition.id || index}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      borderColor: 'divider',
                      bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(156, 39, 176, 0.08)' : 'rgba(156, 39, 176, 0.04)',
                      borderLeftWidth: 4,
                      borderLeftColor: 'secondary.main',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                      <DragIcon sx={{ color: 'text.secondary', cursor: 'grab' }} />
                      <Typography variant="subtitle2" fontWeight={600}>
                        شرط {index + 1}
                      </Typography>
                      <Chip 
                        label={condition.id} 
                        size="small" 
                        variant="outlined" 
                        sx={{ ml: 'auto' }}
                      />
                      {!isReadOnly && (
                        <Tooltip title="حذف شرط">
                          <IconButton 
                            size="small" 
                            color="error"
                            onClick={() => handleDeleteCondition(index)}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                    
                    <TextField
                      fullWidth
                      label="شناسه شرط"
                      value={condition.id}
                      onChange={(e) => handleUpdateCondition(index, 'id', e.target.value)}
                      disabled={isReadOnly}
                      size="small"
                      sx={{ mb: 2 }}
                      placeholder="مثال: has_serial_number"
                    />
                    
                    <TextField
                      fullWidth
                      label="عبارت (Expression)"
                      value={condition.expression}
                      onChange={(e) => handleUpdateCondition(index, 'expression', e.target.value)}
                      disabled={isReadOnly}
                      multiline
                      rows={3}
                      sx={{ 
                        mb: 2,
                        '& .MuiInputBase-input': {
                          fontFamily: 'monospace',
                          fontSize: '0.85rem',
                        },
                      }}
                      placeholder="مثال: context.items.every(i => i.serialNumber)"
                      helperText="عبارت جاوااسکریپتی که باید true برگرداند"
                    />
                    
                    <TextField
                      fullWidth
                      label="پیام خطا"
                      value={condition.errorMessage}
                      onChange={(e) => handleUpdateCondition(index, 'errorMessage', e.target.value)}
                      disabled={isReadOnly}
                      size="small"
                      placeholder="مثال: همه آیتم‌ها باید شماره سریال داشته باشند"
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(211, 47, 47, 0.1)' : 'rgba(211, 47, 47, 0.05)',
                        },
                      }}
                    />
                  </Paper>
                ))}
              </Box>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  )
}
