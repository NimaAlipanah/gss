import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { workflowHref } from '../utils/workflowBase'
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  IconButton,
  Autocomplete,
  Chip,
  Stack,
} from '@mui/material'
import {
  Save as SaveIcon,
  ArrowBack as BackIcon,
  Publish as PublishIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  PlayArrow as StartIcon,
  Send as SendIcon,
  Rule as RuleIcon,
  DynamicForm as FormIcon,
  Calculate as ComputeIcon,
  AltRoute as RouterIcon,
  CallSplit as ParallelIcon,
  Storage as QueryIcon,
  Stop as EndIcon,
} from '@mui/icons-material'
import { taskSpecsApi, TaskSpec, formSpecsApi, ruleSpecsApi, FormSpec, RuleSpec } from '../api'

interface TaskEditorProps {
  id?: string
}

const TASK_TYPES = [
  { value: 'task.start', label: 'شروع فرایند', icon: StartIcon, color: '#4caf50', description: 'نقطه شروع فلو' },
  { value: 'task.end', label: 'پایان فرایند', icon: EndIcon, color: '#f44336', description: 'نقطه پایان فلو' },
  { value: 'task.form', label: 'فرم', icon: FormIcon, color: '#2196f3', description: 'نمایش و تکمیل فرم توسط کاربر' },
  { value: 'task.rules', label: 'اعتبارسنجی قوانین', icon: RuleIcon, color: '#9c27b0', description: 'اجرای قوانین اعتبارسنجی' },
  { value: 'task.router', label: 'مسیریاب شرطی', icon: RouterIcon, color: '#ff9800', description: 'تصمیم‌گیری بر اساس شرایط' },
  { value: 'task.parallel', label: 'اجرای موازی', icon: ParallelIcon, color: '#3f51b5', description: 'اجرای همزمان چند مسیر' },
  { value: 'task.compute', label: 'محاسبه', icon: ComputeIcon, color: '#e91e63', description: 'انجام محاسبات و پردازش داده' },
  { value: 'task.send', label: 'ارسال اعلان', icon: SendIcon, color: '#00bcd4', description: 'ارسال پیام یا اعلان' },
  { value: 'task.query', label: 'استعلام داده', icon: QueryIcon, color: '#009688', description: 'دریافت اطلاعات از منابع خارجی' },
];

interface Condition {
  when: string;
  then: string;
}

/** Query task: source = builtin (period_check/access_check), inline text, or external API */
type QuerySourceType = 'builtin' | 'inline' | 'api';
/** انواع از پیش‌تعریف استعلام (همان queryType در spec) */
type BuiltinQueryType = 'period_check' | 'access_check';
/** Query task: how to decide if result is valid */
type ValidityType = 'none' | 'conditions' | 'script';
/** Query task: what the task returns — validity only (boolean), computed value (script), or both */
type TaskOutputType = 'validity_only' | 'value' | 'both';

interface QueryDataSourceSpec {
  endpoint: string;
  method?: 'GET' | 'POST';
  params?: Record<string, unknown>;
  responsePath?: string;
}

interface ValidityConditionSpec {
  path: string;
  op: 'eq' | 'neq' | 'exists' | 'gt' | 'lt' | 'gte' | 'lte';
  value?: string | number | boolean;
}

