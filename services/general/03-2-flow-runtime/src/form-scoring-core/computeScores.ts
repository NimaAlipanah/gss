import type {
  ScoringCapGroupDef,
  ScoringCriterionDef,
  ScoringCriterionRowState,
  FormScoringSpecExtension,
} from './types.js';

/** امتیاز خام یک خط قبل از سقف گروه */
export function computeLinePoints(quantity: number, def: ScoringCriterionDef): number {
  const q = Math.max(0, Number(quantity) || 0);
  const cappedQty = def.maxUnits != null ? Math.min(q, def.maxUnits) : q;
  const ppu = Number(def.pointsPerUnit);
  const raw = cappedQty * (Number.isFinite(ppu) ? ppu : 0);
  if (def.maxLinePoints != null) return Math.min(raw, def.maxLinePoints);
  return raw;
}

export function linePointsFromState(
  def: ScoringCriterionDef,
  row: ScoringCriterionRowState | undefined,
): number {
  if (!row) return 0;
  return computeLinePoints(row.quantity, def);
}

/** نقشهٔ criterionId → امتیاز خطی (بعد از سقف خط) */
export function buildLineScoreMap(
  criteria: readonly ScoringCriterionDef[],
  rows: Record<string, ScoringCriterionRowState>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of criteria) {
    out[c.id] = linePointsFromState(c, rows[c.id]);
  }
  return out;
}

/**
 * اعمال سقف گروه: اگر جمع خطوط گروه از maxTotal بیشتر شد، به نسبت کسر می‌کند.
 */
export function applyGroupCaps(
  lineScores: Record<string, number>,
  capGroups: readonly ScoringCapGroupDef[],
): { adjusted: Record<string, number>; cappedGroups: string[] } {
  const adjusted = { ...lineScores };
  const cappedGroups: string[] = [];

  for (const g of capGroups) {
    let sum = 0;
    for (const id of g.criterionIds) sum += adjusted[id] ?? 0;
    if (sum <= g.maxTotal) continue;
    cappedGroups.push(g.id);
    const scale = g.maxTotal / sum;
    for (const id of g.criterionIds) {
      if (adjusted[id] != null) adjusted[id] = Math.round(adjusted[id]! * scale * 1000) / 1000;
    }
  }

  return { adjusted, cappedGroups };
}

export function totalScore(adjustedLineScores: Record<string, number>): number {
  return Object.values(adjustedLineScores).reduce((a, b) => a + (Number(b) || 0), 0);
}

/** جمع امتیاز فعالیت (امتیاز نهایی شاهد؛ پایهٔ هاردکد سهمیه دیگر اضافه نمی‌شود). */
export function computeFormScoringTotal(
  spec: FormScoringSpecExtension,
  rows: Record<string, ScoringCriterionRowState>,
): {
  line: Record<string, number>;
  adjusted: Record<string, number>;
  cappedGroups: string[];
  total: number;
} {
  const line = buildLineScoreMap(spec.criteria, rows);
  const { adjusted, cappedGroups } = applyGroupCaps(line, spec.capGroups);
  return { line, adjusted, cappedGroups, total: totalScore(adjusted) };
}
