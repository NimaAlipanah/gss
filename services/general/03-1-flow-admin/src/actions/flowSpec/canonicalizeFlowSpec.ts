type UnknownRecord = Record<string, unknown>;

const PREREG_VISUAL_NODE_ORDER = [
  'flow_start',
  'parent_senjesh_entry_form',
  'parent_student_profile_form',
  'parent_registration_track_form',
  'parent_insurance_books_form',
  'parent_school_selection_form',
  'route_after_parent_school_selection',
  'parent_shahed_scoring_form',
  'parent_postal_address_form',
  'parent_supplementary_form',
  'parent_preview_form',
  'route_after_parent_preview',
  'parent_shahed_ethical_charter_form',
  'school_manager_review',
  'shahed_region_review',
  'shahed_province_review',
  'completed_rejected',
  'completed_finalized',
  // Legacy ids for older drafts/specs
  'w0_senjesh_entry',
  'w1_student_profile',
  'w2_registration_track',
  'w3_insurance_books',
  'w4_school_selection',
  'route_after_school',
  'w4b_shahed_scoring',
  'w5_postal_address',
  'w6_supplementary',
  'w7_preview',
  'route_after_w7_preview',
  'w8_shahed_ethical_charter',
] as const;

const PREREG_VISUAL_NODE_ORDER_INDEX = new Map<string, number>(
  PREREG_VISUAL_NODE_ORDER.map((id, idx) => [id, idx])
);

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : {};
}

function nodeTypePriority(node: UnknownRecord): number {
  const type = String(node.type ?? '');
  if (type === 'task.start') return 0;
  if (type === 'task.form') return 1;
  if (type === 'task.router') return 2;
  if (type === 'task.rules') return 3;
  if (type === 'task.query') return 4;
  if (type === 'task.compute') return 5;
  if (type === 'task.send') return 6;
  if (type === 'task.parallel') return 7;
  if (type === 'task.end') return 9;
  return 8;
}

function nodeSortOrder(node: UnknownRecord): number | undefined {
  const direct = node.sort_order;
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const cfg = toRecord(node.config).sort_order;
  if (typeof cfg === 'number' && Number.isFinite(cfg)) return cfg;
  return undefined;
}

export function sortNodesObject(nodesInput: UnknownRecord): UnknownRecord {
  const entries = Object.entries(nodesInput);
  entries.sort(([aKey, aRaw], [bKey, bRaw]) => {
    const aPreset = PREREG_VISUAL_NODE_ORDER_INDEX.get(aKey);
    const bPreset = PREREG_VISUAL_NODE_ORDER_INDEX.get(bKey);
    if (typeof aPreset === 'number' && typeof bPreset === 'number' && aPreset !== bPreset) {
      return aPreset - bPreset;
    }
    if (typeof aPreset === 'number' && typeof bPreset !== 'number') return -1;
    if (typeof aPreset !== 'number' && typeof bPreset === 'number') return 1;

    const aNode = toRecord(aRaw);
    const bNode = toRecord(bRaw);
    const aSort = nodeSortOrder(aNode);
    const bSort = nodeSortOrder(bNode);
    if (typeof aSort === 'number' && typeof bSort === 'number' && aSort !== bSort) return aSort - bSort;
    if (typeof aSort === 'number' && typeof bSort !== 'number') return -1;
    if (typeof aSort !== 'number' && typeof bSort === 'number') return 1;

    const typeDiff = nodeTypePriority(aNode) - nodeTypePriority(bNode);
    if (typeDiff !== 0) return typeDiff;
    return aKey.localeCompare(bKey);
  });
  return Object.fromEntries(entries);
}

export function canonicalizeFlowSpec(specInput: UnknownRecord): UnknownRecord {
  const spec = structuredClone(specInput);
  const nodes = toRecord(spec.nodes);
  return {
    ...spec,
    nodes: sortNodesObject(nodes),
  };
}

export function canonicalizeFlowSpecEntity<T extends { spec?: unknown }>(entity: T): T {
  if (!entity?.spec || typeof entity.spec !== 'object' || Array.isArray(entity.spec)) return entity;
  entity.spec = canonicalizeFlowSpec(entity.spec as UnknownRecord) as object;
  return entity;
}
