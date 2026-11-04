import {
  INTERNSHIP_REVIEW_STAGE_KEYS,
  type InternshipFlowRuntimePolicy,
  type InternshipReviewStageGate,
  type InternshipRuntimePoliciesDocument,
} from './internshipRuntimePolicies.js';

export type PolicyWindowLike = {
  useWindow?: boolean;
  startAt?: string;
  endAt?: string;
  outsideWindowMessageFa?: string;
};

export function parsePolicyInstantMs(iso: string | undefined): number | null {
  if (!iso?.trim()) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

export function validatePolicyWindowRange(
  startAt: string | undefined,
  endAt: string | undefined,
  contextLabel: string,
): void {
  const hasStart = Boolean(startAt?.trim());
  const hasEnd = Boolean(endAt?.trim());
  const startMs = parsePolicyInstantMs(startAt);
  const endMs = parsePolicyInstantMs(endAt);
  if (hasStart && startMs == null) throw new Error(`${contextLabel}: تاریخ یا ساعت شروع نامعتبر است.`);
  if (hasEnd && endMs == null) throw new Error(`${contextLabel}: تاریخ یا ساعت پایان نامعتبر است.`);
  if (hasStart && hasEnd && startMs != null && endMs != null && endMs < startMs) {
    throw new Error(`${contextLabel}: تاریخ پایان نباید قبل از تاریخ شروع باشد.`);
  }
}

export function evaluatePolicyWindow(
  window: PolicyWindowLike | undefined,
  nowMs: number,
  defaultMessageFa: string,
): { ok: true } | { ok: false; message: string } {
  const msg = String(window?.outsideWindowMessageFa ?? '').trim() || defaultMessageFa;
  if (!window?.useWindow) return { ok: true };
  const startMs = window.startAt?.trim() ? parsePolicyInstantMs(window.startAt) : null;
  const endMs = window.endAt?.trim() ? parsePolicyInstantMs(window.endAt) : null;
  if (window.startAt?.trim() && startMs == null) return { ok: false, message: msg };
  if (window.endAt?.trim() && endMs == null) return { ok: false, message: msg };
  if (startMs != null && nowMs < startMs) return { ok: false, message: msg };
  if (endMs != null && nowMs > endMs) return { ok: false, message: msg };
  return { ok: true };
}

export function validateInternshipRuntimePoliciesDocument(doc: InternshipRuntimePoliciesDocument): void {
  for (const [flowKey, policy] of Object.entries(doc)) {
    const av = policy.availability;
    if (av?.useWindow) {
      validatePolicyWindowRange(av.startAt, av.endAt, `بازهٔ فعال بودن فلو ${flowKey}`);
    }
    const stages = policy.reviewStages ?? {};
    for (const key of INTERNSHIP_REVIEW_STAGE_KEYS) {
      const gate = stages[key] as InternshipReviewStageGate | undefined;
      if (gate?.useWindow) {
        validatePolicyWindowRange(gate.startAt, gate.endAt, `بازهٔ نقش «${key}» در فلو ${flowKey}`);
      }
    }
  }
}

export function validateSingleFlowPolicyWindows(flowKey: string, policy: InternshipFlowRuntimePolicy): void {
  validateInternshipRuntimePoliciesDocument({ [flowKey]: policy });
}
