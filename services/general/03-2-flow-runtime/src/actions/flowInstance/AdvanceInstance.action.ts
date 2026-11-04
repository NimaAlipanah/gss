/**
 * پیشروی نمونه فلو (advance) — سازگار با API قدیمی flow-orchestrator.
 * پشتیبانی از نود task.query، branches، state-based و نوشتن state_history برای سازگاری.
 */

import { flowSpecRepository, flowInstanceRepository, flowInstanceHistoryRepository, taskInstanceRepository, ruleSpecRepository } from '../../repositories/index.js';
import { runQueryTaskFromNodeConfig } from '../../utils/runQueryTaskFromNodeConfig.js';
import { runRulesFromNodeConfig, type InlineRuleConfig } from '../../utils/runRulesFromNodeConfig.js';
import { runSendTaskFromNodeConfig } from '../../utils/runSendTaskFromNodeConfig.js';
import { query } from '../../db/index.js';
import { evaluateRouterCondition } from '../../utils/routerEvaluation.js';
import { ensureOpenFormTask } from '../../utils/ensureOpenFormTask.js';

const SEND_BASE_URL = process.env.FLOW_RUNTIME_SEND_BASE_URL || process.env.GATEWAY_URL || '';

export interface AdvanceInstanceInput {
  instanceId: string;
  expectedWorkspaceId: string;
  action?: string;
  payload?: Record<string, unknown>;
  comment?: string;
  actorUserId?: string;
  actorRole?: string;
}

export interface AdvanceInstanceResult {
  success: boolean;
  error?: string;
  code?: string;
  instance?: Record<string, unknown>;
  previousNode?: string;
  newNode?: string;
}

interface FlowSpecRow {
  spec: {
    nodes?: Record<string, {
      type?: string;
      next?: string;
      formKey?: string;
      assignedRole?: string;
      config?: Record<string, unknown> & { formKey?: string; assignedRole?: string };
      branches?: Array<{ decision?: string; target: string }>;
      /** task.router: conditions array and default next */
      conditions?: Array<{ condition?: string; next?: string }>;
      default?: string;
    }>;
    states?: Record<string, { allowedTransitions: Array<{ action: string; to: string }> }>;
    terminalStates?: string[];
    endNodes?: string[];
  };
}

/** محاسبهٔ نتیجهٔ جمع‌بندی موازی از context.parallelReviews */
function computeAggregateResultFromContext(ctx: Record<string, unknown>): string {
  const reviews = (ctx.parallelReviews || {}) as Record<string, { status?: string }>;
  const statuses = Object.values(reviews).map((r) => r?.status || 'PENDING');
  const anyRejected = statuses.some((s) => s === 'REJECTED');
  const anyReturned = statuses.some((s) => s === 'RETURN' || s === 'RETURNED' || s === 'RETURN_FOR_CORRECTION');
  const allApproved = statuses.length > 0 && statuses.every((s) => s === 'APPROVED');
  if (anyRejected) return 'ANY_REJECTED';
  if (anyReturned) return 'ANY_RETURNED';
  if (allApproved) return 'ALL_APPROVED';
  return 'PENDING';
}

