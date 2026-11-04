/**
 * اجرای تسک قوانین (task.rules) از روی config نود فلو.
 * ruleKeys را از config می‌گیرد، آخرین نسخهٔ منتشرشدهٔ هر قانون را بارگذاری می‌کند،
 * هر شرط را روی context (معمولاً formData.formAnswers یا formData) ارزیابی می‌کند.
 */

import type { RuleSpecRepository } from '../repositories/RuleSpec.repository.js';
import { evaluateRuleExpression } from './evaluateRuleExpression.js';

export interface RuleConditionSpec {
  id?: string;
  expression: string;
  errorMessage: string;
  severity?: string;
}

export interface RuleSpecSpec {
  conditions?: RuleConditionSpec[];
  [key: string]: unknown;
}

export interface InlineRuleConfig {
  key?: string;
  version?: number;
  name?: string | null;
  description?: string | null;
  spec: RuleSpecSpec;
}

export interface RunRulesFromNodeConfigInput {
  workspaceId: string;
  /** آرایهٔ کلیدهای قوانین (از config.ruleKeys نود) */
  ruleKeys: string[];
  /** قواعد inline داخل خود flow spec (config.rules) */
  inlineRules?: InlineRuleConfig[];
  /** context نمونه فلو؛ دادهٔ ارزیابی از formData.formAnswers یا formData گرفته می‌شود */
  context: Record<string, unknown>;
  ruleSpecRepository: RuleSpecRepository;
}

export interface RunRulesFromNodeConfigResult {
  valid: boolean;
  error?: string;
  outputVars?: Record<string, unknown>;
}

/**
 * قوانین را با کلیدهای داده‌شده بارگذاری و ارزیابی می‌کند.
 * در اولین شرطی که برقرار نباشد، خطا با همان errorMessage برمی‌گردد.
 */
export async function runRulesFromNodeConfig(
  input: RunRulesFromNodeConfigInput
): Promise<RunRulesFromNodeConfigResult> {
  const { workspaceId, ruleKeys, inlineRules = [], context, ruleSpecRepository } = input;
  const keys = Array.isArray(ruleKeys)
    ? ruleKeys.map((k) => String(k ?? '').trim()).filter(Boolean)
    : [];
  const inline = Array.isArray(inlineRules) ? inlineRules : [];

  if (keys.length === 0 && inline.length === 0) {
    return { valid: true, outputVars: { rulesValid: true } };
  }

  const data =
    (context.formData as Record<string, unknown>)?.formAnswers ??
    (context.formData as Record<string, unknown>) ??
    context;
  const dataRecord = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;

  const inlineByKey = new Map<string, RuleSpecSpec>();
  for (const item of inline) {
    const k = String(item?.key ?? '').trim();
    if (!k) continue;
    if (item?.spec && typeof item.spec === 'object') {
      inlineByKey.set(k, item.spec);
    }
  }

  const standaloneInlineSpecs = inline
    .filter((r) => !String(r?.key ?? '').trim())
    .map((r) => r.spec)
    .filter((s): s is RuleSpecSpec => Boolean(s && typeof s === 'object'));

  const resolvedSpecs: RuleSpecSpec[] = [];
  for (const k of keys) {
    const inlineSpec = inlineByKey.get(k);
    if (inlineSpec) {
      resolvedSpecs.push(inlineSpec);
      continue;
    }
    const rule = await ruleSpecRepository.findLatestPublished(workspaceId, k);
    if (!rule || !rule.spec || typeof rule.spec !== 'object') {
      return { valid: false, error: `قانون با کلید "${k}" یافت نشد یا منتشر نشده است` };
    }
    resolvedSpecs.push((rule.spec || {}) as RuleSpecSpec);
  }

  // قواعد inline بدون key نیز باید اجرا شوند.
  resolvedSpecs.push(...standaloneInlineSpecs);

  for (const spec of resolvedSpecs) {
    const conditions = spec.conditions ?? [];
    for (const cond of conditions) {
      if (!cond.expression) continue;
      const pass = evaluateRuleExpression(cond.expression, dataRecord);
      if (!pass) {
        return {
          valid: false,
          error: cond.errorMessage || 'اعتبارسنجی برقرار نشد',
        };
      }
    }
  }

  return { valid: true, outputVars: { rulesValid: true } };
}