export default function TaskEditor({ id }: TaskEditorProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [task, setTask] = useState<TaskSpec | null>(null);
  
  // Form fields
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState('task.form');
  
  // Type-specific config
  const [assignedRole, setAssignedRole] = useState('');
  const [formKey, setFormKey] = useState('');
  const [ruleKeys, setRuleKeys] = useState<string[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([{ when: '', then: '' }]);
  const [branches, setBranches] = useState<string[]>(['']);
  const [query, setQuery] = useState('');
  const [computation, setComputation] = useState('');
  /** نوع محاسبه: از پیش‌تعریف (مثلاً جمع‌بندی موازی) یا سفارشی (اسکریپت/JSON) */
  const [computeTypePreset, setComputeTypePreset] = useState<'aggregate_parallel' | 'custom'>('custom');
  /** نود مبدأ برای aggregate_parallel (مثلاً parallel_reviews) */
  const [computeSourceNode, setComputeSourceNode] = useState('parallel_reviews');
  const [message, setMessage] = useState('');
  
  // Query task: source (builtin / inline / API) and validity
  const [querySourceType, setQuerySourceType] = useState<QuerySourceType>('inline');
  const [builtinQueryType, setBuiltinQueryType] = useState<BuiltinQueryType>('period_check');
  const [periodKey, setPeriodKey] = useState('');
  const [allowedRoles, setAllowedRoles] = useState<string[]>([]);
  const [allowedRolesText, setAllowedRolesText] = useState(''); // comma-separated for edit
  const [queryDataSource, setQueryDataSource] = useState<QueryDataSourceSpec>({
    endpoint: '',
    method: 'GET',
    params: {},
    responsePath: 'Result.data',
  });
  const [queryParamsJson, setQueryParamsJson] = useState('{}');
  const [validityType, setValidityType] = useState<ValidityType>('none');
  const [validityConditions, setValidityConditions] = useState<ValidityConditionSpec[]>([
    { path: '', op: 'eq', value: '' },
  ]);
  const [validityScript, setValidityScript] = useState('');
  const [outputMapping, setOutputMapping] = useState<Array<{ name: string; path: string }>>([{ name: '', path: '' }]);
  // خروجی تسک: نوع (فقط اعتبار / مقدار از اسکریپت / هر دو)، اسکریپت محاسبه، کلید ذخیره
  const [taskOutputType, setTaskOutputType] = useState<TaskOutputType>('validity_only');
  const [outputScript, setOutputScript] = useState('');
  const [outputKey, setOutputKey] = useState('queryResult');
  const [validityOutputKey, setValidityOutputKey] = useState('queryValid');
  
  // Available forms and rules
  const [availableForms, setAvailableForms] = useState<FormSpec[]>([]);
  const [availableRules, setAvailableRules] = useState<RuleSpec[]>([]);

  /** تنظیمات خام (JSON) — برای همهٔ انواع تسک؛ قابل ویرایش دستی */
  const [rawSpecJson, setRawSpecJson] = useState('');
  /** اگر کاربر JSON را دستی ویرایش کرده، از فرم فیلدها روی آن بازنویسی نکن */
  const [jsonManuallyEdited, setJsonManuallyEdited] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [formsRes, rulesRes] = await Promise.all([
          formSpecsApi.list({ status: 'PUBLISHED', limit: 100 }),
          ruleSpecsApi.list({ status: 'PUBLISHED', limit: 100 })
        ]);
        setAvailableForms(formsRes.data.items);
        setAvailableRules(rulesRes.data.items);
        
        if (id) {
          const res = await taskSpecsApi.get(id);
          const t = res.data;
          setTask(t);
          setKey(t.key);
          setName(t.name || '');
          setDescription(t.description || '');
          setTaskType(t.task_type);
          
          // Load spec fields
          const spec = t.spec || {};
          setAssignedRole(spec.assignedRole || '');
          setFormKey(spec.formKey || '');
          setRuleKeys(spec.ruleKeys || []);
          setConditions(spec.conditions || [{ when: '', then: '' }]);
          setBranches(spec.branches || ['']);
          setQuery(spec.query || '');
          // Compute task: پشتیبانی از aggregate_parallel و سفارشی
          if (spec.computeType === 'aggregate_parallel') {
            setComputeTypePreset('aggregate_parallel');
            setComputeSourceNode(String(spec.sourceNode || 'parallel_reviews'));
            setComputation('');
          } else {
            setComputeTypePreset('custom');
            setComputeSourceNode('parallel_reviews');
            if (spec.computation != null) {
              setComputation(String(spec.computation));
            } else if (typeof spec === 'object' && Object.keys(spec).length > 0 && !spec.formKey && !spec.conditions) {
              setComputation(JSON.stringify(spec, null, 2));
            } else {
              setComputation('');
            }
          }
          setMessage(spec.message || '');
          // Query task: پشتیبانی از فرمت قبلی (queryType) و فرمت جدید (sourceType)
          if (spec.queryType && !spec.sourceType) {
            setQuerySourceType('builtin');
            setBuiltinQueryType((spec.queryType as BuiltinQueryType) || 'period_check');
            setPeriodKey(String(spec.periodKey ?? ''));
            const roles = Array.isArray(spec.allowedRoles) ? spec.allowedRoles as string[] : [];
            setAllowedRoles(roles);
            setAllowedRolesText(roles.join(', '));
          } else {
            setQuerySourceType((spec.sourceType as QuerySourceType) || 'inline');
          }
          const ds = spec.dataSource as QueryDataSourceSpec | undefined;
          if (ds) {
            setQueryDataSource({
              endpoint: ds.endpoint || '',
              method: ds.method || 'GET',
              params: ds.params || {},
              responsePath: ds.responsePath ?? 'Result.data',
            });
            setQueryParamsJson(JSON.stringify(ds.params || {}, null, 2));
          }
          setValidityType((spec.validityType as ValidityType) || 'none');
          const vc = spec.validityConditions as ValidityConditionSpec[] | undefined;
          if (vc?.length) setValidityConditions(vc);
          if (spec.validityScript != null) setValidityScript(String(spec.validityScript));
          const om = spec.outputMapping as Record<string, string> | undefined;
          if (om && typeof om === 'object') {
            const entries = Object.entries(om).map(([name, path]) => ({ name, path: path || '' }));
            setOutputMapping(entries.length > 0 ? entries : [{ name: '', path: '' }]);
          }
          setTaskOutputType((spec.outputType as TaskOutputType) || 'validity_only');
          if (spec.outputScript != null) setOutputScript(String(spec.outputScript));
          if (spec.outputKey != null) setOutputKey(String(spec.outputKey));
          if (spec.validityOutputKey != null) setValidityOutputKey(String(spec.validityOutputKey));
          setRawSpecJson(JSON.stringify(t.spec || {}, null, 2));
          setJsonManuallyEdited(false);
        }
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('خطا در بارگذاری اطلاعات');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  const buildSpec = () => {
    const spec: Record<string, unknown> = {};
    
    switch (taskType) {
      case 'task.form':
        if (assignedRole) spec.assignedRole = assignedRole;
        if (formKey) spec.formKey = formKey;
        if (ruleKeys.length > 0) spec.ruleKeys = ruleKeys;
        break;
      case 'task.rules':
        if (ruleKeys.length > 0) spec.ruleKeys = ruleKeys;
        break;
      case 'task.router':
        const validConditions = conditions.filter(c => c.when && c.then);
        if (validConditions.length > 0) spec.conditions = validConditions;
        break;
      case 'task.parallel':
        const validBranches = branches.filter(b => b);
        if (validBranches.length > 0) spec.branches = validBranches;
        break;
      case 'task.compute':
        if (computeTypePreset === 'aggregate_parallel') {
          spec.computeType = 'aggregate_parallel';
          spec.sourceNode = (computeSourceNode || 'parallel_reviews').trim();
        } else {
          const trimmed = computation?.trim();
          if (trimmed) {
            try {
              const parsed = JSON.parse(trimmed);
              if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                Object.assign(spec, parsed);
              } else {
                spec.computation = computation;
              }
            } catch {
              spec.computation = computation;
            }
          }
        }
        break;
      case 'task.send':
        if (message) spec.message = message;
        if (assignedRole) spec.assignedRole = assignedRole;
        break;
      case 'task.query': {
        if (querySourceType === 'builtin') {
          spec.queryType = builtinQueryType;
          if (builtinQueryType === 'period_check' && periodKey.trim()) spec.periodKey = periodKey.trim();
          if (builtinQueryType === 'access_check' && allowedRoles.length > 0) spec.allowedRoles = allowedRoles;
          break;
        }
        spec.sourceType = querySourceType;
        if (querySourceType === 'inline' && query) spec.query = query;
        if (querySourceType === 'api' && queryDataSource.endpoint?.trim()) {
          try {
            const params = queryParamsJson.trim() ? JSON.parse(queryParamsJson) : {};
            spec.dataSource = {
              endpoint: queryDataSource.endpoint.trim(),
              method: queryDataSource.method || 'GET',
              params,
              responsePath: queryDataSource.responsePath || undefined,
            };
          } catch {
            spec.dataSource = { ...queryDataSource, params: {} };
          }
        }
        if (validityType !== 'none') {
          spec.validityType = validityType;
          if (validityType === 'conditions') {
            const valid = validityConditions.filter(c => c.path.trim());
            if (valid.length > 0) spec.validityConditions = valid;
          }
          if (validityType === 'script' && validityScript.trim()) spec.validityScript = validityScript.trim();
        }
        const mapping: Record<string, string> = {};
        outputMapping.filter(m => m.name.trim()).forEach(m => { mapping[m.name.trim()] = m.path.trim() || m.name.trim(); });
        if (Object.keys(mapping).length > 0) spec.outputMapping = mapping;
        spec.outputType = taskOutputType;
        if (taskOutputType === 'value' || taskOutputType === 'both') {
          if (outputScript.trim()) spec.outputScript = outputScript.trim();
          if (outputKey.trim()) spec.outputKey = outputKey.trim();
        }
        if ((taskOutputType === 'validity_only' || taskOutputType === 'both') && validityOutputKey.trim()) {
          spec.validityOutputKey = validityOutputKey.trim();
        }
        break;
      }
    }
    
    return spec;
  };

  // برای تسک جدید: همگام‌سازی جعبۀ JSON با تنظیمات فرم وقتی کاربر فیلدها را عوض می‌کند (تا وقتی دستی JSON را ویرایش نکرده)
  useEffect(() => {
    if (id === undefined && !jsonManuallyEdited) {
      setRawSpecJson(JSON.stringify(buildSpec(), null, 2));
    }
  }, [id, jsonManuallyEdited, taskType, assignedRole, formKey, ruleKeys, conditions, branches, query, computation, computeTypePreset, computeSourceNode, message, querySourceType, builtinQueryType, periodKey, allowedRoles, queryDataSource, queryParamsJson, validityType, validityConditions, validityScript, outputMapping, taskOutputType, outputScript, outputKey, validityOutputKey]);

  const querySpecPreview = useMemo(() => {
    if (taskType !== 'task.query') return null;
    if (querySourceType === 'builtin') {
      return builtinQueryType === 'period_check'
        ? { queryType: 'period_check', ...(periodKey.trim() && { periodKey: periodKey.trim() }) }
        : { queryType: 'access_check', ...(allowedRoles.length > 0 && { allowedRoles: allowedRoles }) };
    }
    const out: Record<string, unknown> = { sourceType: querySourceType };
    if (querySourceType === 'inline' && query) out.query = query;
    if (querySourceType === 'api' && queryDataSource.endpoint?.trim()) {
      try {
        out.dataSource = {
          endpoint: queryDataSource.endpoint.trim(),
          method: queryDataSource.method || 'GET',
          params: queryParamsJson.trim() ? JSON.parse(queryParamsJson) : {},
          responsePath: queryDataSource.responsePath || undefined,
        };
      } catch {
        out.dataSource = { ...queryDataSource };
      }
    }
    if (validityType !== 'none') {
      out.validityType = validityType;
      if (validityType === 'conditions') out.validityConditions = validityConditions.filter(c => c.path.trim());
      if (validityType === 'script' && validityScript.trim()) out.validityScript = validityScript.trim();
    }
    const mapping: Record<string, string> = {};
    outputMapping.filter(m => m.name.trim()).forEach(m => { mapping[m.name.trim()] = m.path.trim() || m.name.trim(); });
    if (Object.keys(mapping).length > 0) out.outputMapping = mapping;
    out.outputType = taskOutputType;
    if (outputKey.trim()) out.outputKey = outputKey.trim();
    if (validityOutputKey.trim()) out.validityOutputKey = validityOutputKey.trim();
    if ((taskOutputType === 'value' || taskOutputType === 'both') && outputScript.trim()) out.outputScript = outputScript.trim();
    return out;
  }, [taskType, querySourceType, builtinQueryType, periodKey, allowedRoles, query, queryDataSource, queryParamsJson, validityType, validityConditions, validityScript, outputMapping, taskOutputType, outputScript, outputKey, validityOutputKey]);

  const handleSave = async () => {
    if (!key) {
      setError('کلید تسک الزامی است');
      return;
    }
    
    try {
      setSaving(true);
      let spec: Record<string, unknown>;
      const trimmed = rawSpecJson?.trim();
      if (trimmed) {
        try {
          const parsed = JSON.parse(trimmed);
          if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
            spec = parsed as Record<string, unknown>;
          } else {
            spec = buildSpec();
          }
        } catch {
          setError('JSON تنظیمات معتبر نیست');
          setSaving(false);
          return;
        }
      } else {
        spec = buildSpec();
      }
      
      if (id) {
        await taskSpecsApi.update(id, { name, description, task_type: taskType, spec });
      } else {
        await taskSpecsApi.create({ key, name, description, task_type: taskType, spec });
      }
      
      navigate(workflowHref('specs/tasks'));
    } catch (err) {
      console.error('Error saving task:', err);
      setError('خطا در ذخیره تسک');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!id) return;
    try {
      setSaving(true);
      await taskSpecsApi.publish(id);
      navigate(workflowHref('specs/tasks'));
    } catch (err) {
      console.error('Error publishing task:', err);
      setError('خطا در انتشار تسک');
    } finally {
      setSaving(false);
    }
  };

  const isReadOnly = task?.status === 'PUBLISHED' || task?.status === 'ARCHIVED';
  const selectedTypeInfo = TASK_TYPES.find(t => t.value === taskType);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
        <IconButton onClick={() => navigate(workflowHref('specs/tasks'))}>
          <BackIcon />
        </IconButton>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h4" fontWeight={700}>
            {id ? (isReadOnly ? 'مشاهده تسک' : 'ویرایش تسک') : 'تسک جدید'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {selectedTypeInfo?.description || 'تعریف قالب تسک برای استفاده در فلوها'}
          </Typography>
        </Box>
        {!isReadOnly && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saving}
            >
              ذخیره
            </Button>
            {id && task?.status === 'DRAFT' && (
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
          </Box>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {isReadOnly && (
        <Alert severity="info" sx={{ mb: 3 }}>
          این تسک در وضعیت {task?.status === 'PUBLISHED' ? 'منتشر شده' : 'آرشیو'} است و قابل ویرایش نیست.
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 3, p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>اطلاعات پایه</Typography>
        
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, mt: 2 }}>
          <TextField
            label="کلید تسک"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            disabled={isReadOnly || !!id}
            required
            helperText="یکتا و بدون فاصله (مثال: exam_centers.submit_form)"
          />
          <TextField
            label="نام تسک"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isReadOnly}
          />
        </Box>

        <TextField
          label="توضیحات"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isReadOnly}
          multiline
          rows={2}
          fullWidth
          sx={{ mt: 3 }}
        />

        <FormControl fullWidth sx={{ mt: 3 }}>
          <InputLabel>نوع تسک</InputLabel>
          <Select
            value={taskType}
            label="نوع تسک"
            onChange={(e) => {
              setTaskType(e.target.value);
              setJsonManuallyEdited(false);
            }}
            disabled={isReadOnly}
          >
            {TASK_TYPES.map((type) => {
              const Icon = type.icon;
              return (
                <MenuItem key={type.value} value={type.value}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Icon sx={{ color: type.color }} />
                    <span>{type.label}</span>
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                      - {type.description}
                    </Typography>
                  </Box>
                </MenuItem>
              );
            })}
          </Select>
        </FormControl>
      </Paper>

      {/* Type-specific configuration */}
      <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 3, p: 3 }}>
        <Typography variant="h6" gutterBottom>
          تنظیمات {selectedTypeInfo?.label || 'تسک'}
        </Typography>

        {/* Form Task */}
        {taskType === 'task.form' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 2 }}>
            <TextField
              label="نقش مسئول"
              value={assignedRole}
              onChange={(e) => setAssignedRole(e.target.value)}
              disabled={isReadOnly}
              helperText="نقشی که این تسک به آن تخصیص می‌یابد (مثال: school_admin)"
            />
            <FormControl fullWidth>
              <Autocomplete
                options={availableForms}
                getOptionLabel={(option) => `${option.name} (${option.key})`}
                value={availableForms.find(f => f.key === formKey) || null}
                onChange={(_, newValue) => setFormKey(newValue?.key || '')}
                disabled={isReadOnly}
                renderInput={(params) => (
                  <TextField {...params} label="فرم" helperText="فرمی که در این تسک نمایش داده می‌شود" />
                )}
              />
            </FormControl>
            <FormControl fullWidth>
              <Autocomplete
                multiple
                options={availableRules}
                getOptionLabel={(option) => `${option.name} (${option.key})`}
                value={availableRules.filter(r => ruleKeys.includes(r.key))}
                onChange={(_, newValue) => setRuleKeys(newValue.map(r => r.key))}
                disabled={isReadOnly}
                renderInput={(params) => (
                  <TextField {...params} label="قوانین اعتبارسنجی" helperText="قوانینی که قبل از ثبت فرم بررسی می‌شوند" />
                )}
              />
            </FormControl>
          </Box>
        )}

        {/* Rules Task */}
        {taskType === 'task.rules' && (
          <Box sx={{ mt: 2 }}>
            <FormControl fullWidth>
              <Autocomplete
                multiple
                options={availableRules}
                getOptionLabel={(option) => `${option.name} (${option.key})`}
                value={availableRules.filter(r => ruleKeys.includes(r.key))}
                onChange={(_, newValue) => setRuleKeys(newValue.map(r => r.key))}
                disabled={isReadOnly}
                renderInput={(params) => (
                  <TextField {...params} label="قوانین" helperText="قوانینی که در این تسک اجرا می‌شوند" />
                )}
              />
            </FormControl>
          </Box>
        )}

        {/* Router Task */}
        {taskType === 'task.router' && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              شرایط مسیریابی
            </Typography>
            {conditions.map((cond, idx) => (
              <Box key={idx} sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'flex-start' }}>
                <TextField
                  label="شرط (when)"
                  value={cond.when}
                  onChange={(e) => {
                    const newConds = [...conditions];
                    newConds[idx].when = e.target.value;
                    setConditions(newConds);
                  }}
                  disabled={isReadOnly}
                  sx={{ flex: 2 }}
                  placeholder="decision === 'approve'"
                />
                <TextField
                  label="مقصد (then)"
                  value={cond.then}
                  onChange={(e) => {
                    const newConds = [...conditions];
                    newConds[idx].then = e.target.value;
                    setConditions(newConds);
                  }}
                  disabled={isReadOnly}
                  sx={{ flex: 1 }}
                  placeholder="next_node_key"
                />
                {!isReadOnly && conditions.length > 1 && (
                  <IconButton color="error" onClick={() => setConditions(conditions.filter((_, i) => i !== idx))}>
                    <DeleteIcon />
                  </IconButton>
                )}
              </Box>
            ))}
            {!isReadOnly && (
              <Button
                startIcon={<AddIcon />}
                onClick={() => setConditions([...conditions, { when: '', then: '' }])}
                size="small"
              >
                افزودن شرط
              </Button>
            )}
          </Box>
        )}

        {/* Parallel Task */}
        {taskType === 'task.parallel' && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              شاخه‌های موازی
            </Typography>
            {branches.map((branch, idx) => (
              <Box key={idx} sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
                <TextField
                  label={`شاخه ${idx + 1}`}
                  value={branch}
                  onChange={(e) => {
                    const newBranches = [...branches];
                    newBranches[idx] = e.target.value;
                    setBranches(newBranches);
                  }}
                  disabled={isReadOnly}
                  fullWidth
                  placeholder="branch_node_key"
                />
                {!isReadOnly && branches.length > 1 && (
                  <IconButton color="error" onClick={() => setBranches(branches.filter((_, i) => i !== idx))}>
                    <DeleteIcon />
                  </IconButton>
                )}
              </Box>
            ))}
            {!isReadOnly && (
              <Button
                startIcon={<AddIcon />}
                onClick={() => setBranches([...branches, ''])}
                size="small"
              >
                افزودن شاخه
              </Button>
            )}
          </Box>
        )}

        {/* Compute Task */}
        {taskType === 'task.compute' && (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <FormControl fullWidth size="small" disabled={isReadOnly}>
              <InputLabel>نوع محاسبه</InputLabel>
              <Select
                value={computeTypePreset}
                label="نوع محاسبه"
                onChange={(e) => setComputeTypePreset(e.target.value as 'aggregate_parallel' | 'custom')}
              >
                <MenuItem value="aggregate_parallel">جمع‌بندی موازی واحدها (aggregate_parallel)</MenuItem>
                <MenuItem value="custom">سفارشی (اسکریپت یا JSON)</MenuItem>
              </Select>
            </FormControl>
            {computeTypePreset === 'aggregate_parallel' && (
              <TextField
                label="نود مبدأ (sourceNode)"
                value={computeSourceNode}
                onChange={(e) => setComputeSourceNode(e.target.value)}
                disabled={isReadOnly}
                fullWidth
                size="small"
                placeholder="parallel_reviews"
                helperText="شناسه نودی که خروجی‌های موازی از آن جمع‌بندی می‌شود (مثلاً parallel_reviews). در context باید parallelReviews یا خروجی آن نود موجود باشد."
              />
            )}
            {computeTypePreset === 'custom' && (
              <TextField
                label="تنظیمات محاسبه (JSON یا اسکریپت)"
                value={computation}
                onChange={(e) => setComputation(e.target.value)}
                disabled={isReadOnly}
                multiline
                rows={6}
                fullWidth
                placeholder={'{\n  "sourceNode": "parallel_reviews",\n  "computeType": "aggregate_parallel"\n}\n\nیا اسکریپت JavaScript'}
                helperText="می‌توانید یک آبجکت JSON (مثل sourceNode و computeType) یا کد محاسبه وارد کنید. برای جمع‌بندی موازی از نوع بالا استفاده کنید."
              />
            )}
          </Stack>
        )}

        {/* Send Task */}
        {taskType === 'task.send' && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 2 }}>
            <TextField
              label="پیام / متن اعلان"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={isReadOnly}
              multiline
              rows={3}
              fullWidth
              helperText="پیامی که ارسال می‌شود"
            />
            <TextField
              label="نقش دریافت‌کننده"
              value={assignedRole}
              onChange={(e) => setAssignedRole(e.target.value)}
              disabled={isReadOnly}
              helperText="نقشی که پیام به آن ارسال می‌شود"
            />
          </Box>
        )}

        {/* Query Task */}
        {taskType === 'task.query' && (
          <Stack spacing={3} sx={{ mt: 2 }}>
            {/* منبع داده */}
            <Paper variant="outlined" sx={{ p: 2, borderColor: 'info.main', borderStyle: 'dashed' }}>
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>منبع داده</Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
                <Chip
                  label="از پیش‌تعریف (period/access)"
                  size="small"
                  onClick={() => setQuerySourceType('builtin')}
                  variant={querySourceType === 'builtin' ? 'filled' : 'outlined'}
                  color={querySourceType === 'builtin' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="کوئری متنی"
                  size="small"
                  onClick={() => setQuerySourceType('inline')}
                  variant={querySourceType === 'inline' ? 'filled' : 'outlined'}
                  color={querySourceType === 'inline' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="API خارجی"
                  size="small"
                  onClick={() => setQuerySourceType('api')}
                  variant={querySourceType === 'api' ? 'filled' : 'outlined'}
                  color={querySourceType === 'api' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
              </Stack>
              {querySourceType === 'builtin' && (
                <Stack spacing={2} sx={{ mb: 2 }}>
                  <FormControl fullWidth size="small" disabled={isReadOnly}>
                    <InputLabel>نوع استعلام</InputLabel>
                    <Select
                      value={builtinQueryType}
                      label="نوع استعلام"
                      onChange={(e) => setBuiltinQueryType(e.target.value as BuiltinQueryType)}
                    >
                      <MenuItem value="period_check">بررسی دوره زمانی (period_check)</MenuItem>
                      <MenuItem value="access_check">بررسی دسترسی (access_check)</MenuItem>
                    </Select>
                  </FormControl>
                  {builtinQueryType === 'period_check' && (
                    <TextField
                      fullWidth
                      size="small"
                      label="کلید دوره (periodKey)"
                      placeholder="exam_centers_1405_khordad"
                      value={periodKey}
                      onChange={(e) => setPeriodKey(e.target.value)}
                      disabled={isReadOnly}
                      helperText="کلید یکتای دوره در سیستم (همان‌طور که در فلو استفاده می‌شود)"
                    />
                  )}
                  {builtinQueryType === 'access_check' && (
                    <TextField
                      fullWidth
                      size="small"
                      label="نقش‌های مجاز (با کاما)"
                      placeholder="SCHOOL_MANAGER, SANJESH_REGION"
                      value={allowedRolesText}
                      onChange={(e) => {
                        setAllowedRolesText(e.target.value);
                        setAllowedRoles(e.target.value.split(',').map(r => r.trim()).filter(Boolean));
                      }}
                      disabled={isReadOnly}
                      helperText="نقش‌هایی که اجازهٔ عبور از این استعلام را دارند"
                    />
                  )}
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>JSON تنظیمات (همان‌طور که ذخیره می‌شود)</Typography>
                  <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover', fontFamily: 'monospace', fontSize: '0.8rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                    {JSON.stringify(
                      builtinQueryType === 'period_check'
                        ? { queryType: 'period_check', ...(periodKey.trim() && { periodKey: periodKey.trim() }) }
                        : { queryType: 'access_check', ...(allowedRoles.length > 0 && { allowedRoles: allowedRoles }) },
                      null,
                      2
                    )}
                  </Paper>
                </Stack>
              )}
              {querySourceType === 'inline' && (
                <TextField
                  label="کوئری / متن"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  disabled={isReadOnly}
                  multiline
                  rows={3}
                  fullWidth
                  placeholder="SELECT * FROM ... یا توضیح استعلام"
                  helperText="کوئری یا متن استعلام برای استفاده در رانتایم"
                />
              )}
              {querySourceType === 'api' && (
                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    size="small"
                    label="مسیر endpoint (گیتوی)"
                    placeholder="exam/dictionary/..."
                    value={queryDataSource.endpoint}
                    onChange={(e) => setQueryDataSource(prev => ({ ...prev, endpoint: e.target.value }))}
                    disabled={isReadOnly}
                    helperText="مسیر نسبی نسبت به baseUrl گیتوی"
                  />
                  <Stack direction="row" spacing={2}>
                    <FormControl size="small" sx={{ minWidth: 120 }} disabled={isReadOnly}>
                      <InputLabel>متد</InputLabel>
                      <Select
                        value={queryDataSource.method || 'GET'}
                        label="متد"
                        onChange={(e) => setQueryDataSource(prev => ({ ...prev, method: e.target.value as 'GET' | 'POST' }))}
                      >
                        <MenuItem value="GET">GET</MenuItem>
                        <MenuItem value="POST">POST</MenuItem>
                      </Select>
                    </FormControl>
                    <TextField
                      fullWidth
                      size="small"
                      label="مسیر داده در پاسخ (responsePath)"
                      placeholder="Result.data"
                      value={queryDataSource.responsePath ?? ''}
                      onChange={(e) => setQueryDataSource(prev => ({ ...prev, responsePath: e.target.value || undefined }))}
                      disabled={isReadOnly}
                    />
                  </Stack>
                  <TextField
                    fullWidth
                    size="small"
                    label="پارامترها (JSON)"
                    placeholder='{"type": "report"}'
                    value={queryParamsJson}
                    onChange={(e) => setQueryParamsJson(e.target.value)}
                    onBlur={() => {
                      try {
                        const p = queryParamsJson.trim() ? JSON.parse(queryParamsJson) : {};
                        setQueryDataSource(prev => ({ ...prev, params: p }));
                      } catch { /* keep previous */ }
                    }}
                    disabled={isReadOnly}
                    multiline
                    minRows={2}
                    maxRows={4}
                    helperText="شیء JSON برای پارامترهای درخواست"
                  />
                </Stack>
              )}
            </Paper>

            {/* اعتبار خروجی، خروجی تسک و نقشه — فقط برای منبع «کوئری متنی» یا «API خارجی» */}
            {querySourceType !== 'builtin' && (
            <>
            {/* اعتبار خروجی (valid / invalid) */}
            <Paper variant="outlined" sx={{ p: 2, borderColor: 'warning.main', borderStyle: 'dashed' }}>
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>اعتبار خروجی</Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                تعیین کنید نتیجهٔ استعلام معتبر (valid) است یا نه — مثلاً مقدار متغیر x برابر «محمد» یا خروجی اسکریپت true/false.
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
                <Chip
                  label="بدون بررسی"
                  size="small"
                  onClick={() => setValidityType('none')}
                  variant={validityType === 'none' ? 'filled' : 'outlined'}
                  color={validityType === 'none' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="شرط‌های ساده"
                  size="small"
                  onClick={() => setValidityType('conditions')}
                  variant={validityType === 'conditions' ? 'filled' : 'outlined'}
                  color={validityType === 'conditions' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="اسکریپت JS"
                  size="small"
                  onClick={() => setValidityType('script')}
                  variant={validityType === 'script' ? 'filled' : 'outlined'}
                  color={validityType === 'script' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
              </Stack>
              {validityType === 'conditions' && (
                <Stack spacing={1.5}>
                  {validityConditions.map((cond, idx) => (
                    <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                      <TextField
                        size="small"
                        label="مسیر در خروجی"
                        placeholder="data.name یا x"
                        value={cond.path}
                        onChange={(e) => {
                          const next = [...validityConditions];
                          next[idx] = { ...next[idx], path: e.target.value };
                          setValidityConditions(next);
                        }}
                        disabled={isReadOnly}
                        sx={{ minWidth: 140, flex: 1 }}
                      />
                      <FormControl size="small" sx={{ minWidth: 100 }} disabled={isReadOnly}>
                        <InputLabel>عملگر</InputLabel>
                        <Select
                          value={cond.op}
                          label="عملگر"
                          onChange={(e) => {
                            const next = [...validityConditions];
                            next[idx] = { ...next[idx], op: e.target.value as ValidityConditionSpec['op'] };
                            setValidityConditions(next);
                          }}
                        >
                          <MenuItem value="eq">برابر (eq)</MenuItem>
                          <MenuItem value="neq">نابرابر (neq)</MenuItem>
                          <MenuItem value="exists">موجود (exists)</MenuItem>
                          <MenuItem value="gt">بزرگتر (gt)</MenuItem>
                          <MenuItem value="gte">بزرگتر مساوی (gte)</MenuItem>
                          <MenuItem value="lt">کوچکتر (lt)</MenuItem>
                          <MenuItem value="lte">کوچکتر مساوی (lte)</MenuItem>
                        </Select>
                      </FormControl>
                      <TextField
                        size="small"
                        label="مقدار"
                        placeholder="محمد یا 123"
                        value={cond.value ?? ''}
                        onChange={(e) => {
                          const next = [...validityConditions];
                          const v = e.target.value;
                          next[idx] = { ...next[idx], value: /^\d+$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v };
                          setValidityConditions(next);
                        }}
                        disabled={isReadOnly}
                        sx={{ minWidth: 120 }}
                      />
                      {!isReadOnly && validityConditions.length > 1 && (
                        <IconButton size="small" color="error" onClick={() => setValidityConditions(validityConditions.filter((_, i) => i !== idx))}>
                          <DeleteIcon />
                        </IconButton>
                      )}
                    </Box>
                  ))}
                  {!isReadOnly && (
                    <Button size="small" startIcon={<AddIcon />} onClick={() => setValidityConditions([...validityConditions, { path: '', op: 'eq', value: '' }])}>
                      افزودن شرط
                    </Button>
                  )}
                </Stack>
              )}
              {validityType === 'script' && (
                <TextField
                  fullWidth
                  multiline
                  rows={5}
                  size="small"
                  label="اسکریپت اعتبار (خروجی: true/false)"
                  placeholder="(data) => data?.status === 'ok' && data.count > 0"
                  value={validityScript}
                  onChange={(e) => setValidityScript(e.target.value)}
                  disabled={isReadOnly}
                  helperText="تابع با یک آرگومان (data) که boolean برمی‌گرداند. در رانتایم با خروجی استعلام فراخوانی می‌شود."
                />
              )}
            </Paper>

            {/* خروجی تسک: چه چیزی برگردانده شود — فقط اعتبار، یا مقدار از اسکریپت، یا هر دو */}
            <Paper variant="outlined" sx={{ p: 2, borderColor: 'primary.main', borderStyle: 'dashed' }}>
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>خروجی تسک</Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                تعیین کنید خروجی این تسک چه باشد: فقط true/false (اعتبار) برای مسیریابی، یا یک مقدار (string / number / object / array) از محاسبهٔ JS روی خروجی API، یا هر دو.
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
                <Chip
                  label="فقط اعتبار (boolean)"
                  size="small"
                  onClick={() => setTaskOutputType('validity_only')}
                  variant={taskOutputType === 'validity_only' ? 'filled' : 'outlined'}
                  color={taskOutputType === 'validity_only' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="مقدار از اسکریپت"
                  size="small"
                  onClick={() => setTaskOutputType('value')}
                  variant={taskOutputType === 'value' ? 'filled' : 'outlined'}
                  color={taskOutputType === 'value' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
                <Chip
                  label="هر دو"
                  size="small"
                  onClick={() => setTaskOutputType('both')}
                  variant={taskOutputType === 'both' ? 'filled' : 'outlined'}
                  color={taskOutputType === 'both' ? 'primary' : 'default'}
                  sx={{ cursor: isReadOnly ? 'default' : 'pointer' }}
                  disabled={isReadOnly}
                />
              </Stack>
              {(taskOutputType === 'validity_only' || taskOutputType === 'both') && (
                <TextField
                  size="small"
                  label="کلید ذخیرهٔ اعتبار (true/false) در context"
                  placeholder="queryValid"
                  value={validityOutputKey}
                  onChange={(e) => setValidityOutputKey(e.target.value)}
                  disabled={isReadOnly}
                  fullWidth
                  sx={{ mb: 2 }}
                  helperText="نتیجهٔ اعتبارسنجی با این کلید در runtime_context ذخیره می‌شود (برای مسیریابی)."
                />
              )}
              {(taskOutputType === 'value' || taskOutputType === 'both') && (
                <Stack spacing={2}>
                  <TextField
                    fullWidth
                    multiline
                    rows={6}
                    size="small"
                    label="اسکریپت محاسبهٔ خروجی (از دادهٔ API)"
                    placeholder="(data) => data?.items ?? []"
                    value={outputScript}
                    onChange={(e) => setOutputScript(e.target.value)}
                    disabled={isReadOnly}
                    helperText="تابع با آرگومان (data) که هر مقداری برمی‌گرداند: string، number، object، array. مثال: (data) => ({ count: data.total, list: data.items })"
                  />
                  <TextField
                    size="small"
                    label="کلید ذخیرهٔ مقدار در context"
                    placeholder="queryResult"
                    value={outputKey}
                    onChange={(e) => setOutputKey(e.target.value)}
                    disabled={isReadOnly}
                    fullWidth
                    helperText="نتیجهٔ اسکریپت با این کلید در runtime_context ذخیره می‌شود."
                  />
                </Stack>
              )}
            </Paper>

            {/* نقشه خروجی به متغیرهای فلو */}
            <Paper variant="outlined" sx={{ p: 2, borderColor: 'success.main', borderStyle: 'dashed' }}>
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>نقشه خروجی (اختیاری)</Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                مقادیر خروجی را به متغیرهای context فلو نگاشت کنید (نام متغیر → مسیر در داده).
              </Typography>
              {outputMapping.map((m, idx) => (
                <Box key={idx} sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }} flexWrap="wrap">
                  <TextField
                    size="small"
                    label="نام متغیر"
                    placeholder="userName"
                    value={m.name}
                    onChange={(e) => {
                      const next = [...outputMapping];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setOutputMapping(next);
                    }}
                    disabled={isReadOnly}
                    sx={{ minWidth: 140 }}
                  />
                  <TextField
                    size="small"
                    label="مسیر در خروجی"
                    placeholder="Result.data.name"
                    value={m.path}
                    onChange={(e) => {
                      const next = [...outputMapping];
                      next[idx] = { ...next[idx], path: e.target.value };
                      setOutputMapping(next);
                    }}
                    disabled={isReadOnly}
                    sx={{ flex: 1, minWidth: 160 }}
                  />
                  {!isReadOnly && outputMapping.length > 1 && (
                    <IconButton size="small" color="error" onClick={() => setOutputMapping(outputMapping.filter((_, i) => i !== idx))}>
                      <DeleteIcon />
                    </IconButton>
                  )}
                </Box>
              ))}
              {!isReadOnly && (
                <Button size="small" startIcon={<AddIcon />} onClick={() => setOutputMapping([...outputMapping, { name: '', path: '' }])}>
                  افزودن نگاشت
                </Button>
              )}
            </Paper>
            </>
            )}

            {querySpecPreview != null && (
              <Paper variant="outlined" sx={{ p: 2, borderColor: 'divider' }}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>پیش‌نمایش JSON تنظیمات</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  همان‌طور که در دیتابیس ذخیره می‌شود (فیلد spec).
                </Typography>
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover', fontFamily: 'monospace', fontSize: '0.8rem', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                  {JSON.stringify(querySpecPreview, null, 2)}
                </Paper>
              </Paper>
            )}
          </Stack>
        )}

        {/* Start/End - No config needed */}
        {(taskType === 'task.start' || taskType === 'task.end') && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary">
              این نوع تسک نیاز به تنظیمات خاصی ندارد.
            </Typography>
          </Box>
        )}

        {/* تنظیمات (JSON) — برای همهٔ انواع تسک؛ مشاهده و ویرایش دستی spec */}
        <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>
            تنظیمات (JSON)
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            همان‌طور که در دیتابیس ذخیره می‌شود. می‌توانید مقدار را دستی ویرایش کنید؛ در ذخیره از این JSON استفاده می‌شود. خالی بگذارید تا از فیلدهای بالا پر شود.
          </Typography>
          <TextField
            label="spec"
            value={rawSpecJson}
            onChange={(e) => {
              setRawSpecJson(e.target.value);
              setJsonManuallyEdited(true);
            }}
            disabled={isReadOnly}
            multiline
            minRows={4}
            maxRows={16}
            fullWidth
            placeholder='{"formKey": "my_form", "assignedRole": "USER"}'
            sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}
            error={(() => { try { if (rawSpecJson.trim()) JSON.parse(rawSpecJson); return false; } catch { return !!rawSpecJson.trim(); } })()}
            helperText={(() => { try { if (rawSpecJson.trim()) JSON.parse(rawSpecJson); return ''; } catch { return rawSpecJson.trim() ? 'JSON معتبر نیست' : ''; } })()}
          />
        </Box>
      </Paper>
    </Box>
  );
}
