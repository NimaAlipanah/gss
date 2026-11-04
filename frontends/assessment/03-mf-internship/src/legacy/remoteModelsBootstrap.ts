/** Tracks when legacy remote models were hydrated during SSO bootstrap. */

const BOOTSTRAP_TS_KEY = '__INTERNSHIP_REMOTE_MODELS_BOOTSTRAPPED__';
const DEFAULT_FRESH_MS = 60_000;

export function markRemoteModelsBootstrapped(): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, number>)[BOOTSTRAP_TS_KEY] = Date.now();
}

export function isRemoteModelsBootstrapFresh(maxAgeMs = DEFAULT_FRESH_MS): boolean {
  if (typeof window === 'undefined') return false;
  const ts = (window as unknown as Record<string, unknown>)[BOOTSTRAP_TS_KEY];
  return typeof ts === 'number' && Date.now() - ts < maxAgeMs;
}

export function clearRemoteModelsBootstrap(): void {
  if (typeof window === 'undefined') return;
  try {
    delete (window as unknown as Record<string, unknown>)[BOOTSTRAP_TS_KEY];
  } catch {
    (window as unknown as Record<string, number>)[BOOTSTRAP_TS_KEY] = 0;
  }
}

/** For legacy prototype scripts that cannot import this module. */
export function remoteModelsBootstrapFreshJs(maxAgeMs = DEFAULT_FRESH_MS): boolean {
  return isRemoteModelsBootstrapFresh(maxAgeMs);
}
