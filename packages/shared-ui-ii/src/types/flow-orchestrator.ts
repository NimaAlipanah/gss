/**
 * Flow Orchestrator Types
 * Platform-level Workflow & Rules Management
 */

// ============================================================
// SPEC STATUS
// ============================================================

export type FlowSpecStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type InstanceStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELED';
export type TaskInstanceStatus = 'OPEN' | 'DONE' | 'CANCELED';
export type HookType = 'WEBHOOK' | 'INTERNAL';
export type HookExecutionStatus = 'PENDING' | 'OK' | 'FAILED';
export type OutboxEventStatus = 'PENDING' | 'SENT' | 'FAILED';

// ============================================================
// FLOW SPEC TYPES
// ============================================================

export interface FlowSpecSummary {
  id: string;
  key: string;
  version: number;
  status: FlowSpecStatus;
  name?: string;
  description?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FlowSpec extends FlowSpecSummary {
  spec: FlowSpecDefinition;
}

export interface FlowSpecDefinition {
  name: string;
  description?: string;
  initialState: string;
  terminalStates: string[];
  states: Record<string, StateDefinition>;
  parallelGroups?: Record<string, ParallelGroupDefinition>;
  hooks?: HookDefinition[];
  returnPolicy?: ReturnPolicy;
  escalationPolicy?: EscalationPolicy;
  slaPolicies?: Record<string, SLAPolicy>;
}

export interface StateDefinition {
  type?: 'initial' | 'standard' | 'terminal' | 'parallel_entry' | 'parallel_aggregation';
  description?: string;
  allowedRoles: string[];
  allowedTransitions: TransitionDefinition[];
  validationRules?: string[];
  taskConfig?: TaskConfig;
  onEnter?: string[];
  onExit?: string[];
}

export interface TransitionDefinition {
  to: string;
  action: string;
  guards?: string[];
  requiredFields?: string[];
  description?: string;
}

export interface ParallelGroupDefinition {
  branches: ParallelBranch[];
  aggregationPolicy: AggregationPolicy;
}

export interface ParallelBranch {
  taskKey: string;
  assignedRole: string;
  slaHours?: number;
}

export interface AggregationPolicy {
  type: 'all_approve' | 'any_approve' | 'majority' | 'custom';
  onReject: string;
  onReturn?: string;
  onAllApprove: string;
  customLogic?: string;
}

export interface HookDefinition {
  name: string;
  type: HookType;
  endpoint?: string;
  config?: Record<string, unknown>;
  retryPolicy?: RetryPolicy;
}

export interface TaskConfig {
  autoCreate: boolean;
  assignToRole: string;
  assignToUser?: string;
  slaHours?: number;
  allowedDecisions?: string[];
  reminderHours?: number;
}

export interface ReturnPolicy {
  maxAttempts?: number;
  maxDurationHours?: number;
  allowedRoles?: string[];
}

export interface EscalationPolicy {
  slaHours?: number;
  escalateTo?: string;
  notifyRoles?: string[];
  autoAction?: string;
}

export interface SLAPolicy {
  warningHours?: number;
  deadlineHours?: number;
  escalateTo?: string;
  autoAction?: string;
}

export interface RetryPolicy {
  maxRetries: number;
  backoffSeconds: number;
}

// ============================================================
// RULE SPEC TYPES
// ============================================================

export interface RuleSpecSummary {
  id: string;
  key: string;
  version: number;
  status: FlowSpecStatus;
  name?: string;
  description?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RuleSpec extends RuleSpecSummary {
  spec: RuleSpecDefinition;
}

export interface RuleSpecDefinition {
  name: string;
  description?: string;
  rules: RuleDefinition[];
}

export interface RuleDefinition {
  id: string;
  name: string;
  type: 'validation' | 'guard' | 'conditional' | 'composite';
  condition?: 'AND' | 'OR' | 'NOT';
  expression?: string;
  message?: string;
  params?: Record<string, unknown>;
  rules?: string[];
}

export interface RuleEvaluationContext {
  formData?: Record<string, unknown>;
  actor?: ActorInfo;
  instance?: Partial<FlowInstanceSummary>;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface RuleEvaluationResult {
  success: boolean;
  errors: RuleError[];
}

export interface RuleError {
  ruleId: string;
  ruleName: string;
  message: string;
  field?: string;
}

// ============================================================
// INSTANCE TYPES
// ============================================================

export interface FlowInstanceSummary {
  id: string;
  flowKey: string;
  flowVersion: number;
  subjectType: string;
  subjectId: string;
  currentState: string;
  status: InstanceStatus;
  orgId?: string;
  regionId?: string;
  districtId?: string;
  openTasks?: number;
  createdAt: string;
  updatedAt: string;
}

export interface FlowInstance extends FlowInstanceSummary {
  runtimeContext: Record<string, unknown>;
  tasks?: TaskInstance[];
  history?: StateHistoryEntry[];
}

export interface TaskInstance {
  id: string;
  instanceId: string;
  taskKey: string;
  stateKey: string;
  parallelGroupId?: string;
  assignedRole: string;
  assignedUserId?: string;
  status: TaskInstanceStatus;
  decision?: Record<string, unknown>;
  dueAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StateHistoryEntry {
  id: string;
  instanceId: string;
  fromState: string;
  toState: string;
  action?: string;
  actorUserId: string;
  actorRole: string;
  meta?: Record<string, unknown>;
  changedAt: string;
}

export interface HookExecution {
  id: string;
  instanceId: string;
  hookName: string;
  hookType: HookType;
  request?: Record<string, unknown>;
  response?: Record<string, unknown>;
  status: HookExecutionStatus;
  errorMessage?: string;
  executedAt: string;
}

export interface OutboxEvent {
  id: string;
  topic: string;
  payload: Record<string, unknown>;
  status: OutboxEventStatus;
  createdAt: string;
  sentAt?: string;
  retryCount?: number;
  lastError?: string;
}

// ============================================================
// ACTOR INFO
// ============================================================

export interface ActorInfo {
  userId: string;
  role: string;
  level?: number;
  scopes?: {
    orgId?: string;
    regionId?: string;
    districtId?: string;
    schoolId?: string;
    orgPath?: string;
  };
  permissions?: string[];
}

// ============================================================
// API DTOS
// ============================================================

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateFlowSpecDTO {
  key: string;
  spec: FlowSpecDefinition;
}

export interface UpdateFlowSpecDTO {
  spec: FlowSpecDefinition;
}

export interface CreateRuleSpecDTO {
  key: string;
  spec: RuleSpecDefinition;
}

export interface UpdateRuleSpecDTO {
  spec: RuleSpecDefinition;
}

export interface CreateInstanceDTO {
  flowKey: string;
  flowVersion?: number;
  subjectType: string;
  subjectId: string;
  orgId?: string;
  regionId?: string;
  districtId?: string;
  initialContext?: Record<string, unknown>;
}

export interface AdvanceInstanceDTO {
  action: string;
  payload?: Record<string, unknown>;
  comment?: string;
}

export interface TaskDecisionDTO {
  decision: string;
  comment?: string;
  payload?: Record<string, unknown>;
}

export interface EvaluateRulesDTO {
  ruleSpecId: string;
  context: RuleEvaluationContext;
}

// ============================================================
// PERMISSIONS
// ============================================================

export const WORKFLOW_PERMISSIONS = {
  READ: 'workflow.read',
  MANAGE: 'workflow.manage',
  SPEC_CREATE: 'workflow.spec.create',
  SPEC_PUBLISH: 'workflow.spec.publish',
  INSTANCE_READ: 'workflow.instance.read',
  INSTANCE_ADVANCE: 'workflow.instance.advance',
  TASK_TAKE: 'workflow.task.take',
  TASK_DECIDE: 'workflow.task.decide',
  ADMIN: 'workflow.admin',
} as const;

export type WorkflowPermission = (typeof WORKFLOW_PERMISSIONS)[keyof typeof WORKFLOW_PERMISSIONS];

// ============================================================
// UI HELPERS
// ============================================================

export const FLOW_SPEC_STATUS_LABELS: Record<FlowSpecStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PUBLISHED: 'منتشر شده',
  ARCHIVED: 'آرشیو شده',
};

export const INSTANCE_STATUS_LABELS: Record<InstanceStatus, string> = {
  ACTIVE: 'فعال',
  COMPLETED: 'تکمیل شده',
  CANCELED: 'لغو شده',
};

export const TASK_STATUS_LABELS: Record<TaskInstanceStatus, string> = {
  OPEN: 'باز',
  DONE: 'انجام شده',
  CANCELED: 'لغو شده',
};
