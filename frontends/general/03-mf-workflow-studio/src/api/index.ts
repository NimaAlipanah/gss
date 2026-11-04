import axios from 'axios'

const FLOW_ADMIN_API_BASE = '/api/v1/flow-admin'
const FLOW_MONITOR_API_BASE = '/api/v1/flow-monitor'
/** کلید جدید؛ کلید قدیمی `workflow.activeWorkspaceId` دیگر برای ورود خودکار استفاده نمی‌شود */
const ACTIVE_WORKSPACE_STORAGE_KEY = 'workflow.studioWorkspaceId'

/** بدون timeout، اگر Gateway بالا نباشد UI برای همیشه روی CircularProgress می‌ماند. */
const HTTP_TIMEOUT_MS = 25_000

const api = axios.create({
  baseURL: FLOW_ADMIN_API_BASE,
  timeout: HTTP_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
})

const monitorApi = axios.create({
  baseURL: FLOW_MONITOR_API_BASE,
  timeout: HTTP_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  const workspaceId = localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (workspaceId) {
    config.headers['X-Workspace-Id'] = workspaceId
    config.params = { ...(config.params || {}), workspaceId }
  }
  return config
})

monitorApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  const workspaceId = localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (workspaceId) {
    config.headers['X-Workspace-Id'] = workspaceId
    config.params = { ...(config.params || {}), workspaceId }
  }
  return config
})

export interface FlowSpec {
  id: string
  key: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  name: string
  description: string
  domain: string
  spec: Record<string, unknown>
  created_by?: string
  created_at?: string
  updated_at?: string
  createdAt?: string
  updatedAt?: string
}

