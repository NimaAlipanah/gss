/**
 * شکل یکسان spec فلو قبل از persist (DB):
 * sanitize فرم‌ها → materialize ارجاع تسک/قانون → حذف کلیدهایی که بدنه جایگزین شده → canonicalize
 */

import type { RuleSpecRepository } from '../../repositories/RuleSpec.repository.js';
import type { TaskSpecRepository } from '../../repositories/TaskSpec.repository.js';
import { materializeFlowSpecRefs } from './materializeFlowSpecRefs.js';
import { canonicalizeFlowSpec } from './canonicalizeFlowSpec.js';
import { sanitizeTaskFormNodesInSpec } from './sanitizeFlowSpecForStorage.js';

type UnknownRecord = Record<string, unknown>;

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
}

function collectTaskKeysFromSpec(spec: UnknownRecord): Set<string> {
  const out = new Set<string>();
  const nodes = toRecord(spec.nodes);
  for (const raw of Object.values(nodes)) {
    const tk = String(toRecord(raw).taskKey ?? '').trim();
    if (tk) out.add(tk);
  }
  return out;
}

async function resolvePublishedTaskKeysInSpec(
  spec: UnknownRecord,
  taskSpecRepository: TaskSpecRepository,
): Promise<Set<string>> {
  const keys = collectTaskKeysFromSpec(spec);
  const published = new Set<string>();
  for (const k of keys) {
    const row = await taskSpecRepository.findLatestPublished(k);
    if (row) published.add(k);
  }
  return published;
}

function stripReferenceKeysAfterMaterialize(
  specBeforeMaterialize: UnknownRecord,
  specAfterMaterialize: UnknownRecord,
  publishedTaskKeys: Set<string>,
): UnknownRecord {
  const spec = structuredClone(specAfterMaterialize);
  const bNodes = toRecord(specBeforeMaterialize.nodes);
  const aNodes = toRecord(spec.nodes);
  const out: UnknownRecord = { ...aNodes };

  for (const [id, aRaw] of Object.entries(aNodes)) {
    const b = toRecord(bNodes[id]);
    const a = toRecord(aRaw);
    const tk = String(b.taskKey ?? '').trim();
    if (tk && publishedTaskKeys.has(tk) && 'taskKey' in a) {
      if (JSON.stringify(b) !== JSON.stringify(a)) {
        const { taskKey: _t, ...rest } = a;
        out[id] = rest;
      }
    }

    if (String(a.type ?? '') === 'task.rules') {
      const bCfg = toRecord(b.config);
      const aCfg = toRecord(a.config);
      const hadKeys = Array.isArray(bCfg.ruleKeys) && bCfg.ruleKeys.length > 0;
      const rules = aCfg.rules;
      if (hadKeys && Array.isArray(rules) && rules.length > 0 && 'ruleKeys' in aCfg) {
        const { ruleKeys: _r, ...cfgRest } = aCfg;
        out[id] = { ...a, config: cfgRest };
      }
    }
  }

  return { ...spec, nodes: out };
}

export interface FlowSpecPersistenceDeps {
  ruleSpecRepository: RuleSpecRepository;
  taskSpecRepository: TaskSpecRepository;
}

export async function normalizeFlowSpecForPersistence(
  specInput: UnknownRecord,
  deps: FlowSpecPersistenceDeps,
): Promise<UnknownRecord> {
  const s1 = sanitizeTaskFormNodesInSpec(specInput);
  const publishedTaskKeys = await resolvePublishedTaskKeysInSpec(s1, deps.taskSpecRepository);
  const s2 = await materializeFlowSpecRefs(s1, {
    ruleSpecRepository: deps.ruleSpecRepository,
    taskSpecRepository: deps.taskSpecRepository,
  });
  const s3 = stripReferenceKeysAfterMaterialize(s1, s2, publishedTaskKeys);
  return canonicalizeFlowSpec(s3);
}
