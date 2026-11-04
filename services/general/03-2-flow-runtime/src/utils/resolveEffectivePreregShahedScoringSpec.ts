/**
 * اسپک مؤثر امتیاز شاهد برای اعتبارسنجی submit:
 * 1) app_config ستاد (API داخلی پیش‌ثبت‌نام) — با کش درون‌حافظه
 * 2) fallback: extensions فرم منتشرشده (seed اولیه Form Studio)
 */
import { resolveFormScoringSpecBlockFromFormSpec } from './resolveFormScoringSpecFromFormSpec.js';

const PREREG_SHAHED_SCORING_FORM_KEY = 'pre_registration.wizard_04b_shahed_scoring';

const APP_CONFIG_SPEC_TTL_MS = Number(process.env.PREREG_SHAHED_SCORING_APP_CONFIG_CACHE_TTL_MS || 300_000);

type AppConfigCacheEntry = { at: number; spec: unknown };

const appConfigSpecByFlow = new Map<string, AppConfigCacheEntry>();

function preregServiceBaseUrl(): string {
  const fromEnv =
    process.env.STUDENT_PRE_REGISTRATION_SERVICE_URL ||
    process.env.STUDENT_PRE_REGISTRATION_URL ||
    '';
  if (fromEnv.trim()) return fromEnv.trim().replace(/\/+$/, '');
  return `http://localhost:${process.env.STUDENT_PRE_REGISTRATION_SERVICE_PORT || '4011'}`;
}

function internalSecret(): string {
  return (process.env.FLOW_RUNTIME_INTERNAL_SECRET || '').trim();
}

function looksLikeFormScoringSpec(x: unknown): x is Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  return 'schemaVersion' in o && Array.isArray(o.criteria) && (o.criteria as unknown[]).length > 0;
}

export function invalidatePreregShahedScoringAppConfigCache(flowKey?: string): void {
  const fk = String(flowKey ?? '').trim();
  if (!fk) {
    appConfigSpecByFlow.clear();
    return;
  }
  appConfigSpecByFlow.delete(fk);
}

async function fetchShahedScoringSpecFromAppConfig(flowKey: string): Promise<unknown | null> {
  const fk = String(flowKey ?? '').trim();
  if (!fk) return null;

  const hit = appConfigSpecByFlow.get(fk);
  if (hit && Date.now() - hit.at < APP_CONFIG_SPEC_TTL_MS) {
    return hit.spec;
  }

  const secret = internalSecret();
  const base = preregServiceBaseUrl();
  let spec: unknown | null = null;

  if (secret) {
    try {
      const url = `${base}/api/v1/student-pre-registration/internal/shahed-scoring-spec?flowKey=${encodeURIComponent(fk)}`;
      const res = await fetch(url, {
        headers: { accept: 'application/json', 'x-internal-secret': secret },
        signal: AbortSignal.timeout(8_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { spec?: unknown };
        const raw = json?.spec;
        if (looksLikeFormScoringSpec(raw)) spec = raw;
      }
    } catch {
      /* fallback below */
    }
  }

  if (!spec) {
    try {
      const url = `${base}/api/v1/student-pre-registration/cases/hq/shahed-scoring-config?flowKey=${encodeURIComponent(fk)}`;
      const res = await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(8_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: { spec?: unknown } };
        const raw = json?.data?.spec;
        if (looksLikeFormScoringSpec(raw)) spec = raw;
      }
    } catch {
      spec = null;
    }
  }

  if (spec) {
    appConfigSpecByFlow.set(fk, { at: Date.now(), spec });
  }

  return spec;
}

export async function resolveEffectivePreregShahedScoringSpec(input: {
  formSpecExtensions: unknown;
  flowKey: string;
  formScoringSpecCacheKey?: {
    workspaceId: string;
    formKey: string;
    flowKey: string;
    version: number | 'latest';
  };
}): Promise<unknown | null> {
  const fromApp = await fetchShahedScoringSpecFromAppConfig(input.flowKey);
  if (fromApp) return fromApp;

  return resolveFormScoringSpecBlockFromFormSpec(
    input.formSpecExtensions,
    input.formScoringSpecCacheKey,
  );
}

export { PREREG_SHAHED_SCORING_FORM_KEY };
