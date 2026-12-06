import { getFeatureFlag, listWorkload } from "./store";

/** Least-open-items expert at same organ level (D2). If none → null (manager decides D10). */
export async function pickLeastLoadedExpert(
  areaId: string,
  organPath: string
): Promise<string | null> {
  const level = organPath; // phase-1 HQ only IR2O2
  void level;
  const workload = await listWorkload();
  let best: { expert_id: string; open: number } | null = null;
  for (const w of workload) {
    if (w.area_id !== areaId) continue;
    if (w.open >= w.max) continue;
    if (!best || w.open < best.open) best = { expert_id: w.expert_id, open: w.open };
  }
  return best?.expert_id ?? null;
}

export async function isOrgLevelsEnabled() {
  return getFeatureFlag("kms.org-levels.enabled");
}
