/**
 * هم‌تراز با `02-mf-student-pre-registration/src/utils/resolveFlowWizardBodyMode.ts`:
 * تشخیص اینکه بدنهٔ ویزارد تمام‌صفحه از کدام extension بیاید، بدون تکیه بر formKey.
 */
export type FlowWizardBodyMode = 'standard' | 'shahed_scoring' | 'shahed_ethical_charter';

export function resolveFlowWizardBodyMode(spec: unknown): FlowWizardBodyMode {
  if (!spec || typeof spec !== 'object') return 'standard';
  const ext = (spec as { extensions?: unknown }).extensions;
  if (!ext || typeof ext !== 'object') return 'standard';
  const e = ext as Record<string, unknown>;
  if (e.shahedEthicalCharter && typeof e.shahedEthicalCharter === 'object') {
    return 'shahed_ethical_charter';
  }
  if (e.shahedScoring && typeof e.shahedScoring === 'object') {
    return 'shahed_scoring';
  }
  return 'standard';
}

export function specHasExtension(spec: unknown, key: string): boolean {
  if (!spec || typeof spec !== 'object') return false;
  const ext = (spec as { extensions?: unknown }).extensions;
  if (!ext || typeof ext !== 'object') return false;
  return Object.prototype.hasOwnProperty.call(ext, key);
}
