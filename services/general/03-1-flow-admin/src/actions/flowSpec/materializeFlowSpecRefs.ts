import type { RuleSpecRepository } from '../../repositories/RuleSpec.repository.js';
import type { TaskSpecRepository } from '../../repositories/TaskSpec.repository.js';
import { canonicalizeFlowSpec } from './canonicalizeFlowSpec.js';

type UnknownRecord = Record<string, unknown>;

export interface InlineRuleSpec {
  key?: string;
  version?: number;
  name?: string | null;
  description?: string | null;
  spec: UnknownRecord;
}

interface MaterializeOptions {
  ruleSpecRepository: RuleSpecRepository;
  taskSpecRepository: TaskSpecRepository;
}

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' ? (value as UnknownRecord) : {};
}

function normalizeRuleKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);
}

function normalizeInlineRules(raw: unknown): InlineRuleSpec[] {
  if (!Array.isArray(raw)) return [];
  const out: InlineRuleSpec[] = [];
  for (const row of raw) {
    const r = toRecord(row);
    const specRaw = r.spec;
    if (!specRaw || typeof specRaw !== 'object' || Array.isArray(specRaw)) continue;
    out.push({
      key: typeof r.key === 'string' ? r.key : undefined,
      version: typeof r.version === 'number' ? r.version : undefined,
      name: typeof r.name === 'string' || r.name === null ? (r.name as string | null) : undefined,
      description:
        typeof r.description === 'string' || r.description === null
          ? (r.description as string | null)
          : undefined,
      spec: specRaw as UnknownRecord,
    });
  }
  return out;
}

export async function materializeFlowSpecRefs(
  specInput: UnknownRecord,
  options: MaterializeOptions
): Promise<UnknownRecord> {
  const spec = structuredClone(specInput);
  const sourceNodes = toRecord(spec.nodes);
  const nextNodes: UnknownRecord = { ...sourceNodes };

  // 1) نرمال‌سازی ارجاع قدیمی taskKey: اگر task spec منتشرشده وجود داشت،
  // config نود با spec تسک ادغام می‌شود (نود override دارد).
  const uniqueTaskKeys = new Set<string>();
  for (const node of Object.values(sourceNodes)) {
    const n = toRecord(node);
    const tk = String(n.taskKey ?? '').trim();
    if (tk) uniqueTaskKeys.add(tk);
  }
  const publishedTaskByKey = new Map<string, UnknownRecord>();
  await Promise.all(
    Array.from(uniqueTaskKeys).map(async (taskKey) => {
      const row = await options.taskSpecRepository.findLatestPublished(taskKey);
      if (!row) return;
      publishedTaskByKey.set(taskKey, {
        key: row.key,
        version: row.version,
        taskType: row.taskType,
        name: row.name,
        description: row.description,
        spec: toRecord(row.spec),
      });
    })
  );
  for (const [nodeId, nodeValue] of Object.entries(sourceNodes)) {
    const node = toRecord(nodeValue);
    const taskKey = String(node.taskKey ?? '').trim();
    if (!taskKey) continue;
    const task = publishedTaskByKey.get(taskKey);
    if (!task) continue;

    const taskSpec = toRecord(task.spec);
    const nodeConfig = toRecord(node.config);
    const nodeType = String(node.type ?? '');
    const taskType = String(task.taskType ?? '');
    const resolvedType = nodeType || taskType;

    nextNodes[nodeId] = {
      ...node,
      type: resolvedType || nodeType,
      name: (typeof node.name === 'string' && node.name.trim()) ? node.name : task.name,
      description:
        (typeof node.description === 'string' && node.description.trim()) ? node.description : task.description,
      config: {
        ...taskSpec,
        ...nodeConfig,
      },
    };
  }

  // 2) تبدیل ruleKeys به inline rules برای task.rules (همراه با حفظ ruleKeys)
  const nodes = toRecord(nextNodes);

  const uniqueRuleKeys = new Set<string>();
  for (const node of Object.values(nodes)) {
    const n = toRecord(node);
    if (n.type !== 'task.rules') continue;
    const cfg = toRecord(n.config);
    for (const k of normalizeRuleKeys(cfg.ruleKeys)) uniqueRuleKeys.add(k);
  }

  const publishedByKey = new Map<string, InlineRuleSpec>();
  await Promise.all(
    Array.from(uniqueRuleKeys).map(async (ruleKey) => {
      const row = await options.ruleSpecRepository.findLatestPublished(ruleKey);
      if (!row) return;
      publishedByKey.set(ruleKey, {
        key: row.key,
        version: row.version,
        name: row.name,
        description: row.description,
        spec: toRecord(row.spec),
      });
    })
  );

  for (const [nodeId, nodeValue] of Object.entries(nodes)) {
    const node = toRecord(nodeValue);
    if (node.type !== 'task.rules') continue;

    const config = toRecord(node.config);
    const inlineExisting = normalizeInlineRules(config.rules);
    const byKey = new Map<string, InlineRuleSpec>();

    for (const inlineRule of inlineExisting) {
      if (inlineRule.key) byKey.set(inlineRule.key, inlineRule);
    }
    for (const k of normalizeRuleKeys(config.ruleKeys)) {
      const published = publishedByKey.get(k);
      if (published) byKey.set(k, published);
    }

    const mergedInlineRules: InlineRuleSpec[] = [
      ...inlineExisting.filter((r) => !r.key),
      ...Array.from(byKey.values()),
    ];

    nextNodes[nodeId] = {
      ...node,
      config: {
        ...config,
        rules: mergedInlineRules,
      },
    };
  }

  return canonicalizeFlowSpec({
    ...spec,
    nodes: nextNodes,
  });
}