export interface PaginatedResponse<T> {
  items: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface FlowInstance {
  id: string
  flow_key: string
  flow_version: number
  subject_type: string
  subject_id: string
  current_state: string
  current_node?: string
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'CANCELED' | 'SUSPENDED'
  org_id?: string
  region_id?: string
  district_id?: string
  runtime_context: Record<string, unknown>
  created_at: string
  updated_at: string
  open_tasks?: number
  open_jobs?: number
  tasks?: TaskInstance[]
  history?: StateHistory[]
}

export interface TaskInstance {
  id: string
  instance_id: string
  node_id?: string
  task_key: string
  state_key?: string
  assigned_role: string
  assigned_user_id?: string
  parallel_group_id?: string
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'COMPLETED' | 'CANCELLED' | 'CANCELED'
  decision?: Record<string, unknown>
  due_at?: string
  created_at: string
  updated_at: string
  flow_key?: string
  flow_name?: string
  subject_type?: string
  subject_id?: string
  subject_name?: string
  subject_code?: string
  instance_state?: string
}

export interface StateHistory {
  id: string
  instance_id: string
  from_state?: string
  to_state?: string
  from_node?: string
  to_node?: string
  action: string
  actor_user_id?: string
  actor_role?: string
  actor_id?: string
  meta?: Record<string, unknown>
  data?: Record<string, unknown>
  changed_at?: string
  created_at?: string
}

export interface DashboardStats {
  flows: Array<{ status: string; total: string }>
  rules: Array<{ status: string; total: string }>
  forms: Array<{ status: string; total: string }>
  instances: Array<{ status: string; total: string }>
  tasks: Array<{ status: string; total: string }>
}

export interface Domain {
  id: string
  workspaceId?: string
  name: string
  description: string | null
  basename: string
  config: Record<string, unknown>
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Workspace {
  id: string
  key: string
  name: string
  description?: string | null
  isDefault?: boolean
  isActive?: boolean
}

export const flowSpecsApi = {
  list: (params?: { status?: string; domain?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<FlowSpec>>('/flow-specs', {
      params: { ...(params || {}), _t: Date.now() },
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }),

  get: (id: string) =>
    api.get<FlowSpec>(`/flow-specs/${id}`, {
      params: { _t: Date.now() },
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }),

  getDomains: () => api.get<{ domains: string[] }>('/flow-specs/domains'),

  create: (data: { key: string; spec: Record<string, unknown>; domain?: string; createdBy?: string }) =>
    api.post<FlowSpec>('/flow-specs', data),

  update: (id: string, data: { spec: Record<string, unknown>; domain?: string }) =>
    api.put<FlowSpec>(`/flow-specs/${id}`, data),

  publish: (id: string) => api.post<{ message: string; flowSpec: FlowSpec }>(`/flow-specs/${id}/publish`),

  archive: (id: string) => api.post<{ message: string; flowSpec: FlowSpec }>(`/flow-specs/${id}/archive`),

  clone: (id: string) => api.post<{ message: string; flowSpec: FlowSpec }>(`/flow-specs/${id}/clone`),

  revertToDraft: (id: string) => api.post<{ message: string; flowSpec: FlowSpec }>(`/flow-specs/${id}/revert-to-draft`),

  delete: (id: string) => api.delete<{ message: string }>(`/flow-specs/${id}`),
}

export const instancesApi = {
  list: async (params?: { flowKey?: string; status?: string; subjectType?: string; domain?: string; page?: number; limit?: number }) => {
    const response = await monitorApi.get<{ ok: boolean; data: PaginatedResponse<FlowInstance> }>('/instances', { params })
    return { data: response.data.data }
  },

  get: async (id: string) => {
    const response = await monitorApi.get<{ ok: boolean; data: FlowInstance }>(`/instances/${id}`)
    return { data: response.data.data }
  },

  create: (data: {
    flowKey: string
    flowVersion?: number
    subjectType: string
    subjectId: string
    orgId?: string
    regionId?: string
    districtId?: string
    initialContext?: Record<string, unknown>
    actorUserId?: string
    actorRole?: string
  }) => monitorApi.post<FlowInstance>('/instances', data),

  advance: (
    id: string,
    data: {
      action: string
      payload?: Record<string, unknown>
      comment?: string
      actorUserId?: string
      actorRole?: string
    }
  ) => monitorApi.post<{ ok: boolean; data?: { instance?: FlowInstance } }>(`/instances/${id}/advance`, data),

  cancel: (id: string, data: { reason?: string; actorUserId?: string; actorRole?: string }) =>
    monitorApi.post<{ ok: boolean; data?: { instance?: FlowInstance } }>(`/instances/${id}/cancel`, data),
}

export const tasksApi = {
  list: async (params?: { assignedRole?: string; status?: string; instanceId?: string; subjectId?: string; domain?: string; page?: number; limit?: number }) => {
    const response = await monitorApi.get<{ ok: boolean; data: PaginatedResponse<TaskInstance> }>('/jobs', { params })
    return { data: response.data.data }
  },

  get: async (id: string) => {
    const response = await monitorApi.get<{ ok: boolean; data: TaskInstance }>(`/jobs/${id}`)
    return { data: response.data.data }
  },

  create: (data: {
    instanceId: string
    taskKey: string
    stateKey: string
    assignedRole: string
    assignedUserId?: string
    parallelGroupId?: string
    dueAt?: string
  }) => monitorApi.post<TaskInstance>('/jobs', data),

  decide: (
    id: string,
    data: {
      decision: string
      comment?: string
      payload?: Record<string, unknown>
      actorUserId?: string
      actorRole?: string
    }
  ) => monitorApi.post<{ ok: boolean; data?: { task?: TaskInstance } }>(`/jobs/${id}/decide`, data),

  claim: (id: string, _userId: string) => monitorApi.post<{ ok: boolean; data?: { task?: TaskInstance } }>(`/jobs/${id}/claim`, {}),

  cancel: (id: string) => monitorApi.post<{ ok: boolean; data?: { task?: TaskInstance } }>(`/jobs/${id}/cancel`),
}

export interface RuleSpec {
  id: string
  key: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  name: string
  description: string
  domain: string
  spec: Record<string, unknown>
  created_by: string
  created_at: string
  updated_at: string
}

export const ruleSpecsApi = {
  list: (params?: { status?: string; domain?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<RuleSpec>>('/rule-specs', { params }),

  get: (id: string) => api.get<RuleSpec>(`/rule-specs/${id}`),

  create: (data: { key: string; spec: Record<string, unknown>; domain?: string; createdBy?: string }) =>
    api.post<RuleSpec>('/rule-specs', data),

  update: (id: string, data: { spec: Record<string, unknown> }) =>
    api.put<RuleSpec>(`/rule-specs/${id}`, data),

  publish: (id: string) => api.post<{ message: string; ruleSpec: RuleSpec }>(`/rule-specs/${id}/publish`),

  archive: (id: string) => api.post<{ message: string; ruleSpec: RuleSpec }>(`/rule-specs/${id}/archive`),

  clone: (id: string) => api.post<{ message: string; ruleSpec: RuleSpec }>(`/rule-specs/${id}/clone`),

  revertToDraft: (id: string) => api.post<{ message: string; ruleSpec: RuleSpec }>(`/rule-specs/${id}/revert-to-draft`),

  delete: (id: string) => api.delete<{ message: string }>(`/rule-specs/${id}`),
}

export interface FormSpecField {
  id: string
  type: string
  label: string
  description?: string
  required?: boolean
  readonly?: boolean
  disabled?: boolean
  hidden?: boolean
  defaultValue?: unknown
  options?: Array<string | { value: string; label: string; disabled?: boolean; group?: string }>
  /** API-driven options (gateway). When set, options load from endpoint. */
  dataSource?: {
    endpoint: string
    method?: 'GET' | 'POST'
    params?: Record<string, unknown>
    valueKey?: string
    labelKey?: string
    responsePath?: string
  }
  /** Where initial value comes from: context (key from host) or api (one-time fetch). */
  defaultValueSource?:
    | { type: 'context'; key: string }
    | { type: 'api'; endpoint: string; method?: 'GET' | 'POST'; params?: Record<string, unknown>; responsePath?: string }
  validation?: {
    rules?: Array<{
      type: string
      value?: unknown
      message?: string
      applyWhen?: Record<string, unknown>
    }>
    min?: number
    max?: number
    pattern?: string
    message?: string
  }
  placeholder?: string
  helperText?: string
  inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'url' | 'decimal' | 'search' | 'none'
  maxLength?: number
  minLength?: number
  dir?: 'ltr' | 'rtl' | 'auto'
  layout?: 'horizontal' | 'vertical'
  width?: 'full' | 'half' | 'third' | 'quarter' | 'auto'
  min?: number | string
  max?: number | string
  step?: number
  rows?: number
  maxRows?: number
  multiple?: boolean
  searchable?: boolean
  clearable?: boolean
  prefix?: string
  suffix?: string
  autoComplete?: string
  autoFocus?: boolean
  dependencies?: Array<{
    when: Record<string, unknown>
    then: Record<string, unknown>
    else?: Record<string, unknown>
    priority?: number
  }>
  validateWhen?: Record<string, unknown>
  variant?: 'standard' | 'outlined' | 'filled'
  size?: 'small' | 'medium'
  color?: 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'
  meta?: Record<string, unknown>
  format?: 'number' | 'currency' | 'percent' | 'date' | 'datetime' | 'phone'
  /** حداکثر تعداد فایل؛ در سرور با fileConstraints.maxFiles یکی می‌شود */
  maxFiles?: number
  /** قرارداد صریح برای runtime؛ اگر نباشد از maxSize (MB) و multiple استفاده می‌شود */
  fileConstraints?: {
    maxBytes?: number
    maxFiles?: number
    accept?: string[]
  }
}

export interface FormSpecSection {
  id: string
  title: string
  subtitle?: string
  description?: string
  type?: string
  fields: FormSpecField[]
  showWhen?: Record<string, unknown>
  collapsible?: boolean
  defaultCollapsed?: boolean
  columns?: 1 | 2 | 3 | 4
}

export interface FormSpec {
  id: string
  key: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  name: string
  description: string
  spec: {
    key?: string
    name?: string
    description?: string
    sections: FormSpecSection[]
    decisions?: string[]
    settings?: {
      validateOnChange?: boolean
      validateOnBlur?: boolean
      showRequiredIndicator?: boolean
      requiredIndicator?: string
      dir?: 'ltr' | 'rtl'
      size?: 'small' | 'medium'
    }
    /** قراردادهای اختصاصی؛ مثلاً shahedScoring — نگاه کنید به docs/forms/form-spec-extensions-contract.md */
    extensions?: Record<string, unknown>
  }
  created_by: string
  created_at: string
  updated_at: string
}

export const formSpecsApi = {
  list: (params?: { status?: string; domain?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<FormSpec>>('/form-specs', { params }),

  get: (id: string) => api.get<FormSpec>(`/form-specs/${id}`),

  getDomains: () => api.get<{ domains: string[] }>('/form-specs/domains'),

  getByKey: (key: string, version?: number) =>
    api.get<FormSpec>(`/form-specs/by-key/${key}`, { params: { version } }),

  getVersionsByKey: (key: string, status?: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED') =>
    api.get<FormSpec[]>(`/form-specs/versions/${key}`, { params: { status } }),

  create: (data: { key: string; spec: Record<string, unknown>; domain?: string; createdBy?: string }) =>
    api.post<FormSpec>('/form-specs', data),

  update: (id: string, data: { spec: Record<string, unknown> }) =>
    api.put<FormSpec>(`/form-specs/${id}`, data),

  forceUpdate: (id: string, data: { spec: Record<string, unknown> }) =>
    api.put<FormSpec>(`/form-specs/${id}/force-update`, data),

  publish: (id: string) => api.post<FormSpec>(`/form-specs/${id}/publish`),

  archive: (id: string) => api.post<FormSpec>(`/form-specs/${id}/archive`),

  clone: (id: string) => api.post<FormSpec>(`/form-specs/${id}/clone`),

  revertToDraft: (id: string) => api.post<FormSpec>(`/form-specs/${id}/revert-to-draft`),

  delete: (id: string) => api.delete<{ message: string }>(`/form-specs/${id}`),
}

export interface TaskSpec {
  id: string
  key: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  name: string
  description: string
  domain: string
  task_type: string
  spec: {
    assignedRole?: string
    formKey?: string
    ruleKeys?: string[]
    conditions?: Array<{ when: string; then: string }>
    branches?: string[]
    query?: string
    computation?: string
    message?: string
    [key: string]: unknown
  }
  created_by: string
  created_at: string
  updated_at: string
}

export const taskSpecsApi = {
  list: (params?: { status?: string; task_type?: string; domain?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<TaskSpec>>('/task-specs', { params }),

  get: (id: string) => api.get<TaskSpec>(`/task-specs/${id}`),

  getByKey: (key: string) => api.get<TaskSpec>(`/task-specs/by-key/${key}`),

  create: (data: { key: string; name?: string; description?: string; task_type: string; domain?: string; spec?: Record<string, unknown> }) =>
    api.post<TaskSpec>('/task-specs', data),

  update: (id: string, data: { name?: string; description?: string; task_type?: string; spec?: Record<string, unknown> }) =>
    api.put<TaskSpec>(`/task-specs/${id}`, data),

  publish: (id: string) => api.post<TaskSpec>(`/task-specs/${id}/publish`),

  archive: (id: string) => api.post<TaskSpec>(`/task-specs/${id}/archive`),

  clone: (id: string) => api.post<TaskSpec>(`/task-specs/${id}/clone`),

  revertToDraft: (id: string) => api.post<TaskSpec>(`/task-specs/${id}/revert-to-draft`),

  delete: (id: string) => api.delete<{ message: string }>(`/task-specs/${id}`),
}

export const statsApi = {
  get: () => api.get<DashboardStats>('/stats'),
}

export const domainsApi = {
  list: (params?: { active?: boolean }) => api.get<{ items: Domain[] }>('/domains', { params }),
  
  get: (id: string) => api.get<Domain>(`/domains/${id}`),

  create: (data: { id: string; name: string; description?: string; basename: string; config?: Record<string, unknown> }) =>
    api.post<Domain>('/domains', data),

  update: (id: string, data: { name?: string; description?: string; basename?: string; config?: Record<string, unknown>; isActive?: boolean }) =>
    api.put<Domain>(`/domains/${id}`, data),

  delete: (id: string) => api.delete<{ message: string }>(`/domains/${id}`),
}

export const workspacesApi = {
  list: () => api.get<{ items: Workspace[] }>('/workspaces'),
  create: (data: { key: string; name: string; description?: string }) => api.post<Workspace>('/workspaces', data),
}

export default api
