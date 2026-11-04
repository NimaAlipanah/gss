export type OrganSida2CriterionOp = 'eq' | 'neq' | 'in' | 'nin' | 'exists' | 'not_exists';

export type OrganSida2Criterion = {
  field: string;
  op: OrganSida2CriterionOp;
  value?: unknown;
};

export type OrganSida2Criteria = OrganSida2Criterion[];

export const DEFAULT_VOCATIONAL_ORGAN_SIDA2_CRITERIA: OrganSida2Criteria = [
  { field: 'stagetype_id', op: 'in', value: [12, 15, 37] },
];

export const DEFAULT_SHAHED_ORGAN_SIDA2_CRITERIA: OrganSida2Criteria = [
  { field: 'organizationtype_id', op: 'in', value: [6, 21] },
];

export const DEFAULT_PRIVATE_ORGAN_SIDA2_CRITERIA: OrganSida2Criteria = [
  { field: 'organizationtype_id', op: 'eq', value: 4 },
];

const ALLOWED_OPS = new Set<OrganSida2CriterionOp>(['eq', 'neq', 'in', 'nin', 'exists', 'not_exists']);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v != null && typeof v === 'object' && !Array.isArray(v);
}

export function normalizeOrganSida2Criteria(raw: unknown, fallback: OrganSida2Criteria): OrganSida2Criteria {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const out: OrganSida2Criteria = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const field = String(item.field ?? '').trim();
    const op = String(item.op ?? '').trim() as OrganSida2CriterionOp;
    if (!field || !ALLOWED_OPS.has(op)) continue;
    if (op === 'exists' || op === 'not_exists') {
      out.push({ field, op });
    } else if (item.value !== undefined) {
      out.push({ field, op, value: item.value });
    }
  }
  return out.length > 0 ? out : fallback;
}

export function parseOrganSida2CriteriaFromEnv(
  raw: string | undefined,
  fallback: OrganSida2Criteria = DEFAULT_VOCATIONAL_ORGAN_SIDA2_CRITERIA,
): OrganSida2Criteria {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  try {
    return normalizeOrganSida2Criteria(JSON.parse(trimmed), fallback);
  } catch {
    return fallback;
  }
}

export function resolveInternshipOrganSida2CriteriaFromEnv(): OrganSida2Criteria {
  return parseOrganSida2CriteriaFromEnv(
    process.env.INTERNSHIP_ORGAN_SIDA2_SCOPE,
    DEFAULT_VOCATIONAL_ORGAN_SIDA2_CRITERIA,
  );
}
