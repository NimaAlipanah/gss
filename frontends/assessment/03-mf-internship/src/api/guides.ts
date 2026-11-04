import { APP_API_BASE } from './config';
import type { InternshipGuidesDocument } from './hqRuntime';

const GUIDES_TTL_MS = 120_000;
let guidesCached: { at: number; data: InternshipGuidesDocument } | null = null;
let guidesInflight: Promise<InternshipGuidesDocument> | null = null;

export async function fetchRuntimeInternshipGuides(): Promise<InternshipGuidesDocument> {
  if (guidesCached && Date.now() - guidesCached.at < GUIDES_TTL_MS) {
    return guidesCached.data;
  }
  if (guidesInflight) return guidesInflight;

  guidesInflight = (async () => {
    const res = await fetch(`${APP_API_BASE}/config/guides`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json().catch(() => ({}));
    const data: InternshipGuidesDocument =
      res.ok && json.ok !== false
        ? ((json.data as InternshipGuidesDocument) || { guides: [] })
        : { guides: [] };
    guidesCached = { at: Date.now(), data };
    return data;
  })().finally(() => {
    guidesInflight = null;
  });

  return guidesInflight;
}

export function invalidateInternshipGuidesCache(): void {
  guidesCached = null;
}