export async function advanceInstance(input: AdvanceInstanceInput): Promise<AdvanceInstanceResult> {
  const { instanceId, expectedWorkspaceId, action, payload = {}, comment, actorUserId, actorRole } = input;

  const instance = await flowInstanceRepository.findById(instanceId);
  if (!instance) {
    return { success: false, error: 'نمونه یافت نشد', code: 'NOT_FOUND' };
  }
  if (instance.workspaceId !== expectedWorkspaceId) {
    return { success: false, error: 'نمونه یافت نشد', code: 'NOT_FOUND' };
  }
  if (instance.status !== 'ACTIVE') {
    return { success: false, error: 'نمونه فعال نیست', code: 'NOT_ACTIVE' };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return { success: false, error: 'فلو یافت نشد', code: 'FLOW_NOT_FOUND' };
  }

  const spec = flowSpec.spec as FlowSpecRow['spec'];
  const currentNodeKey = instance.currentNode;
  let newNode: string;
  let isTerminal = false;
  let queryOutputContext: Record<string, unknown> | null = null;

  if (spec.nodes) {
    const currentNode = spec.nodes[currentNodeKey];
    if (!currentNode) {
      return { success: false, error: 'نود فعلی نامعتبر است', code: 'INVALID_NODE' };
    }

    if (currentNode.type === 'task.query') {
      const config = (currentNode.config || {}) as Record<string, unknown>;
      const ctx = (instance.runtimeContext as Record<string, unknown>) || {};
      const result = await runQueryTaskFromNodeConfig({
        config,
        context: ctx,
        userRole: actorRole,
      });
      queryOutputContext = result.outputVars;
      if (!result.valid) {
        return {
          success: false,
          error: config.queryType === 'period_check' ? 'دوره پر کردن فرم فعال نیست' : 'دسترسی مجاز نیست',
          code: 'QUERY_TASK_INVALID',
        };
      }
      newNode = currentNode.next!;
      if (!newNode) {
        return { success: false, error: 'نود بعدی تعریف نشده است', code: 'NO_NEXT' };
      }
    } else if (currentNode.type === 'task.compute') {
      const config = (currentNode.config || {}) as Record<string, unknown>;
      const ctx = (instance.runtimeContext as Record<string, unknown>) || {};
      if (config.computeType === 'aggregate_parallel') {
        const aggregateResult = computeAggregateResultFromContext(ctx);
        queryOutputContext = { aggregate_result: aggregateResult };
      }
      newNode = currentNode.next!;
      if (!newNode) {
        return { success: false, error: 'نود بعدی تعریف نشده است', code: 'NO_NEXT' };
      }
    } else if (currentNode.type === 'task.router') {
      const config = (currentNode.config || {}) as Record<string, unknown>;
      const ctx = (instance.runtimeContext as Record<string, unknown>) || {};
      const conditions = (config.conditions || currentNode.conditions) as Array<{ condition?: string; next?: string }> | undefined;
      const defaultNext = (config.default ?? (currentNode as { default?: string }).default) as string | undefined;
      let found: string | undefined;
      if (Array.isArray(conditions)) {
        for (const c of conditions) {
          if (c.condition && evaluateRouterCondition(c.condition, ctx)) {
            found = c.next;
            break;
          }
        }
      }
      newNode = found ?? defaultNext ?? '';
      if (!newNode) {
        return { success: false, error: 'مسیر بعدی از روی شرایط تعیین نشد', code: 'ROUTER_NO_MATCH' };
      }
    } else if (currentNode.type === 'task.rules') {
      const config = (currentNode.config || {}) as Record<string, unknown>;
      const ctx = (instance.runtimeContext as Record<string, unknown>) || {};
      const ruleKeys = (config.ruleKeys || []) as string[];
      const inlineRules = Array.isArray(config.rules) ? (config.rules as InlineRuleConfig[]) : [];
      const result = await runRulesFromNodeConfig({
        workspaceId: instance.workspaceId,
        ruleKeys,
        inlineRules,
        context: ctx,
        ruleSpecRepository,
      });
      if (!result.valid) {
        return {
          success: false,
          error: result.error ?? 'اعتبارسنجی قوانین برقرار نشد',
          code: 'RULES_VALIDATION_FAILED',
        };
      }
      queryOutputContext = result.outputVars ?? { rulesValid: true };
      newNode = currentNode.next!;
      if (!newNode) {
        return { success: false, error: 'نود بعدی تعریف نشده است', code: 'NO_NEXT' };
      }
    } else if (currentNode.type === 'task.send') {
      const config = (currentNode.config || {}) as Record<string, unknown>;
      const ctx = (instance.runtimeContext as Record<string, unknown>) || {};
      const result = await runSendTaskFromNodeConfig({
        config,
        context: ctx,
        subjectId: instance.subjectId ?? undefined,
        baseUrl: SEND_BASE_URL || undefined,
      });
      if (!result.success) {
        return {
          success: false,
          error: result.error ?? 'فراخوانی ارسال ناموفق بود',
          code: result.code ?? 'SEND_FAILED',
        };
      }
      queryOutputContext = result.outputVars ?? { lastSent: { at: new Date().toISOString() } };
      newNode = currentNode.next!;
      if (!newNode) {
        return { success: false, error: 'نود بعدی تعریف نشده است', code: 'NO_NEXT' };
      }
    } else if (currentNode.branches && action) {
      const branch = currentNode.branches.find((b) => b.decision === action);
      if (branch) {
        newNode = branch.target;
      } else {
        return { success: false, error: `شاخه ${action} در نود ${currentNodeKey} یافت نشد`, code: 'BRANCH_NOT_FOUND' };
      }
    } else if (currentNode.next) {
      newNode = currentNode.next;
    } else {
      return { success: false, error: 'نود بعدی تعریف نشده است', code: 'NO_NEXT' };
    }

    const nextNodeDef = spec.nodes[newNode];
    isTerminal = nextNodeDef?.type === 'task.end' || (spec.endNodes || []).includes(newNode);
  } else if (spec.states) {
    const currentStateSpec = spec.states[currentNodeKey];
    if (!currentStateSpec) {
      return { success: false, error: 'وضعیت فعلی نامعتبر است', code: 'INVALID_STATE' };
    }
    const transition = currentStateSpec.allowedTransitions?.find((t) => t.action === action);
    if (!transition) {
      return { success: false, error: `انتقال ${action} از وضعیت ${currentNodeKey} مجاز نیست`, code: 'TRANSITION_NOT_ALLOWED' };
    }
    newNode = transition.to;
    isTerminal = (spec.terminalStates || []).includes(newNode);
  } else {
    return { success: false, error: 'ساختار فلو نامعتبر است', code: 'INVALID_SPEC' };
  }

  const contextUpdate = queryOutputContext != null ? queryOutputContext : payload;
  const mergedContext = {
    ...(instance.runtimeContext as Record<string, unknown>),
    ...contextUpdate,
  };

  await flowInstanceRepository.updateCurrentNode(instanceId, newNode, mergedContext);
  if (isTerminal) {
    await flowInstanceRepository.updateStatus(instanceId, 'COMPLETED');
  }

  await taskInstanceRepository.markDoneByInstanceAndNode(instanceId, currentNodeKey);

  // وقتی advance روی یک نود فرم فرود می‌آید (مثلاً پس از task.send → task.form)،
  // یک تسک باز برای نقش مربوطه می‌سازیم — متقارن با StartFlow/SubmitForm تا کارتابل نقش‌محور کار کند.
  if (!isTerminal && spec.nodes) {
    await ensureOpenFormTask(instanceId, newNode, spec.nodes[newNode]);
  }

  await flowInstanceHistoryRepository.create({
    instanceId,
    fromNode: currentNodeKey,
    toNode: newNode,
    action: action || 'advance',
    actorId: actorUserId || 'system',
    actorRole: actorRole || 'system',
    data: { comment, payload },
  });

  try {
    await query(
      `INSERT INTO state_history (instance_id, from_node, to_node, action, actor_user_id, actor_role, meta)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [instanceId, currentNodeKey, newNode, action || 'advance', actorUserId || 'system', actorRole || 'system', JSON.stringify({ comment, payload })]
    );
  } catch {
    // state_history ممکن است در برخی محیط‌ها نباشد؛ نادیده می‌گیریم
  }

  const updated = await flowInstanceRepository.findById(instanceId);
  const instancePlain = updated ? (typeof (updated as any).get === 'function' ? (updated as any).get({ plain: true }) : updated) : undefined;
  return {
    success: true,
    instance: instancePlain as Record<string, unknown> | undefined,
    previousNode: currentNodeKey,
    newNode,
  };
}
