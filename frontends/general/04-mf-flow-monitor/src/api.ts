import axios from 'axios'

const FLOW_ADMIN_API_BASE = '/api/v1/flow-admin'
const FLOW_MONITOR_API_BASE = '/api/v1/flow-monitor'

const adminApi = axios.create({
  baseURL: FLOW_ADMIN_API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

const monitorApi = axios.create({
  baseURL: FLOW_MONITOR_API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

monitorApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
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
  flow_name?: string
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

export interface Domain {
  id: string
  name: string
  description: string | null
  basename: string
  config: Record<string, unknown>
  isActive: boolean
  createdAt: string
  updatedAt: string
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
  dataSource?: {
    endpoint: string
    method?: 'GET' | 'POST'
    params?: Record<string, unknown>
    valueKey?: string
    labelKey?: string
    responsePath?: string
  }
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
  maxFiles?: number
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
    extensions?: Record<string, unknown>
  }
  created_by: string
  created_at: string
  updated_at: string
}

export interface FlowMonitorDashboardData {
  kpis: {
    totalInstances: number
    totalJobs: number
    activeInstances: number
    openJobs: number
    domainsCount: number
    flowsCount: number
  }
  instancesByStatus: Array<{ status: string; total: number }>
  jobsByStatus: Array<{ status: string; total: number }>
  jobsByRole: Array<{ assignedRole: string; total: number }>
  byDomain: Array<{ domain: string; instancesCount: number; openJobsCount: number }>
  byFlow: Array<{ flowKey: string; flowName?: string | null; instancesCount: number; openJobsCount: number }>
  recentInstances: Array<{
    id: string
    flow_key: string
    flow_name?: string | null
    status: string
    current_node: string
    subject_type: string
    subject_id: string
    updated_at: string
  }>
}

export const flowSpecsApi = {
  list: (params?: { status?: string; domain?: string; page?: number; limit?: number }) =>
    adminApi.get<PaginatedResponse<FlowSpec>>('/flow-specs', { params }),
  get: (id: string) => adminApi.get<FlowSpec>(`/flow-specs/${id}`),
}

export const domainsApi = {
  list: (params?: { active?: boolean }) => adminApi.get<{ items: Domain[] }>('/domains', { params }),
  get: (id: string) => adminApi.get<Domain>(`/domains/${id}`),
}

export const formSpecsApi = {
  getByKey: (key: string, version?: number) => adminApi.get<FormSpec>(`/form-specs/by-key/${key}`, { params: { version } }),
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

  claim: (id: string, _userId: string) => monitorApi.post<{ ok: boolean; data?: { task?: TaskInstance } }>(`/jobs/${id}/claim`, {}),

  cancel: (id: string) => monitorApi.post<{ ok: boolean; data?: { task?: TaskInstance } }>(`/jobs/${id}/cancel`),
}

export const monitorDashboardApi = {
  get: async () => {
    const response = await monitorApi.get<{ ok: boolean; data: FlowMonitorDashboardData }>('/dashboard')
    return { data: response.data.data }
  },
}

export type InstanceRow = FlowInstance
export type TaskRow = TaskInstance
export type HistoryRow = StateHistory
export type Pagination = PaginatedResponse<unknown>['pagination']
export type InstancesList = PaginatedResponse<FlowInstance>
export type JobsList = PaginatedResponse<TaskInstance>

export async function listInstances(params: Record<string, unknown>): Promise<InstancesList> {
  const res = await instancesApi.list(params)
  return res.data
}

export async function getInstance(id: string): Promise<FlowInstance & { tasks: TaskInstance[]; history: StateHistory[] }> {
  const res = await instancesApi.get(id)
  return res.data as FlowInstance & { tasks: TaskInstance[]; history: StateHistory[] }
}

export async function cancelInstance(id: string): Promise<void> {
  await instancesApi.cancel(id, {})
}

export async function listJobs(params: Record<string, unknown>): Promise<JobsList> {
  const res = await tasksApi.list(params)
  return res.data
}

export async function getJob(id: string): Promise<TaskInstance> {
  const res = await tasksApi.get(id)
  return res.data
}

export async function claimJob(id: string): Promise<void> {
  await tasksApi.claim(id, '')
}

export async function cancelJob(id: string): Promise<void> {
  await tasksApi.cancel(id)
}
