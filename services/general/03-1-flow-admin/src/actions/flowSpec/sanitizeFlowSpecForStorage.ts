/**
 * نرمال‌سازی ذخیرهٔ فلو در DB:
 * - نودهای task.form: فقط ارجاع با formKey (و formVersion در config در صورت نیاز)؛
 *   حذف بدنهٔ فرم (sections/settings/fields/...) از خود نود.
 */

type UnknownRecord = Record<string, unknown>;

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
}

const FORM_BODY_KEYS_CONFIG = new Set([
  'sections',
  'settings',
  'fields',
  'layout',
  'components',
  'presentation',
  'validation',
  'spec',
  'form',
]);

function pruneEmptyConfig(config: UnknownRecord): UnknownRecord | undefined {
  if (Object.keys(config).length === 0) return undefined;
  return config;
}

/**
 * روی هر نود task.form: حذف بدنهٔ فرم؛ نگه‌داشتن formKey در ریشه (یا از config بالا کشیدن).
 */
export function sanitizeTaskFormNodesInSpec(specInput: UnknownRecord): UnknownRecord {
  const spec = structuredClone(specInput);
  const nodes = toRecord(spec.nodes);
  const next: UnknownRecord = {};

  for (const [nodeId, raw] of Object.entries(nodes)) {
    const node = toRecord(raw);
    const type = String(node.type ?? '');
    if (type !== 'task.form') {
      next[nodeId] = raw;
      continue;
    }

    const formKeyRoot = typeof node.formKey === 'string' ? node.formKey.trim() : '';
    const cfg = toRecord(node.config);
    const formKeyCfg = typeof cfg.formKey === 'string' ? cfg.formKey.trim() : '';
    const formKey = formKeyRoot || formKeyCfg;
    const formVersionRaw = node.formVersion ?? cfg.formVersion ?? cfg.form_version;
    const formVersion = typeof formVersionRaw === 'number' ? formVersionRaw : undefined;

    const cleaned: UnknownRecord = {
      id: typeof node.id === 'string' && node.id.trim() ? node.id : nodeId,
      type: 'task.form',
    };

    if (typeof node.name === 'string') cleaned.name = node.name;
    if (typeof node.description === 'string') cleaned.description = node.description;
    if (formKey) cleaned.formKey = formKey;
    if (typeof node.formVersion === 'number') cleaned.formVersion = node.formVersion;
    if (typeof node.assignedRole === 'string') cleaned.assignedRole = node.assignedRole;
    if (typeof node.next === 'string') cleaned.next = node.next;
    if (Array.isArray(node.branches)) cleaned.branches = node.branches;
    if (typeof node.wizard_item === 'boolean') cleaned.wizard_item = node.wizard_item;
    if (typeof node.sort_order === 'number') cleaned.sort_order = node.sort_order;
    if (typeof node.end === 'boolean') cleaned.end = node.end;

    const newCfg: UnknownRecord = {};
    for (const [ck, cv] of Object.entries(cfg)) {
      if (ck === 'formKey' && formKey) continue;
      if (FORM_BODY_KEYS_CONFIG.has(ck)) continue;
      if (ck === 'formVersion' || ck === 'form_version') {
        if (typeof cv === 'number') newCfg.formVersion = cv;
        continue;
      }
      if (ck === 'wizard_item' && typeof cv === 'boolean') {
        newCfg.wizard_item = cv;
        continue;
      }
      if (ck === 'sort_order' && typeof cv === 'number') {
        newCfg.sort_order = cv;
        continue;
      }
      if (ck === 'assignedRole' && typeof cv === 'string') newCfg.assignedRole = cv;
      if (ck === 'conditions' || ck === 'default') {
        newCfg[ck] = cv;
      }
    }
    if (typeof formVersion === 'number' && typeof cleaned.formVersion !== 'number' && newCfg.formVersion === undefined) {
      newCfg.formVersion = formVersion;
    }

    const pruned = pruneEmptyConfig(newCfg);
    if (pruned) cleaned.config = pruned;
    else delete cleaned.config;

    next[nodeId] = cleaned;
  }

  return { ...spec, nodes: next };
}
