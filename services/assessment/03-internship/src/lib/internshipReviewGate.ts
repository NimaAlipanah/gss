import { query } from '../db/index.js';
import { evaluatePolicyWindow } from './internshipPolicyWindow.js';
import { INTERNSHIP_FLOW_KEY } from './flowRuntime.js';
import {
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  resolveInternshipFlowPolicy,
  type InternshipReviewStageGate,
  type InternshipReviewStageKey,
  type InternshipRuntimePoliciesDocument,
} from './internshipRuntimePolicies.js';
import type { InternshipReviewStageDto } from './flowSpecCatalog.js';

const DEFAULT_OUTSIDE = 'خارج از بازهٔ زمانی مجاز برای اقدام در این نقش است.';

async function loadPoliciesDocument(): Promise<InternshipRuntimePoliciesDocument> {
  const r = await query<{ config_data: unknown }>(
    `SELECT config_data FROM internship.app_config
     WHERE config_key = $1 AND is_active = true LIMIT 1`,
    [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
  );
  return mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data);
}

export function assertReviewGateAllowed(
  gate: InternshipReviewStageGate | undefined,
  decision: string,
  nowMs = Date.now(),
): { ok: true } | { ok: false; status: number; message: string } {
  const d = String(decision || '').trim().toUpperCase();
  if (!gate) return { ok: true };
  if (gate.enabled === false) {
    return {
      ok: false,
      status: 403,
      message:
        String(gate.disabledMessageFa || '').trim() ||
        'ثبت تصمیم در این نقش توسط ستاد غیرفعال شده است.',
    };
  }
  const allowed = gate.allowedDecisions;
  if (Array.isArray(allowed) && allowed.length > 0) {
    const set = new Set(allowed.map((x) => String(x).trim().toUpperCase()));
    if (!set.has(d)) {
      return { ok: false, status: 400, message: 'این نوع تصمیم برای این نقش مجاز نیست.' };
    }
  }
  const w = evaluatePolicyWindow(gate, nowMs, DEFAULT_OUTSIDE);
  if (!w.ok) return { ok: false, status: 403, message: w.message };
  return { ok: true };
}

export async function assertExpertDecisionAllowed(
  reviewStage: InternshipReviewStageDto,
  decision: string,
  flowKey = INTERNSHIP_FLOW_KEY,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const doc = await loadPoliciesDocument();
  const policy = resolveInternshipFlowPolicy(doc, flowKey);
  const key = (reviewStage.reviewPolicyKey || '') as InternshipReviewStageKey;
  const gate = key ? policy.reviewStages?.[key] : undefined;
  const map = { approve: 'APPROVE', reject: 'REJECT', return: 'RETURN' } as const;
  const d = map[decision as keyof typeof map] ?? String(decision).toUpperCase();
  return assertReviewGateAllowed(gate, d);
}

export async function assertFlowAvailability(
  flowKey = INTERNSHIP_FLOW_KEY,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const doc = await loadPoliciesDocument();
  const policy = resolveInternshipFlowPolicy(doc, flowKey);
  const av = policy.availability;
  const w = evaluatePolicyWindow(
    av,
    Date.now(),
    String(av?.outsideWindowMessageFa || '').trim() ||
      'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
  );
  if (!w.ok) return { ok: false, status: 403, message: w.message };
  return { ok: true };
}

export async function assertSchoolManagerSubmitAllowed(
  flowKey = INTERNSHIP_FLOW_KEY,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const doc = await loadPoliciesDocument();
  const policy = resolveInternshipFlowPolicy(doc, flowKey);
  const gate = policy.reviewStages?.schoolManager;
  return assertReviewGateAllowed(gate, 'CONTINUE');
}
